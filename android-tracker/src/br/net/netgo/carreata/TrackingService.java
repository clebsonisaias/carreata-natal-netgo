package br.net.netgo.carreata;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.Build;
import android.os.Bundle;
import android.os.IBinder;
import android.os.PowerManager;
import android.util.Log;

import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class TrackingService extends Service implements LocationListener {
    private static final String TAG = "CarreataGPS";
    private static final String CHANNEL_ID = "carreata_gps";
    private static final int NOTIFICATION_ID = 1001;
    private static final long MIN_TIME_MS = 3000L;
    private static final long SEND_THROTTLE_MS = 3800L;

    public static final String ACTION_START = "br.net.netgo.carreata.START";
    public static final String ACTION_STOP = "br.net.netgo.carreata.STOP";
    public static final String ACTION_UPDATE_META = "br.net.netgo.carreata.UPDATE_META";

    private LocationManager locationManager;
    private PowerManager.WakeLock wakeLock;
    private ExecutorService networkExecutor;
    private Location latestLocation;
    private long lastPostMs = 0L;
    private volatile boolean isRunning = false;

    @Override
    public void onCreate() {
        super.onCreate();
        locationManager = (LocationManager) getSystemService(LOCATION_SERVICE);
        networkExecutor = Executors.newSingleThreadExecutor();
        createNotificationChannel();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent != null ? intent.getAction() : ACTION_START;

        if (ACTION_STOP.equals(action)) {
            stopTrackingAndNotifyServer();
            return START_NOT_STICKY;
        }

        if (ACTION_UPDATE_META.equals(action) && isRunning) {
            updateNotification("Atualizando status...");
            if (latestLocation != null) {
                sendLocationAsync(latestLocation, true);
            }
            return START_STICKY;
        }

        startForegroundTracking();
        return START_STICKY;
    }

    private void startForegroundTracking() {
        if (!hasLocationPermission()) {
            TrackerState.update(
                    false, null, null, null, null, null,
                    "Permissão de localização necessária para transmitir.", true);
            stopSelf();
            return;
        }

        isRunning = true;
        Notification notification = buildNotification("Buscando sinal do GPS...");
        if (Build.VERSION.SDK_INT >= 34) {
            startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION);
        } else {
            startForeground(NOTIFICATION_ID, notification);
        }

        acquireWakeLock();
        TrackerState.update(true, null, null, null, null, null, "Buscando sinal do GPS...", false);

        requestLocationUpdates();
    }

    private void requestLocationUpdates() {
        if (locationManager == null || !hasLocationPermission()) {
            return;
        }
        try {
            locationManager.removeUpdates(this);
            boolean registeredAny = false;
            Location bestLast = null;

            if (locationManager.isProviderEnabled(LocationManager.GPS_PROVIDER)) {
                locationManager.requestLocationUpdates(
                        LocationManager.GPS_PROVIDER, MIN_TIME_MS, 0f, this);
                registeredAny = true;
                bestLast = pickBetter(bestLast, locationManager.getLastKnownLocation(LocationManager.GPS_PROVIDER));
            }
            if (locationManager.isProviderEnabled(LocationManager.NETWORK_PROVIDER)) {
                locationManager.requestLocationUpdates(
                        LocationManager.NETWORK_PROVIDER, MIN_TIME_MS, 0f, this);
                registeredAny = true;
                bestLast = pickBetter(bestLast, locationManager.getLastKnownLocation(LocationManager.NETWORK_PROVIDER));
            }

            if (!registeredAny) {
                TrackerState.update(
                        true, null, null, null, null, null,
                        "Ative o GPS (Localização) nas configurações do celular.", true);
                return;
            }

            if (bestLast != null) {
                latestLocation = bestLast;
                sendLocationAsync(bestLast, true);
            }
        } catch (SecurityException ex) {
            Log.e(TAG, "Permissão negada", ex);
            TrackerState.update(false, null, null, null, null, null, "Sem permissão de GPS.", true);
            stopSelf();
        }
    }

    private Location pickBetter(Location current, Location candidate) {
        if (candidate == null) return current;
        if (current == null) return candidate;
        if (candidate.getTime() - current.getTime() > 60_000L) return candidate;
        if (current.getTime() - candidate.getTime() > 60_000L) return current;
        return candidate.getAccuracy() <= current.getAccuracy() ? candidate : current;
    }

    @Override
    public void onLocationChanged(Location location) {
        if (!isRunning || location == null) {
            return;
        }
        if (latestLocation != null &&
                LocationManager.NETWORK_PROVIDER.equals(location.getProvider()) &&
                LocationManager.GPS_PROVIDER.equals(latestLocation.getProvider()) &&
                (location.getTime() - latestLocation.getTime()) < 15_000L) {
            return;
        }

        latestLocation = location;
        long now = System.currentTimeMillis();
        if (now - lastPostMs >= SEND_THROTTLE_MS) {
            sendLocationAsync(location, false);
        }
    }

    @Override
    public void onStatusChanged(String provider, int status, Bundle extras) {}

    @Override
    public void onProviderEnabled(String provider) {}

    @Override
    public void onProviderDisabled(String provider) {
        if (LocationManager.GPS_PROVIDER.equals(provider)) {
            TrackerState.setMessage("GPS desativado no aparelho. Reative a Localização.", true);
        }
    }

    private void sendLocationAsync(Location location, boolean force) {
        if (networkExecutor == null || networkExecutor.isShutdown()) {
            return;
        }
        final long now = System.currentTimeMillis();
        if (!force && now - lastPostMs < SEND_THROTTLE_MS) {
            return;
        }
        lastPostMs = now;

        final String serverUrl = TrackerState.getServerUrl(this);
        final String pin = TrackerState.getPin(this);
        final String cityId = TrackerState.getCityId(this);
        final String status = TrackerState.getStatus(this);
        final String note = TrackerState.getNote(this);

        networkExecutor.execute(() -> {
            HttpURLConnection conn = null;
            try {
                JSONObject payload = new JSONObject();
                payload.put("lat", location.getLatitude());
                payload.put("lng", location.getLongitude());
                payload.put("cityId", cityId);
                payload.put("status", status);
                payload.put("note", note);
                if (location.hasAccuracy()) {
                    payload.put("accuracy", Math.round(location.getAccuracy() * 10.0) / 10.0);
                }
                if (location.hasSpeed()) {
                    payload.put("speed", Math.round(location.getSpeed() * 3.6 * 10.0) / 10.0);
                }
                if (location.hasBearing()) {
                    payload.put("heading", Math.round(location.getBearing()));
                }

                URL url = new URL(serverUrl + "/api/driver/location");
                conn = (HttpURLConnection) url.openConnection();
                conn.setRequestMethod("POST");
                conn.setConnectTimeout(8000);
                conn.setReadTimeout(8000);
                conn.setDoOutput(true);
                conn.setRequestProperty("Content-Type", "application/json; charset=utf-8");
                conn.setRequestProperty("x-driver-pin", pin);

                byte[] bytes = payload.toString().getBytes(StandardCharsets.UTF_8);
                try (OutputStream os = conn.getOutputStream()) {
                    os.write(bytes);
                }

                int code = conn.getResponseCode();
                if (code == 200) {
                    String responseBody = readResponse(conn);
                    int viewers = 0;
                    int totalViews = 0;
                    int waitingCount = 0;
                    try {
                        JSONObject json = new JSONObject(responseBody);
                        viewers = json.optInt("viewers", 0);
                        totalViews = json.optInt("totalViews", 0);
                        waitingCount = json.optInt("waitingCount", 0);
                    } catch (Exception ignored) {}

                    TrackerState.updateCounts(totalViews, viewers, waitingCount);
                    String timeStr = new SimpleDateFormat("HH:mm:ss", Locale.getDefault()).format(new Date());
                    Float acc = location.hasAccuracy() ? location.getAccuracy() : null;
                    TrackerState.update(
                            true,
                            location.getLatitude(),
                            location.getLongitude(),
                            acc,
                            timeStr,
                            viewers,
                            "Transmitindo para " + TrackerState.cityLabel(cityId) + ".",
                            false);
                    updateNotification("Último envio: " + timeStr);
                } else if (code == 401) {
                    TrackerState.update(
                            true, location.getLatitude(), location.getLongitude(),
                            location.hasAccuracy() ? location.getAccuracy() : null,
                            null, null,
                            "PIN inválido no servidor. Confira o PIN.", true);
                } else {
                    TrackerState.setMessage("Erro HTTP " + code + " ao enviar GPS.", true);
                }
            } catch (Exception ex) {
                Log.w(TAG, "Falha de rede: " + ex.getMessage());
                TrackerState.setMessage("Sem conexão com " + serverUrl + ". Tentando novamente...", true);
            } finally {
                if (conn != null) {
                    conn.disconnect();
                }
            }
        });
    }

    private void stopTrackingAndNotifyServer() {
        isRunning = false;
        if (locationManager != null) {
            try {
                locationManager.removeUpdates(this);
            } catch (Exception ignored) {}
        }

        final String serverUrl = TrackerState.getServerUrl(this);
        final String pin = TrackerState.getPin(this);

        if (networkExecutor != null && !networkExecutor.isShutdown()) {
            networkExecutor.execute(() -> {
                HttpURLConnection conn = null;
                try {
                    URL url = new URL(serverUrl + "/api/driver/stop");
                    conn = (HttpURLConnection) url.openConnection();
                    conn.setRequestMethod("POST");
                    conn.setConnectTimeout(5000);
                    conn.setReadTimeout(5000);
                    conn.setRequestProperty("x-driver-pin", pin);
                    conn.getResponseCode();
                } catch (Exception ignored) {
                } finally {
                    if (conn != null) conn.disconnect();
                }
            });
        }

        TrackerState.update(false, null, null, null, null, null, "Transmissão encerrada.", false);
        releaseWakeLock();
        stopForeground(STOP_FOREGROUND_REMOVE);
        stopSelf();
    }

    private String readResponse(HttpURLConnection conn) {
        try (BufferedReader reader = new BufferedReader(
                new InputStreamReader(conn.getInputStream(), StandardCharsets.UTF_8))) {
            StringBuilder sb = new StringBuilder();
            String line;
            while ((line = reader.readLine()) != null) {
                sb.append(line);
            }
            return sb.toString();
        } catch (Exception ex) {
            return "{}";
        }
    }

    private boolean hasLocationPermission() {
        return checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED ||
                checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    private void acquireWakeLock() {
        if (wakeLock == null) {
            PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
            if (pm != null) {
                wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "NetgoCarreata::GpsLock");
                wakeLock.setReferenceCounted(false);
            }
        }
        if (wakeLock != null && !wakeLock.isHeld()) {
            wakeLock.acquire();
        }
    }

    private void releaseWakeLock() {
        if (wakeLock != null && wakeLock.isHeld()) {
            try {
                wakeLock.release();
            } catch (Exception ignored) {}
        }
    }

    private void createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                    CHANNEL_ID,
                    "Rastreamento Carreata Netgo",
                    NotificationManager.IMPORTANCE_LOW);
            channel.setDescription("Mantém o envio do GPS da carreata ativo em segundo plano.");
            NotificationManager manager = getSystemService(NotificationManager.class);
            if (manager != null) {
                manager.createNotificationChannel(channel);
            }
        }
    }

    private Notification buildNotification(String detail) {
        String cityName = TrackerState.cityLabel(TrackerState.getCityId(this));
        String statusName = TrackerState.statusLabel(TrackerState.getStatus(this));

        Intent openIntent = new Intent(this, MainActivity.class);
        openIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent openPending = PendingIntent.getActivity(
                this, 0, openIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        Intent stopIntent = new Intent(this, TrackingService.class);
        stopIntent.setAction(ACTION_STOP);
        PendingIntent stopPending = PendingIntent.getService(
                this, 1, stopIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        Notification.Builder builder = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                ? new Notification.Builder(this, CHANNEL_ID)
                : new Notification.Builder(this);

        return builder
                .setSmallIcon(R.drawable.ic_notification)
                .setContentTitle("Carreata Netgo · " + cityName)
                .setContentText(statusName + " — " + detail)
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setContentIntent(openPending)
                .addAction(new Notification.Action.Builder(null, "Encerrar", stopPending).build())
                .build();
    }

    private void updateNotification(String detail) {
        if (!isRunning) return;
        NotificationManager manager = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (manager != null) {
            manager.notify(NOTIFICATION_ID, buildNotification(detail));
        }
    }

    @Override
    public void onDestroy() {
        isRunning = false;
        if (locationManager != null) {
            try {
                locationManager.removeUpdates(this);
            } catch (Exception ignored) {}
        }
        releaseWakeLock();
        if (networkExecutor != null) {
            networkExecutor.shutdownNow();
        }
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}

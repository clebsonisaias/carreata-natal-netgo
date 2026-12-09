package br.net.netgo.carreata;

import android.content.Context;
import android.content.SharedPreferences;
import android.os.Handler;
import android.os.Looper;

public final class TrackerState {
    public static final String PREFS_NAME = "carreata_netgo_prefs";
    public static final String KEY_SERVER_URL = "server_url";
    public static final String KEY_PIN = "driver_pin";
    public static final String KEY_CITY_ID = "city_id";
    public static final String KEY_STATUS = "status";
    public static final String KEY_NOTE = "note";

    public static final String DEFAULT_SERVER_URL = "http://ueqvbafekl9ou0dhp53qnqdn.170.82.252.195.sslip.io";
    public static final String DEFAULT_PIN = "netgo2026";
    public static final String DEFAULT_CITY_ID = "natal";
    public static final String DEFAULT_STATUS = "em_andamento";

    public interface Listener {
        void onStateChanged(Snapshot snapshot);
    }

    public static final class Snapshot {
        public final boolean active;
        public final Double lat;
        public final Double lng;
        public final Float accuracy;
        public final String lastSentTime;
        public final int viewers;
        public final int totalViews;
        public final int waitingCount;
        public final String hotspotsSummary;
        public final String message;
        public final boolean isError;

        public Snapshot(
                boolean active,
                Double lat,
                Double lng,
                Float accuracy,
                String lastSentTime,
                int viewers,
                int totalViews,
                int waitingCount,
                String hotspotsSummary,
                String message,
                boolean isError) {
            this.active = active;
            this.lat = lat;
            this.lng = lng;
            this.accuracy = accuracy;
            this.lastSentTime = lastSentTime;
            this.viewers = viewers;
            this.totalViews = totalViews;
            this.waitingCount = waitingCount;
            this.hotspotsSummary = hotspotsSummary;
            this.message = message;
            this.isError = isError;
        }
    }

    private static final Handler MAIN_HANDLER = new Handler(Looper.getMainLooper());
    private static Listener listener;

    private static volatile boolean active = false;
    private static volatile Double lat = null;
    private static volatile Double lng = null;
    private static volatile Float accuracy = null;
    private static volatile String lastSentTime = "—";
    private static volatile int viewers = 0;
    private static volatile int totalViews = 0;
    private static volatile int waitingCount = 0;
    private static volatile String hotspotsSummary = "Nenhuma família compartilhou localização ainda.";
    private static volatile String message = "Pronto para iniciar.";
    private static volatile boolean isError = false;

    private TrackerState() {}

    public static SharedPreferences prefs(Context context) {
        return context.getApplicationContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
    }

    public static String getServerUrl(Context context) {
        String raw = prefs(context).getString(KEY_SERVER_URL, DEFAULT_SERVER_URL);
        if (raw == null || raw.trim().isEmpty()) {
            return DEFAULT_SERVER_URL;
        }
        String trimmed = raw.trim();
        while (trimmed.endsWith("/")) {
            trimmed = trimmed.substring(0, trimmed.length() - 1);
        }
        return trimmed;
    }

    public static String getPin(Context context) {
        String raw = prefs(context).getString(KEY_PIN, DEFAULT_PIN);
        return (raw == null || raw.trim().isEmpty()) ? DEFAULT_PIN : raw.trim();
    }

    public static String getCityId(Context context) {
        String raw = prefs(context).getString(KEY_CITY_ID, DEFAULT_CITY_ID);
        return (raw == null || raw.trim().isEmpty()) ? DEFAULT_CITY_ID : raw.trim();
    }

    public static String getStatus(Context context) {
        String raw = prefs(context).getString(KEY_STATUS, DEFAULT_STATUS);
        return (raw == null || raw.trim().isEmpty()) ? DEFAULT_STATUS : raw.trim();
    }

    public static String getNote(Context context) {
        String raw = prefs(context).getString(KEY_NOTE, "");
        return raw == null ? "" : raw.trim();
    }

    public static String cityLabel(String cityId) {
        if ("macaiba".equals(cityId)) return "Macaíba";
        if ("sao-goncalo".equals(cityId)) return "São Gonçalo";
        return "Natal";
    }

    public static String statusLabel(String status) {
        if ("parada_fotos".equals(status)) return "Parada para fotos";
        return "Na avenida agora";
    }

    public static synchronized Snapshot getSnapshot() {
        return new Snapshot(
                active, lat, lng, accuracy, lastSentTime,
                viewers, totalViews, waitingCount, hotspotsSummary,
                message, isError);
    }

    public static synchronized void setListener(Listener nextListener) {
        listener = nextListener;
        if (nextListener != null) {
            final Snapshot snap = getSnapshot();
            MAIN_HANDLER.post(() -> nextListener.onStateChanged(snap));
        }
    }

    public static synchronized void update(
            boolean nextActive,
            Double nextLat,
            Double nextLng,
            Float nextAccuracy,
            String nextLastSentTime,
            Integer nextViewers,
            String nextMessage,
            boolean nextIsError) {
        active = nextActive;
        if (nextLat != null) lat = nextLat;
        if (nextLng != null) lng = nextLng;
        if (nextAccuracy != null) accuracy = nextAccuracy;
        if (nextLastSentTime != null) lastSentTime = nextLastSentTime;
        if (nextViewers != null) viewers = nextViewers;
        if (nextMessage != null) message = nextMessage;
        isError = nextIsError;

        final Listener target = listener;
        if (target != null) {
            final Snapshot snap = getSnapshot();
            MAIN_HANDLER.post(() -> target.onStateChanged(snap));
        }
    }

    public static synchronized void updateAudience(
            int nextTotalViews,
            int nextViewers,
            int nextWaitingCount,
            String nextHotspotsSummary) {
        totalViews = nextTotalViews;
        viewers = nextViewers;
        waitingCount = nextWaitingCount;
        if (nextHotspotsSummary != null) {
            hotspotsSummary = nextHotspotsSummary;
        }
        final Listener target = listener;
        if (target != null) {
            final Snapshot snap = getSnapshot();
            MAIN_HANDLER.post(() -> target.onStateChanged(snap));
        }
    }

    public static synchronized void updateCounts(int nextTotalViews, int nextViewers, int nextWaitingCount) {
        totalViews = nextTotalViews;
        viewers = nextViewers;
        waitingCount = nextWaitingCount;
    }

    public static synchronized void setMessage(String nextMessage, boolean nextIsError) {
        message = nextMessage;
        isError = nextIsError;
        final Listener target = listener;
        if (target != null) {
            final Snapshot snap = getSnapshot();
            MAIN_HANDLER.post(() -> target.onStateChanged(snap));
        }
    }
}

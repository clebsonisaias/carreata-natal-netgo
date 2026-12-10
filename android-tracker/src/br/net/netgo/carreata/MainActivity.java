package br.net.netgo.carreata;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.PowerManager;
import android.provider.Settings;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public class MainActivity extends Activity implements TrackerState.Listener {
    private static final int REQ_PERMISSIONS = 2001;

    private TextView tvLiveBadge;
    private TextView tvViewers;
    private TextView tvTotalViews;
    private TextView tvOnlineCount;
    private TextView tvWaitingCount;
    private TextView tvHotspots;
    private TextView tvCoords;
    private TextView tvAccuracy;
    private TextView tvLastSent;
    private TextView tvStatusMsg;

    private Button btnToggleTracking;
    private Button btnCityNatal;
    private Button btnCityMacaiba;
    private Button btnCitySg;
    private Button btnStatusMoving;
    private Button btnStatusPhoto;
    private Button btnUpdateNote;
    private Button btnToggleAdvanced;
    private Button btnTestServer;
    private Button btnBattery;

    private View layoutAdvancedSettings;

    private EditText etNote;
    private EditText etServerUrl;
    private EditText etPin;
    private EditText etMuralUrl;
    private TextView tvMuralStatus;
    private LinearLayout listMural;

    private static final Pattern INSTAGRAM_LINK = Pattern.compile("https?://(?:www\\.)?instagram\\.com/\\S+");
    private final ExecutorService muralExecutor = Executors.newSingleThreadExecutor();

    private final ExecutorService testExecutor = Executors.newSingleThreadExecutor();
    private ScheduledExecutorService audienceScheduler;
    private boolean pendingStartAfterPermission = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_main);

        applySystemBarInsets();
        bindViews();
        loadSavedFields();
        wireEvents();
        handleShareIntent(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleShareIntent(intent);
    }

    private void applySystemBarInsets() {
        View root = findViewById(R.id.root_scroll);
        if (root == null) return;
        root.setOnApplyWindowInsetsListener((view, insets) -> {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                Insets sys = insets.getInsets(WindowInsets.Type.systemBars());
                view.setPadding(sys.left, sys.top, sys.right, sys.bottom);
            } else {
                view.setPadding(
                        insets.getSystemWindowInsetLeft(),
                        insets.getSystemWindowInsetTop(),
                        insets.getSystemWindowInsetRight(),
                        insets.getSystemWindowInsetBottom());
            }
            return insets;
        });
    }

    private void bindViews() {
        tvLiveBadge = findViewById(R.id.tv_live_badge);
        tvViewers = findViewById(R.id.tv_viewers);
        tvTotalViews = findViewById(R.id.tv_total_views);
        tvOnlineCount = findViewById(R.id.tv_online_count);
        tvWaitingCount = findViewById(R.id.tv_waiting_count);
        tvHotspots = findViewById(R.id.tv_hotspots);
        tvCoords = findViewById(R.id.tv_coords);
        tvAccuracy = findViewById(R.id.tv_accuracy);
        tvLastSent = findViewById(R.id.tv_last_sent);
        tvStatusMsg = findViewById(R.id.tv_status_msg);

        btnToggleTracking = findViewById(R.id.btn_toggle_tracking);
        btnCityNatal = findViewById(R.id.btn_city_natal);
        btnCityMacaiba = findViewById(R.id.btn_city_macaiba);
        btnCitySg = findViewById(R.id.btn_city_sg);
        btnStatusMoving = findViewById(R.id.btn_status_moving);
        btnStatusPhoto = findViewById(R.id.btn_status_photo);
        btnUpdateNote = findViewById(R.id.btn_update_note);
        btnToggleAdvanced = findViewById(R.id.btn_toggle_advanced);
        layoutAdvancedSettings = findViewById(R.id.layout_advanced_settings);
        btnTestServer = findViewById(R.id.btn_test_server);
        btnBattery = findViewById(R.id.btn_battery);

        etNote = findViewById(R.id.et_note);
        etServerUrl = findViewById(R.id.et_server_url);
        etPin = findViewById(R.id.et_pin);
        etMuralUrl = findViewById(R.id.et_mural_url);
        tvMuralStatus = findViewById(R.id.tv_mural_status);
        listMural = findViewById(R.id.list_mural);
    }

    private void loadSavedFields() {
        etServerUrl.setText(TrackerState.getServerUrl(this));
        etPin.setText(TrackerState.getPin(this));
        etNote.setText(TrackerState.getNote(this));
        refreshSelectionChips();
    }

    private void saveServerAndPin() {
        SharedPreferences.Editor ed = TrackerState.prefs(this).edit();
        ed.putString(TrackerState.KEY_SERVER_URL, etServerUrl.getText().toString().trim());
        ed.putString(TrackerState.KEY_PIN, etPin.getText().toString().trim());
        ed.putString(TrackerState.KEY_NOTE, etNote.getText().toString().trim());
        ed.apply();
    }

    private void wireEvents() {
        btnToggleTracking.setOnClickListener(v -> {
            saveServerAndPin();
            if (TrackerState.getSnapshot().active) {
                Intent stopIntent = new Intent(this, TrackingService.class);
                stopIntent.setAction(TrackingService.ACTION_STOP);
                startService(stopIntent);
            } else {
                startTrackingWithPermissions();
            }
        });

        btnCityNatal.setOnClickListener(v -> selectCity("natal"));
        btnCityMacaiba.setOnClickListener(v -> selectCity("macaiba"));
        btnCitySg.setOnClickListener(v -> selectCity("sao-goncalo"));

        btnStatusMoving.setOnClickListener(v -> selectStatus("em_andamento"));
        btnStatusPhoto.setOnClickListener(v -> selectStatus("parada_fotos"));

        btnUpdateNote.setOnClickListener(v -> {
            saveServerAndPin();
            notifyServiceMetaUpdate();
            Toast.makeText(this, "Aviso atualizado.", Toast.LENGTH_SHORT).show();
        });

        btnToggleAdvanced.setOnClickListener(v -> {
            boolean show = layoutAdvancedSettings.getVisibility() != View.VISIBLE;
            layoutAdvancedSettings.setVisibility(show ? View.VISIBLE : View.GONE);
            btnToggleAdvanced.setText(show
                    ? "Ocultar configurações avançadas"
                    : "Configurações avançadas (mostrar)");
        });

        btnTestServer.setOnClickListener(v -> {
            saveServerAndPin();
            testServerConnection();
        });

        btnBattery.setOnClickListener(v -> openBatteryOptimizationSettings());

        // PIN e servidor valem assim que digitados: o envio do GPS lê o que está salvo
        android.text.TextWatcher autosave = new android.text.TextWatcher() {
            @Override public void beforeTextChanged(CharSequence c, int a, int b, int d) {}
            @Override public void onTextChanged(CharSequence c, int a, int b, int d) {}
            @Override public void afterTextChanged(android.text.Editable e) { saveServerAndPin(); }
        };
        etServerUrl.addTextChangedListener(autosave);
        etPin.addTextChangedListener(autosave);

        findViewById(R.id.btn_mural_add).setOnClickListener(v -> {
            saveServerAndPin();
            String link = etMuralUrl.getText().toString().trim();
            if (link.isEmpty()) {
                Toast.makeText(this, "Cole o link do post do Instagram.", Toast.LENGTH_SHORT).show();
                return;
            }
            sendMuralChange("/api/driver/mural", link, "Post adicionado ao mural do site.");
        });
    }

    // ---- Mural do site ----

    // Post compartilhado do Instagram (Compartilhar → este app): confirma e adiciona
    private void handleShareIntent(Intent intent) {
        if (intent == null || !Intent.ACTION_SEND.equals(intent.getAction())) return;
        String text = intent.getStringExtra(Intent.EXTRA_TEXT);
        Matcher m = INSTAGRAM_LINK.matcher(text == null ? "" : text);
        if (!m.find()) {
            Toast.makeText(this, "Não achei link de post do Instagram no que foi compartilhado.", Toast.LENGTH_LONG).show();
            return;
        }
        final String link = m.group();
        etMuralUrl.setText(link);
        new AlertDialog.Builder(this)
                .setTitle("Adicionar ao mural do site?")
                .setMessage(link)
                .setPositiveButton("Adicionar", (d, w) -> {
                    saveServerAndPin();
                    sendMuralChange("/api/driver/mural", link, "Post adicionado ao mural do site.");
                })
                .setNegativeButton("Cancelar", null)
                .show();
    }

    private void loadMural() {
        final String serverUrl = TrackerState.getServerUrl(this);
        muralExecutor.execute(() -> {
            try {
                JSONObject json = muralRequest(serverUrl + "/api/mural", null, null);
                showMural(json.optJSONArray("posts"), null);
            } catch (Exception ex) {
                showMural(null, "Não foi possível carregar o mural: " + ex.getMessage());
            }
        });
    }

    private void sendMuralChange(String path, String link, String okMessage) {
        final String serverUrl = TrackerState.getServerUrl(this);
        final String pin = TrackerState.getPin(this);
        tvMuralStatus.setText("Enviando…");
        muralExecutor.execute(() -> {
            try {
                JSONObject body = new JSONObject().put("url", link);
                JSONObject json = muralRequest(serverUrl + path, pin, body.toString());
                showMural(json.optJSONArray("posts"), null);
                runOnUiThread(() -> {
                    if (isDestroyed()) return;
                    if (link.equals(etMuralUrl.getText().toString().trim())) etMuralUrl.setText("");
                    Toast.makeText(this, okMessage, Toast.LENGTH_SHORT).show();
                });
            } catch (Exception ex) {
                showMural(null, ex.getMessage());
            }
        });
    }

    // GET sem corpo, ou POST JSON com PIN; erro do servidor vira a mensagem da exceção
    private JSONObject muralRequest(String endpoint, String pin, String jsonBody) throws Exception {
        HttpURLConnection conn = (HttpURLConnection) new URL(endpoint).openConnection();
        try {
            conn.setConnectTimeout(8000);
            conn.setReadTimeout(8000);
            if (jsonBody != null) {
                conn.setRequestMethod("POST");
                conn.setDoOutput(true);
                conn.setRequestProperty("Content-Type", "application/json; charset=utf-8");
                conn.setRequestProperty("x-driver-pin", pin);
                try (OutputStream out = conn.getOutputStream()) {
                    out.write(jsonBody.getBytes(StandardCharsets.UTF_8));
                }
            }
            int code = conn.getResponseCode();
            InputStream stream = code >= 400 ? conn.getErrorStream() : conn.getInputStream();
            StringBuilder sb = new StringBuilder();
            if (stream != null) {
                try (BufferedReader reader = new BufferedReader(new InputStreamReader(stream, StandardCharsets.UTF_8))) {
                    String line;
                    while ((line = reader.readLine()) != null) sb.append(line);
                }
            }
            JSONObject json = sb.length() > 0 ? new JSONObject(sb.toString()) : new JSONObject();
            if (code == 401) throw new Exception("PIN incorreto (veja Configurações avançadas).");
            if (code >= 400) throw new Exception(json.optString("error", "Servidor respondeu HTTP " + code + "."));
            return json;
        } finally {
            conn.disconnect();
        }
    }

    private void showMural(JSONArray posts, String error) {
        runOnUiThread(() -> {
            if (isDestroyed()) return;
            if (error != null) {
                tvMuralStatus.setText(error);
                tvMuralStatus.setTextColor(getColor(R.color.netgo_orange));
                return;
            }
            int count = posts == null ? 0 : posts.length();
            tvMuralStatus.setTextColor(getColor(R.color.text_muted));
            tvMuralStatus.setText(count == 0
                    ? "Nenhum post no mural ainda. O mural só aparece no site quando tiver pelo menos um."
                    : count + (count == 1 ? " post aparecendo no site:" : " posts aparecendo no site:"));
            listMural.removeAllViews();
            for (int i = 0; i < count; i++) {
                JSONObject post = posts.optJSONObject(i);
                String link = post == null ? "" : post.optString("url", "");
                if (!link.isEmpty()) listMural.addView(buildMuralRow(link));
            }
        });
    }

    private View buildMuralRow(String link) {
        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setGravity(android.view.Gravity.CENTER_VERTICAL);
        LinearLayout.LayoutParams rowParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        rowParams.topMargin = dp(8);
        row.setLayoutParams(rowParams);

        TextView label = new TextView(this);
        label.setText(link.replace("https://www.instagram.com/", "").replaceAll("/$", ""));
        label.setTextColor(getColor(R.color.text_ink));
        label.setTextSize(13);
        row.addView(label, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        Button open = muralRowButton("Abrir", R.color.netgo_blue);
        open.setOnClickListener(v -> startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(link))));
        row.addView(open);

        Button remove = muralRowButton("Remover", R.color.netgo_orange);
        remove.setOnClickListener(v -> new AlertDialog.Builder(this)
                .setTitle("Tirar este post do mural?")
                .setMessage(link)
                .setPositiveButton("Remover", (d, w) -> {
                    saveServerAndPin();
                    sendMuralChange("/api/driver/mural/remove", link, "Post removido do mural.");
                })
                .setNegativeButton("Cancelar", null)
                .show());
        row.addView(remove);
        return row;
    }

    private Button muralRowButton(String text, int colorRes) {
        Button b = new Button(this);
        b.setText(text);
        b.setAllCaps(false);
        b.setTextSize(12);
        b.setTextColor(getColor(colorRes));
        b.setBackgroundResource(R.drawable.bg_btn_secondary);
        b.setMinWidth(0);
        b.setMinimumWidth(0);
        b.setPadding(dp(12), 0, dp(12), 0);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, dp(40));
        lp.leftMargin = dp(6);
        b.setLayoutParams(lp);
        return b;
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }

    private void selectCity(String cityId) {
        TrackerState.prefs(this).edit().putString(TrackerState.KEY_CITY_ID, cityId).apply();
        refreshSelectionChips();
        notifyServiceMetaUpdate();
    }

    private void selectStatus(String status) {
        TrackerState.prefs(this).edit().putString(TrackerState.KEY_STATUS, status).apply();
        refreshSelectionChips();
        notifyServiceMetaUpdate();
    }

    private void notifyServiceMetaUpdate() {
        if (TrackerState.getSnapshot().active) {
            Intent updateIntent = new Intent(this, TrackingService.class);
            updateIntent.setAction(TrackingService.ACTION_UPDATE_META);
            startService(updateIntent);
        }
    }

    private void refreshSelectionChips() {
        String cityId = TrackerState.getCityId(this);
        styleChip(btnCityNatal, "natal".equals(cityId));
        styleChip(btnCityMacaiba, "macaiba".equals(cityId));
        styleChip(btnCitySg, "sao-goncalo".equals(cityId));

        String status = TrackerState.getStatus(this);
        styleChip(btnStatusMoving, "em_andamento".equals(status));
        styleChip(btnStatusPhoto, "parada_fotos".equals(status));
    }

    private void styleChip(Button button, boolean selected) {
        button.setBackgroundResource(selected ? R.drawable.bg_chip_selected : R.drawable.bg_chip_unselected);
        button.setTextColor(getColor(selected ? R.color.text_on_blue : R.color.text_ink));
    }

    private void startTrackingWithPermissions() {
        List<String> missing = new ArrayList<>();
        if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
            missing.add(Manifest.permission.ACCESS_FINE_LOCATION);
        }
        if (checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
            missing.add(Manifest.permission.ACCESS_COARSE_LOCATION);
        }
        if (Build.VERSION.SDK_INT >= 33 &&
                checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            missing.add(Manifest.permission.POST_NOTIFICATIONS);
        }

        if (!missing.isEmpty()) {
            pendingStartAfterPermission = true;
            requestPermissions(missing.toArray(new String[0]), REQ_PERMISSIONS);
            return;
        }

        launchTrackingService();
    }

    private void launchTrackingService() {
        Intent startIntent = new Intent(this, TrackingService.class);
        startIntent.setAction(TrackingService.ACTION_START);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            startForegroundService(startIntent);
        } else {
            startService(startIntent);
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode != REQ_PERMISSIONS || !pendingStartAfterPermission) {
            return;
        }
        pendingStartAfterPermission = false;
        boolean hasLoc =
                checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED ||
                checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;

        if (hasLoc) {
            launchTrackingService();
        } else {
            TrackerState.setMessage("Permissão de GPS negada. Libere a localização para o app.", true);
        }
    }

    private void testServerConnection() {
        final String serverUrl = TrackerState.getServerUrl(this);
        final String pin = TrackerState.getPin(this);
        TrackerState.setMessage("Testando conexão com " + serverUrl + "...", false);

        testExecutor.execute(() -> {
            HttpURLConnection conn = null;
            try {
                URL url = new URL(serverUrl + "/api/driver/verify");
                conn = (HttpURLConnection) url.openConnection();
                conn.setRequestMethod("POST");
                conn.setConnectTimeout(6000);
                conn.setReadTimeout(6000);
                conn.setRequestProperty("x-driver-pin", pin);
                int code = conn.getResponseCode();
                if (code == 200) {
                    TrackerState.setMessage("Conexão e PIN validados com sucesso!", false);
                } else if (code == 401) {
                    TrackerState.setMessage("Servidor respondeu, mas o PIN está incorreto.", true);
                } else {
                    TrackerState.setMessage("Servidor respondeu HTTP " + code + ".", true);
                }
            } catch (Exception ex) {
                TrackerState.setMessage("Falha ao conectar em " + serverUrl + ": " + ex.getMessage(), true);
            } finally {
                if (conn != null) conn.disconnect();
            }
        });
    }

    private void openBatteryOptimizationSettings() {
        try {
            PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
            if (pm != null && pm.isIgnoringBatteryOptimizations(getPackageName())) {
                Toast.makeText(this, "Otimização de bateria já está desativada para o app.", Toast.LENGTH_SHORT).show();
                return;
            }
            Intent intent = new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS);
            startActivity(intent);
        } catch (Exception ex) {
            Intent fallback = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                    Uri.fromParts("package", getPackageName(), null));
            startActivity(fallback);
        }
    }

    private void fetchAudienceSummary() {
        final String serverUrl = TrackerState.getServerUrl(this);
        final String pin = TrackerState.getPin(this);
        HttpURLConnection conn = null;
        try {
            URL url = new URL(serverUrl + "/api/driver/audience");
            conn = (HttpURLConnection) url.openConnection();
            conn.setRequestMethod("GET");
            conn.setConnectTimeout(5000);
            conn.setReadTimeout(5000);
            conn.setRequestProperty("x-driver-pin", pin);
            if (conn.getResponseCode() != 200) {
                return;
            }
            StringBuilder sb = new StringBuilder();
            try (BufferedReader reader = new BufferedReader(
                    new InputStreamReader(conn.getInputStream(), StandardCharsets.UTF_8))) {
                String line;
                while ((line = reader.readLine()) != null) {
                    sb.append(line);
                }
            }
            JSONObject json = new JSONObject(sb.toString());
            int views = json.optInt("totalViews", 0);
            int online = json.optInt("viewers", 0);
            int waiting = json.optInt("waitingCount", 0);
            JSONArray hotspots = json.optJSONArray("hotspots");
            StringBuilder listText = new StringBuilder();
            if (hotspots != null && hotspots.length() > 0) {
                for (int i = 0; i < hotspots.length(); i++) {
                    JSONObject item = hotspots.optJSONObject(i);
                    if (item == null) continue;
                    String label = item.optString("label", "Região");
                    int count = item.optInt("count", 0);
                    if (i > 0) listText.append('\n');
                    listText.append(i + 1)
                            .append(". ")
                            .append(label)
                            .append(" — ")
                            .append(count)
                            .append(count == 1 ? " pessoa" : " pessoas");
                }
            } else {
                listText.append("Nenhuma família compartilhou localização ainda.");
            }
            TrackerState.updateAudience(views, online, waiting, listText.toString());
        } catch (Exception ignored) {
        } finally {
            if (conn != null) conn.disconnect();
        }
    }

    @Override
    protected void onStart() {
        super.onStart();
        TrackerState.setListener(this);
        audienceScheduler = Executors.newSingleThreadScheduledExecutor();
        audienceScheduler.scheduleWithFixedDelay(this::fetchAudienceSummary, 0, 10, TimeUnit.SECONDS);
        loadMural();
    }

    @Override
    protected void onStop() {
        super.onStop();
        if (audienceScheduler != null) {
            audienceScheduler.shutdownNow();
            audienceScheduler = null;
        }
        TrackerState.setListener(null);
        saveServerAndPin();
    }

    @Override
    protected void onDestroy() {
        testExecutor.shutdownNow();
        muralExecutor.shutdownNow();
        super.onDestroy();
    }

    @Override
    public void onStateChanged(TrackerState.Snapshot s) {
        if (s.active) {
            tvLiveBadge.setText("Transmitindo em 2º plano");
            tvLiveBadge.setTextColor(getColor(R.color.netgo_orange));
            btnToggleTracking.setText("Encerrar transmissão");
            btnToggleTracking.setBackgroundResource(R.drawable.bg_btn_blue);
        } else {
            tvLiveBadge.setText("Transmissão parada");
            tvLiveBadge.setTextColor(getColor(R.color.text_on_blue));
            btnToggleTracking.setText("Iniciar transmissão em 2º plano");
            btnToggleTracking.setBackgroundResource(R.drawable.bg_btn_crimson);
        }

        tvViewers.setText(s.viewers + " no mapa");
        tvTotalViews.setText(String.valueOf(s.totalViews));
        tvOnlineCount.setText(String.valueOf(s.viewers));
        tvWaitingCount.setText(String.valueOf(s.waitingCount));
        tvHotspots.setText(s.hotspotsSummary);

        if (s.lat != null && s.lng != null) {
            tvCoords.setText(String.format(Locale.US, "Coordenadas: %.5f, %.5f", s.lat, s.lng));
        } else {
            tvCoords.setText("Coordenadas: aguardando GPS");
        }

        if (s.accuracy != null) {
            tvAccuracy.setText("Precisão: ±" + Math.round(s.accuracy) + " m");
        } else {
            tvAccuracy.setText("Precisão: —");
        }

        tvLastSent.setText("Último envio: " + s.lastSentTime);
        tvStatusMsg.setText(s.message);
        tvStatusMsg.setTextColor(getColor(s.isError ? R.color.text_error_on_blue : R.color.text_on_blue_muted));
    }
}

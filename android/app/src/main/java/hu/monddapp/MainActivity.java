package hu.monddapp;

import android.Manifest;
import android.annotation.SuppressLint;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.media.AudioManager;
import android.net.ConnectivityManager;
import android.net.NetworkCapabilities;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.speech.RecognitionListener;
import android.speech.RecognitionSupport;
import android.speech.RecognitionSupportCallback;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import android.view.HapticFeedbackConstants;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import androidx.activity.ComponentActivity;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.webkit.WebViewAssetLoader;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Locale;

/**
 * Vékony héj a webes app körül. Az app minden fájlja a telefonon van (assets), hálózat nélkül is indul.
 * A JavaScript a "Nativ" objektumon át kér beszédfelismerést, felolvasást és rezgést;
 * a válaszok a window.nativ(esemény) függvénybe érkeznek.
 */
public class MainActivity extends ComponentActivity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final int ASK_MIC = 1, ASK_WEB = 2;

    private WebView web;
    private AudioManager audio;
    private SpeechRecognizer recognizer;
    private boolean recognizerOnDevice, muted, listening;
    private JSONObject pendingListen;
    private PermissionRequest pendingWeb;
    private TextToSpeech tts;
    private boolean ttsReady;
    private Beszelo beszelo;
    private String insets = "[0,0,0,0]";

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        EdgeToEdge.enable(this);
        audio = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
        mute(false);   // ha az app egyszer némítva állt volna le
        setVolumeControlStream(AudioManager.STREAM_MUSIC);

        web = new WebView(this);
        setContentView(web);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        // A telefon betűméretét követi, de csak addig, amíg az elrendezés nem esik szét.
        s.setTextZoom(Math.round(100 * Math.min(1.15f, Math.max(1f, getResources().getConfiguration().fontScale))));
        web.setOverScrollMode(WebView.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        web.setHapticFeedbackEnabled(true);
        boolean proba = (getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
        if (proba) WebView.setWebContentsDebuggingEnabled(true);
        beszelo = new Beszelo(this, proba ? getFilesDir() : null, (id, hiba) -> { if (hiba) emit("mondta", "id", id, "hiba", true); else emit("mondta", "id", id); });

        WebViewAssetLoader loader = new WebViewAssetLoader.Builder()
                .addPathHandler("/", new WebViewAssetLoader.AssetsPathHandler(this)).build();
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                return loader.shouldInterceptRequest(r.getUrl());
            }

            @Override
            public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { recreate(); return true; }   // kevés memória: újratölt, nem áll le

            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                if (HOST.equals(r.getUrl().getHost())) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, r.getUrl())); } catch (RuntimeException ignored) { }
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(PermissionRequest r) { runOnUiThread(() -> askWeb(r)); }
        });
        web.addJavascriptInterface(new Bridge(), "Nativ");

        ViewCompat.setOnApplyWindowInsetsListener(web, (v, w) -> {
            Insets i = w.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
            float d = getResources().getDisplayMetrics().density;
            insets = "[" + i.top / d + "," + i.right / d + "," + i.bottom / d + "," + i.left / d + "]";
            js("window.nativ&&window.nativ({t:'szel',v:" + insets + "})");
            return w;
        });
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                // A vissza gomb az appon belül lép vissza; a kezdőlapról háttérbe teszi az appot.
                web.evaluateJavascript("!!(window.vissza&&window.vissza())", r -> { if (!"true".equals(r)) moveTaskToBack(true); });
            }
        });
        tts = new TextToSpeech(this, st -> { if (st == TextToSpeech.SUCCESS) setupTts(); });
        web.loadUrl("https://" + HOST + "/index.html");
    }

    private void js(String code) { runOnUiThread(() -> { if (web != null) web.evaluateJavascript(code, null); }); }

    private void emit(String type, Object... kv) {
        try {
            JSONObject o = new JSONObject().put("t", type);
            for (int i = 0; i < kv.length; i += 2) o.put((String) kv[i], kv[i + 1]);
            js("window.nativ&&window.nativ(" + o + ")");
        } catch (JSONException ignored) { }
    }

    // ---------- engedélyek ----------
    private boolean has(String p) { return checkSelfPermission(p) == PackageManager.PERMISSION_GRANTED; }

    private void askWeb(PermissionRequest r) {
        if (!HOST.equals(r.getOrigin().getHost())) { r.deny(); return; }
        List<String> need = new ArrayList<>();
        for (String res : r.getResources()) {
            String p = PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(res) ? Manifest.permission.CAMERA
                    : PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(res) ? Manifest.permission.RECORD_AUDIO : null;
            if (p == null) { r.deny(); return; }
            if (!has(p)) need.add(p);
        }
        if (need.isEmpty()) { r.grant(r.getResources()); return; }
        pendingWeb = r;
        requestPermissions(need.toArray(new String[0]), ASK_WEB);
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] perms, int[] res) {
        super.onRequestPermissionsResult(code, perms, res);
        boolean ok = res.length > 0;
        for (int x : res) ok &= x == PackageManager.PERMISSION_GRANTED;
        if (code == ASK_WEB && pendingWeb != null) {
            if (ok) pendingWeb.grant(pendingWeb.getResources()); else pendingWeb.deny();
            pendingWeb = null;
        }
        if (code == ASK_MIC && pendingListen != null) {
            JSONObject o = pendingListen; pendingListen = null;
            if (ok) listen(o); else emit("hiba", "kod", SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS);
        }
    }

    // ---------- beszédfelismerés ----------
    private boolean online() {
        ConnectivityManager c = (ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE);
        NetworkCapabilities n = c.getNetworkCapabilities(c.getActiveNetwork());
        return n != null && n.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED);
    }

    private void listen(JSONObject o) {
        if (!has(Manifest.permission.RECORD_AUDIO)) { pendingListen = o; requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, ASK_MIC); return; }
        boolean offline = !online(), onDevice = offline && Build.VERSION.SDK_INT >= 31 && SpeechRecognizer.isOnDeviceRecognitionAvailable(this);
        if (!onDevice && !SpeechRecognizer.isRecognitionAvailable(this)) { emit("hiba", "kod", -1); return; }
        if (recognizer == null || recognizerOnDevice != onDevice) {
            if (recognizer != null) recognizer.destroy();
            recognizer = onDevice && Build.VERSION.SDK_INT >= 31 ? SpeechRecognizer.createOnDeviceSpeechRecognizer(this) : SpeechRecognizer.createSpeechRecognizer(this);
            recognizerOnDevice = onDevice;
            recognizer.setRecognitionListener(new Ear());
        }
        Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
                .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                .putExtra(RecognizerIntent.EXTRA_LANGUAGE, "hu-HU")
                .putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, getPackageName())
                .putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
                .putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 8)
                .putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, offline)
                // Lassú beszédhez hosszabb szünetet enged (a felismerő nem minden telefonon veszi figyelembe).
                .putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 2500L)
                .putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS, 2000L)
                .putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_MINIMUM_LENGTH_MILLIS, 4000L);
        JSONArray b = o.optJSONArray("szavak");
        if (b != null && Build.VERSION.SDK_INT >= 33) {
            ArrayList<String> l = new ArrayList<>();
            for (int k = 0; k < b.length(); k++) l.add(b.optString(k));
            i.putStringArrayListExtra(RecognizerIntent.EXTRA_BIASING_STRINGS, l);
        }
        listening = true;
        mute(true);   // a felismerő minden indulásnál csippanna
        try { recognizer.startListening(i); } catch (RuntimeException e) { stopListening(); emit("hiba", "kod", SpeechRecognizer.ERROR_CLIENT); }
    }

    private void stopListening() {
        listening = false;
        if (recognizer != null) recognizer.cancel();
        mute(false);
    }

    private void mute(boolean on) {
        if (on == muted && on) return;
        try { audio.adjustStreamVolume(AudioManager.STREAM_MUSIC, on ? AudioManager.ADJUST_MUTE : AudioManager.ADJUST_UNMUTE, 0); muted = on; } catch (RuntimeException ignored) { }
    }

    private class Ear implements RecognitionListener {
        private long lastRms;

        private void send(String type, Bundle b) {
            ArrayList<String> l = b == null ? null : b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
            float[] c = b == null ? null : b.getFloatArray(SpeechRecognizer.CONFIDENCE_SCORES);
            JSONArray conf = new JSONArray();
            if (c != null) for (float f : c) conf.put(Math.round(f * 100));
            emit(type, "alt", new JSONArray(l == null ? Collections.emptyList() : l), "biztos", conf);
        }

        @Override public void onReadyForSpeech(Bundle p) { emit("kesz", "offline", recognizerOnDevice); }
        @Override public void onBeginningOfSpeech() { emit("kezdi"); }
        @Override public void onRmsChanged(float db) { long n = System.currentTimeMillis(); if (n - lastRms > 60) { lastRms = n; emit("ero", "v", Math.round(db * 10) / 10.0); } }
        @Override public void onBufferReceived(byte[] b) { }
        @Override public void onEndOfSpeech() { emit("veget"); }
        @Override public void onError(int e) { if (listening) emit("hiba", "kod", e); }
        @Override public void onResults(Bundle b) { if (listening) send("vege", b); }
        @Override public void onPartialResults(Bundle b) { if (listening) send("resz", b); }
        @Override public void onEvent(int t, Bundle b) { }
    }

    // ---------- felolvasás ----------
    private void setupTts() {
        Locale hu = new Locale("hu", "HU");
        if (tts.setLanguage(hu) < TextToSpeech.LANG_AVAILABLE) { emit("tts-nincs"); return; }
        Voice best = null;
        try {
            for (Voice v : tts.getVoices()) {
                if (!"hu".equals(v.getLocale().getLanguage()) || v.isNetworkConnectionRequired() || v.getFeatures().contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED)) continue;
                if (best == null || v.getQuality() > best.getQuality()) best = v;
            }
            if (best != null) tts.setVoice(best);
        } catch (RuntimeException ignored) { }
        tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
            @Override public void onStart(String id) { }
            @Override public void onDone(String id) { emit("mondta", "id", id); }
            @Override public void onError(String id) { emit("mondta", "id", id, "hiba", true); }
            @Override public void onStop(String id, boolean interrupted) { emit("mondta", "id", id); }
        });
        ttsReady = true;
    }

    // ---------- amit a JavaScript hívhat ----------
    private class Bridge {
        @JavascriptInterface public String szel() { return insets; }
        @JavascriptInterface public boolean vanHang() { return ttsReady; }
        @JavascriptInterface public boolean online() { return MainActivity.this.online(); }

        @JavascriptInterface
        public String verzio() {
            try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionName; } catch (PackageManager.NameNotFoundException e) { return ""; }
        }

        @JavascriptInterface
        public void hallgat(String json) {
            JSONObject o; try { o = new JSONObject(json); } catch (JSONException e) { o = new JSONObject(); }
            final JSONObject q = o;
            runOnUiThread(() -> listen(q));
        }

        @JavascriptInterface public void elhallgat() { runOnUiThread(MainActivity.this::stopListening); }

        @JavascriptInterface
        public void mond(String text, float rate, String id) {
            if (!ttsReady) { emit("mondta", "id", id, "hiba", true); return; }
            runOnUiThread(() -> { mute(false); tts.setSpeechRate(rate); tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, id); });
        }

        /** Élő hang: nincs | tolt | kesz (lásd Beszelo). */
        @JavascriptInterface public String eloHang() { return beszelo.allapot(); }

        @JavascriptInterface
        public void mondElo(String text, float rate, String id) { runOnUiThread(() -> mute(false)); beszelo.mond(text, rate, id); }

        @JavascriptInterface public void mondElore(String text, float rate) { beszelo.elore(text, rate); }

        /** Ha a mikrofont kétszer elutasították, az Android többé nem kérdez: csak a beállításokban lehet engedélyezni. */
        @JavascriptInterface
        public void beallitasok() {
            runOnUiThread(() -> startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", getPackageName(), null))));
        }

        @JavascriptInterface public void csend() { beszelo.csend(); if (ttsReady) tts.stop(); }

        @JavascriptInterface
        public void rezeg(String mi) {
            int c = "jo".equals(mi) ? (Build.VERSION.SDK_INT >= 30 ? HapticFeedbackConstants.CONFIRM : HapticFeedbackConstants.LONG_PRESS)
                    : "nem".equals(mi) ? (Build.VERSION.SDK_INT >= 30 ? HapticFeedbackConstants.REJECT : HapticFeedbackConstants.LONG_PRESS)
                    : HapticFeedbackConstants.CLOCK_TICK;
            runOnUiThread(() -> web.performHapticFeedback(c));
        }

        @JavascriptInterface
        public void ebren(boolean on) {
            runOnUiThread(() -> { if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); });
        }

        @JavascriptInterface
        public void sotet(boolean dark) {
            runOnUiThread(() -> {
                WindowCompat.getInsetsController(getWindow(), web).setAppearanceLightStatusBars(!dark);
                WindowCompat.getInsetsController(getWindow(), web).setAppearanceLightNavigationBars(!dark);
            });
        }

        /** Megkérdezi, van-e a telefonon magyar felismerő net nélkül; ha letölt = true, elindítja a letöltését. */
        @JavascriptInterface
        public void offline(boolean letolt) {
            if (Build.VERSION.SDK_INT < 33 || !SpeechRecognizer.isOnDeviceRecognitionAvailable(MainActivity.this)) { emit("offline", "allapot", "nincs"); return; }
            runOnUiThread(() -> {
                SpeechRecognizer r = SpeechRecognizer.createOnDeviceSpeechRecognizer(MainActivity.this);
                Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).putExtra(RecognizerIntent.EXTRA_LANGUAGE, "hu-HU");
                r.checkRecognitionSupport(i, getMainExecutor(), new RecognitionSupportCallback() {
                    @Override
                    public void onSupportResult(RecognitionSupport s) {
                        String a = hu(s.getInstalledOnDeviceLanguages()) ? "kesz" : hu(s.getPendingOnDeviceLanguages()) ? "tolt" : hu(s.getSupportedOnDeviceLanguages()) ? "letoltheto" : "nincs";
                        if (letolt && "letoltheto".equals(a)) { r.triggerModelDownload(i); a = "tolt"; }
                        emit("offline", "allapot", a);
                        web.postDelayed(r::destroy, 2000);
                    }

                    @Override public void onError(int e) { emit("offline", "allapot", "nincs", "kod", e); r.destroy(); }
                });
            });
        }

        private boolean hu(List<String> l) { for (String x : l) if (x.toLowerCase(Locale.ROOT).startsWith("hu")) return true; return false; }
    }

    // ---------- életciklus ----------
    @Override
    protected void onPause() {
        stopListening();
        beszelo.csend();
        if (ttsReady) tts.stop();
        js("window.nativ&&window.nativ({t:'hatter'})");
        super.onPause();
    }

    @Override
    protected void onResume() { super.onResume(); web.onResume(); js("window.nativ&&window.nativ({t:'eloter'})"); }

    @Override
    public void onTrimMemory(int szint) { super.onTrimMemory(szint); if (szint >= TRIM_MEMORY_BACKGROUND) beszelo.elenged(); }

    @Override
    protected void onDestroy() {
        beszelo.vege();
        if (recognizer != null) recognizer.destroy();
        if (tts != null) tts.shutdown();
        web.destroy(); web = null;
        super.onDestroy();
    }
}

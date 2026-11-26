package com.sokinternet.plugins.p4w4;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import android.view.View;
import android.view.ViewGroup;
import android.util.Log;
import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;

import android.content.Context;
import android.media.AudioManager;
import android.media.AudioRecord;
import android.media.AudioFormat;
import android.media.MediaRecorder;
import android.media.ToneGenerator;
import android.media.AudioAttributes;
import android.media.Ringtone;
import android.media.RingtoneManager;

import android.os.Process;
import android.os.Build;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import android.util.DisplayMetrics;

import android.webkit.WebView;
import android.content.SharedPreferences;

import com.getcapacitor.Bridge;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import android.os.Handler;
import android.os.Looper;
import android.content.res.AssetManager;
import android.net.Uri;

import org.json.JSONException;
import org.json.JSONObject;
import org.json.JSONArray;
import org.vosk.Model;
import org.vosk.Recognizer;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileNotFoundException;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.RandomAccessFile;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.atomic.AtomicBoolean;

import com.google.mlkit.nl.languageid.IdentifiedLanguage;
import com.google.mlkit.nl.languageid.LanguageIdentification;
import com.google.mlkit.nl.languageid.LanguageIdentifier;
import com.google.mlkit.common.model.DownloadConditions;
import com.google.mlkit.nl.translate.TranslateLanguage;
import com.google.mlkit.nl.translate.Translator;
import com.google.mlkit.nl.translate.TranslatorOptions;
import com.google.mlkit.nl.translate.Translation;

@CapacitorPlugin(name = "P4w4Plugin")
public class P4w4PluginPlugin extends Plugin {
    public static final String NATIVE_CHROME_PREFS = "p4w4_native_chrome";
    public static final String PREF_BG = "backgroundColor";
    public static final String PREF_LIGHT_ICONS = "lightIcons";
    public static final String PREF_LEGACY_CHROME_DEBUG = "legacyChromeDebug";
    public static final String PREF_DISPLAY_ZOOM_COMPENSATION_ENABLED = "displayZoomCompensationEnabled";
    public static final String PREF_DISPLAY_ZOOM_COMPENSATION_FACTOR = "displayZoomCompensationFactor";
    public static final int DEFAULT_DISPLAY_ZOOM_COMPENSATION_TEXT_ZOOM = 92;
    private static final String LEGACY_STATUSBAR_COLOR = "#A7C6F7";
    private static final String LEGACY_NAVBAR_COLOR = "#EEF3FF";
    private static final String LEGACY_TEST_WINDOW_COLOR = "#00ffff";
    private static final String LEGACY_TEST_STATUSBAR_COLOR = "#ffff00";
    private static final String LEGACY_TEST_NAVBAR_COLOR = "#ff8800";

    private P4w4Plugin implementation = new P4w4Plugin();
    private static final String DEFAULT_VOSK_MODEL = "vosk-model-small-en-us-0.15";
    private static final String PREFERRED_VOSK_MODEL = "vosk-model-large-en-us-0.22";
    private static final Object VOSK_LOCK = new Object();
    private static final Object TRANSLATION_LOCK = new Object();
    private static Model voskModel = null;
    private static String voskModelPath = null;
    private static final int NATIVE_RECORD_SAMPLE_RATE = 16000;
    private final Object nativeRecordingLock = new Object();
    private AudioRecord nativeAudioRecord;
    private Thread nativeRecordingThread;
    private File nativeRecordingFile;
    private long nativeRecordingStartedAt;
    private final AtomicBoolean nativeRecordingStopRequested = new AtomicBoolean(false);
    private static Translator spanishToEnglishTranslator = null;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private static final int LEGACY_ANDROID_MAX_SDK = 31;

    private boolean isLegacyAndroidDevice() {
        return Build.VERSION.SDK_INT <= LEGACY_ANDROID_MAX_SDK;
    }

    private boolean isLegacyChromeDebugEnabled() {
        try {
            SharedPreferences prefs = getContext().getSharedPreferences(NATIVE_CHROME_PREFS, Context.MODE_PRIVATE);
            return prefs.getBoolean(PREF_LEGACY_CHROME_DEBUG, false);
        } catch (Exception error) {
            return false;
        }
    }

    private int normalizeDisplayZoomCompensationTextZoom(double factor) {
        if (Double.isNaN(factor) || Double.isInfinite(factor)) {
            return DEFAULT_DISPLAY_ZOOM_COMPENSATION_TEXT_ZOOM;
        }
        int textZoom = (int) Math.round(factor * 100.0d);
        return Math.max(50, Math.min(100, textZoom));
    }

    private int getStoredDisplayZoomCompensationTextZoom(SharedPreferences prefs) {
        String raw = prefs.getString(PREF_DISPLAY_ZOOM_COMPENSATION_FACTOR, "");
        if (raw == null || raw.trim().isEmpty()) {
            return DEFAULT_DISPLAY_ZOOM_COMPENSATION_TEXT_ZOOM;
        }
        try {
            return normalizeDisplayZoomCompensationTextZoom(Double.parseDouble(raw));
        } catch (Exception error) {
            return DEFAULT_DISPLAY_ZOOM_COMPENSATION_TEXT_ZOOM;
        }
    }

    private JSObject buildDisplayZoomCompensationInfo(Boolean appliedOverride) {
        SharedPreferences prefs = getContext().getSharedPreferences(NATIVE_CHROME_PREFS, Context.MODE_PRIVATE);
        boolean enabled = prefs.getBoolean(PREF_DISPLAY_ZOOM_COMPENSATION_ENABLED, false);
        int textZoom = getStoredDisplayZoomCompensationTextZoom(prefs);
        double factor = textZoom / 100.0d;
        DisplayMetrics metrics = getContext().getResources().getDisplayMetrics();
        android.content.res.Configuration configuration = getContext().getResources().getConfiguration();
        WebView webView = bridge != null && bridge.getWebView() instanceof WebView ? (WebView) bridge.getWebView() : null;

        JSObject ret = new JSObject();
        ret.put("supported", true);
        ret.put("enabled", enabled);
        ret.put("applied", appliedOverride != null ? appliedOverride.booleanValue() : enabled);
        ret.put("factor", factor);
        ret.put("textZoom", 100);
        ret.put("currentZoom", 1.0d);
        ret.put("mode", "webScale");
        ret.put("platform", "android");
        ret.put("osVersion", String.valueOf(Build.VERSION.SDK_INT));
        ret.put("fontScale", configuration.fontScale);
        ret.put("density", metrics.density);
        ret.put("scaledDensity", metrics.scaledDensity);
        ret.put("screenWidthPx", metrics.widthPixels);
        ret.put("screenHeightPx", metrics.heightPixels);
        ret.put("screenWidthPoints", configuration.screenWidthDp);
        ret.put("screenHeightPoints", configuration.screenHeightDp);
        ret.put("webViewWidth", webView != null ? webView.getWidth() : 0);
        ret.put("webViewHeight", webView != null ? webView.getHeight() : 0);
        return ret;
    }

    private void applyStatusBarIcons(android.view.Window window, boolean lightIcons) {
        WindowInsetsControllerCompat controller =
            WindowCompat.getInsetsController(window, window.getDecorView());
        if (controller != null) {
            controller.setAppearanceLightStatusBars(!lightIcons);
            controller.setAppearanceLightNavigationBars(!lightIcons);
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            int flags = window.getDecorView().getSystemUiVisibility();
            if (lightIcons) {
                flags &= ~View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
            } else {
                flags |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                if (lightIcons) {
                    flags &= ~View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
                } else {
                    flags |= View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
                }
            }
            window.getDecorView().setSystemUiVisibility(flags);
        }
    }

    private void applyStatusBarIconsWithRetries(android.view.Window window, boolean lightIcons, String tag) {
        applyStatusBarIcons(window, lightIcons);
        int[] retryDelaysMs = new int[] { 60, 180, 420, 900 };
        for (int delayMs : retryDelaysMs) {
            mainHandler.postDelayed(() -> {
                try {
                    applyStatusBarIcons(window, lightIcons);
                    Log.i("P4w4Plugin", ">#P4w4Plugin#> applyStatusBarIcons retry: lightIcons=" + lightIcons + " delayMs=" + delayMs + " tag=" + tag);
                } catch (Exception error) {
                    Log.e("P4w4Plugin", ">#P4w4Plugin#> applyStatusBarIcons retry error: " + error.getMessage());
                }
            }, delayMs);
        }
    }

    private int getStatusBarHeightPx() {
        int result = 0;
        int resourceId = getContext().getResources().getIdentifier("status_bar_height", "dimen", "android");
        if (resourceId > 0) {
            result = getContext().getResources().getDimensionPixelSize(resourceId);
        }
        return result;
    }

    private GradientDrawable createLegacyWindowBackgroundDrawable() {
        GradientDrawable drawable = new GradientDrawable(
            GradientDrawable.Orientation.TOP_BOTTOM,
            new int[] {
                Color.parseColor("#A7C6F7"),
                Color.parseColor("#B6CFF8"),
                Color.parseColor("#EEF3FF")
            }
        );
        return drawable;
    }

    private void applyLegacyNativeChrome(android.view.Window window, View webView, int requestedColor, boolean transparentChrome, boolean debugEnabled) {
        if (debugEnabled) {
            window.setStatusBarColor(Color.parseColor(LEGACY_TEST_STATUSBAR_COLOR));
            window.setNavigationBarColor(Color.parseColor(LEGACY_TEST_NAVBAR_COLOR));
            window.getDecorView().setBackgroundColor(Color.parseColor(LEGACY_TEST_WINDOW_COLOR));
            if (webView != null) {
                webView.setBackgroundColor(Color.TRANSPARENT);
            }
            return;
        }

        if (transparentChrome) {
            window.setStatusBarColor(Color.parseColor(LEGACY_STATUSBAR_COLOR));
            window.setNavigationBarColor(Color.parseColor(LEGACY_NAVBAR_COLOR));
            window.setBackgroundDrawable(createLegacyWindowBackgroundDrawable());
            window.getDecorView().setBackground(createLegacyWindowBackgroundDrawable());
        } else {
            window.setStatusBarColor(requestedColor);
            window.setNavigationBarColor(requestedColor);
            window.getDecorView().setBackgroundColor(requestedColor);
        }

        if (webView != null) {
            webView.setBackgroundColor(Color.TRANSPARENT);
        }
    }

    private void applyWebViewStatusBarLayout(View webView, boolean edgeToEdge) {
        if (webView == null) return;
        ViewGroup.LayoutParams params = webView.getLayoutParams();
        if (params == null) return;

        if (edgeToEdge) {
            webView.setTranslationY(0);
            params.height = ViewGroup.LayoutParams.MATCH_PARENT;
            webView.setLayoutParams(params);
            webView.requestLayout();
            Log.i("P4w4Plugin", ">#P4w4Plugin#> applyWebViewStatusBarLayout: edge-to-edge");
            return;
        }

        int offsetPx = getStatusBarHeightPx();
        if (offsetPx <= 0) return;
        View parent = webView.getParent() instanceof View ? (View) webView.getParent() : null;
        int fullHeight = parent != null && parent.getHeight() > offsetPx
            ? parent.getHeight()
            : getContext().getResources().getDisplayMetrics().heightPixels;
        webView.setTranslationY(offsetPx);
        params.height = Math.max(1, fullHeight - offsetPx);
        webView.setLayoutParams(params);
        webView.requestLayout();
        Log.i("P4w4Plugin", ">#P4w4Plugin#> applyWebViewStatusBarLayout: offset=" + offsetPx + " height=" + params.height);
    }

    @PluginMethod
    public void echo(PluginCall call) {
        String value = call.getString("value");

        JSObject ret = new JSObject();
        ret.put("value", implementation.echo(value));
        call.resolve(ret);
    }
    
    @PluginMethod
    public void reverse(PluginCall call) {
        String value = call.getString("value");
        if (value == null) {
            call.reject("Falta el valor.");
            return;
        }

        String reversed = new StringBuilder(value).reverse().toString();
        JSObject result = new JSObject();
        result.put("value", reversed);
        call.resolve(result);
    }

    @PluginMethod
    public void resizeWebView(PluginCall call) {
        if (isLegacyAndroidDevice()) {
            call.resolve();
            return;
        }
        Integer offset = call.getInt("offset");
        if (offset == null) {
            Log.i("P4w4Plugin", ">#P4w4Plugin#> resizeWebView: Falta el offset.");
            call.reject("Falta el offset.");
            return;
        }

        Log.i("P4w4Plugin", String.format(">#P4w4Plugin#> resizeWebView: Reduciendo altura del WebView en %d px.",offset ) );
        // Ejecutamos en el hilo principal porque manipulamos UI
        getActivity().runOnUiThread(() -> {
            View webView = bridge.getWebView();
            ViewGroup.LayoutParams params = webView.getLayoutParams();

            if (params != null) {

                int originalHeight = webView.getHeight();

                // Convertir el offset (que viene en dp (density-independent pixels) ) según la densidad en pixeles de verdad, que es lo que manejan las funciones que tratan el WebView.
                //float density = getContext().getResources().getDisplayMetrics().density;
                //int offsetPx = Math.round(offset * density);

                // Viene en px (Píxeles reales)
                int offsetPx = offset;

                int newHeight = originalHeight - offsetPx;

                Log.i("P4w4Plugin", ">#P4w4Plugin#> resizeWebView: WebView height original: " + originalHeight + ", nuevo: " + newHeight);

                // Forzamos altura absoluta en píxeles
                params.height = newHeight;
                //webView.setBackgroundColor(Color.RED);                
                webView.setLayoutParams(params);
                webView.requestLayout();

                Log.i("P4w4Plugin", ">#P4w4Plugin#> resizeWebView: Hecho.");
            } 
            else 
            {
                Log.i("P4w4Plugin", ">#P4w4Plugin#> resizeWebView: webView.getLayoutParams() devolvió null.");
            }

            call.resolve();
        });
    }

    @PluginMethod
    public void offsetTopWebView(PluginCall call) {
        if (isLegacyAndroidDevice()) {
            call.resolve();
            return;
        }
        Integer offset = call.getInt("offset");
        if (offset == null) {
            Log.i("P4w4Plugin", ">#P4w4Plugin#> offsetTopWebView: Falta el offset.");
            call.reject("Falta el offset.");
            return;
        }

        Log.i("P4w4Plugin", String.format(">#P4w4Plugin#> offsetTopWebView: Desplazando WebView en %d px.",offset ) );
        getActivity().runOnUiThread(() -> {
            View webView = getBridge().getWebView();
            ViewGroup.LayoutParams params = webView.getLayoutParams();

            // Convertir el offset (que viene en dp (density-independent pixels) ) según la densidad en pixeles de verdad, que es lo que manejan las funciones que tratan el WebView.
            //float density = getContext().getResources().getDisplayMetrics().density;
            //int offsetPx = Math.round(offset * density);

            // Viene en px (Píxeles reales)
            int offsetPx = offset;

            if (params != null) {
                if (offset >= 0) {
                    int newHeight = webView.getHeight() - offsetPx;
                    webView.setTranslationY(offsetPx);
                    params.height = newHeight;
                    webView.setLayoutParams(params);
                    webView.requestLayout();

                    Log.i("P4w4Plugin", ">#P4w4Plugin#> offsetTopWebView: WebView desplazado hacia abajo " + offsetPx + "px y altura reducida a " + newHeight);
                } else {
                    webView.setTranslationY(0);
                    params.height = ViewGroup.LayoutParams.MATCH_PARENT;
                    webView.setLayoutParams(params);
                    webView.requestLayout();

                    Log.i("P4w4Plugin", ">#P4w4Plugin#> offsetTopWebView: WebView restaurado a altura completa");
                }

                call.resolve();
            } else {
                call.reject(">#P4w4Plugin#> offsetTopWebView: No se pudo obtener LayoutParams del WebView.");
            }
        });
    }


    @PluginMethod
    public void getStatusBarHeight(PluginCall call) {
        int result = 0;
        int resourceId = getContext().getResources().getIdentifier("status_bar_height", "dimen", "android");
        if (resourceId > 0) {
            Log.i("P4w4Plugin", ">#P4w4Plugin#> getStatusBarHeight: resourceId:" + resourceId);
            result = getContext().getResources().getDimensionPixelSize(resourceId);
        }
        else
        {
            Log.i("P4w4Plugin", ">#P4w4Plugin#> getStatusBarHeight: no se pudo obtener resourceId.");
        }
        JSObject ret = new JSObject();
        ret.put("height", result);
        ret.put("platform", "android");
        ret.put("osVersion", String.valueOf(Build.VERSION.SDK_INT));
        Log.i("P4w4Plugin", ">#P4w4Plugin#> getStatusBarHeight: StatusBar height: " + result + "px");
        call.resolve(ret);
    }

    @PluginMethod
    public void getSystemInsets(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("top", 0);
        ret.put("right", 0);
        ret.put("bottom", 0);
        ret.put("left", 0);
        ret.put("platform", "android");
        ret.put("osVersion", String.valueOf(Build.VERSION.SDK_INT));

        try {
            View decorView = getActivity() != null ? getActivity().getWindow().getDecorView() : null;
            WindowInsetsCompat compatInsets = decorView != null ? ViewCompat.getRootWindowInsets(decorView) : null;
            if (compatInsets != null) {
                Insets systemBars = compatInsets.getInsets(WindowInsetsCompat.Type.systemBars());
                ret.put("top", systemBars.top);
                ret.put("right", systemBars.right);
                ret.put("bottom", systemBars.bottom);
                ret.put("left", systemBars.left);
                Log.i("P4w4Plugin", ">#P4w4Plugin#> getSystemInsets: systemBars=" + systemBars + " osVersion=" + Build.VERSION.SDK_INT);
            } else {
                Log.i("P4w4Plugin", ">#P4w4Plugin#> getSystemInsets: insets=null osVersion=" + Build.VERSION.SDK_INT);
            }
        } catch (Exception error) {
            Log.e("P4w4Plugin", ">#P4w4Plugin#> getSystemInsets error: " + error.getMessage());
        }

        call.resolve(ret);
    }

    @PluginMethod
    public void getUmpConsentModeValues(PluginCall call) {
        String values = null;
        try {
            File prefsDir = new File(getContext().getApplicationInfo().dataDir, "shared_prefs");
            File[] prefsFiles = prefsDir.listFiles((dir, name) -> name.endsWith(".xml"));
            if (prefsFiles != null) {
                for (File prefsFile : prefsFiles) {
                    String name = prefsFile.getName();
                    name = name.substring(0, name.length() - 4);
                    values = getContext().getSharedPreferences(name, Context.MODE_PRIVATE)
                        .getString("UMP_consentModeValues", null);
                    if (values != null) break;
                }
            }
        } catch (Exception error) {
            Log.w("P4w4Plugin", "Could not read UMP consent mode values", error);
        }
        JSObject result = new JSObject();
        if (values != null) result.put("values", values);
        else result.put("values", (String) null);
        call.resolve(result);
    }

    @PluginMethod
    public void getDisplayZoomCompensationInfo(PluginCall call) {
        call.resolve(buildDisplayZoomCompensationInfo(null));
    }

    @PluginMethod
    public void setDisplayZoomCompensation(PluginCall call) {
        boolean enabled = call.getBoolean("enabled", false);
        double factor = call.getDouble("factor", DEFAULT_DISPLAY_ZOOM_COMPENSATION_TEXT_ZOOM / 100.0d);
        int textZoom = normalizeDisplayZoomCompensationTextZoom(factor);
        getActivity().runOnUiThread(() -> {
            try {
                SharedPreferences prefs = getContext().getSharedPreferences(NATIVE_CHROME_PREFS, Context.MODE_PRIVATE);
                prefs.edit()
                    .putBoolean(PREF_DISPLAY_ZOOM_COMPENSATION_ENABLED, enabled)
                    .putString(PREF_DISPLAY_ZOOM_COMPENSATION_FACTOR, String.valueOf(textZoom / 100.0d))
                    .apply();
                boolean applied = true;
                Log.i("P4w4Plugin", ">#P4w4Plugin#> displayZoomCompensation stored: enabled=" + enabled + " factor=" + (textZoom / 100.0d) + " mode=webScale");
                call.resolve(buildDisplayZoomCompensationInfo(Boolean.valueOf(applied)));
            } catch (Exception error) {
                call.reject("Error aplicando display zoom compensation.", error);
            }
        });
    }

    @PluginMethod
    public void setNativeChrome(PluginCall call) {
        String backgroundColor = call.getString("backgroundColor");
        boolean lightIcons = call.getBoolean("lightIcons", false);
        boolean legacyChromeDebug = call.getBoolean("legacyChromeDebug", isLegacyChromeDebugEnabled());
        String source = call.getString("source", "");
        String path = call.getString("path", "");
        if (backgroundColor == null || backgroundColor.trim().isEmpty()) {
            call.reject("Color de fondo invalido.");
            return;
        }

        getActivity().runOnUiThread(() -> {
            try {
                if (isLegacyAndroidDevice()) {
                    int color = Color.parseColor(backgroundColor);
                    boolean transparentChrome = Color.alpha(color) == 0;
                    SharedPreferences prefs = getContext().getSharedPreferences(NATIVE_CHROME_PREFS, Context.MODE_PRIVATE);
                    prefs.edit()
                        .putString(PREF_BG, backgroundColor)
                        .putBoolean(PREF_LIGHT_ICONS, lightIcons)
                        .putBoolean(PREF_LEGACY_CHROME_DEBUG, legacyChromeDebug)
                        .apply();
                    android.view.Window window = getActivity().getWindow();
                    View webView = bridge.getWebView();
                    applyLegacyNativeChrome(window, webView, color, transparentChrome, legacyChromeDebug);
                    applyStatusBarIconsWithRetries(window, lightIcons, source + "|" + path);
                    Log.i("P4w4Plugin", ">#P4w4Plugin#> setNativeChrome(legacy): bg=" + backgroundColor + " transparentChrome=" + transparentChrome + " lightIcons=" + lightIcons + " legacyChromeDebug=" + legacyChromeDebug + " source=" + source + " path=" + path);
                    call.resolve();
                    return;
                }
                int color = Color.parseColor(backgroundColor);
                boolean transparentChrome = Color.alpha(color) == 0;
                int nativeBackdropColor = transparentChrome ? Color.parseColor("#a7c6f7") : color;
                android.view.Window window = getActivity().getWindow();
                WindowCompat.setDecorFitsSystemWindows(window, !transparentChrome);
                window.setStatusBarColor(transparentChrome ? Color.TRANSPARENT : color);
                window.getDecorView().setBackgroundColor(nativeBackdropColor);

                View webView = bridge.getWebView();
                if (webView != null) {
                    webView.setBackgroundColor(Color.TRANSPARENT);
                    applyWebViewStatusBarLayout(webView, transparentChrome);
                }
                SharedPreferences prefs = getContext().getSharedPreferences(NATIVE_CHROME_PREFS, Context.MODE_PRIVATE);
                prefs.edit()
                    .putString(PREF_BG, backgroundColor)
                    .putBoolean(PREF_LIGHT_ICONS, lightIcons)
                    .apply();
                applyStatusBarIconsWithRetries(window, lightIcons, source + "|" + path);

                Log.i("P4w4Plugin", ">#P4w4Plugin#> setNativeChrome: bg=" + backgroundColor + " transparentChrome=" + transparentChrome + " lightIcons=" + lightIcons + " source=" + source + " path=" + path);
                call.resolve();
            } catch (IllegalArgumentException error) {
                call.reject("Color de fondo invalido.", error);
            }
        });
    }

    @PluginMethod
    public void setLegacyChromeDebug(PluginCall call) {
        boolean enabled = call.getBoolean("enabled", false);
        getActivity().runOnUiThread(() -> {
            try {
                SharedPreferences prefs = getContext().getSharedPreferences(NATIVE_CHROME_PREFS, Context.MODE_PRIVATE);
                prefs.edit().putBoolean(PREF_LEGACY_CHROME_DEBUG, enabled).apply();

                if (isLegacyAndroidDevice()) {
                    String backgroundColor = prefs.getString(PREF_BG, "#00000000");
                    boolean lightIcons = prefs.getBoolean(PREF_LIGHT_ICONS, true);
                    int color = Color.parseColor(backgroundColor);
                    boolean transparentChrome = Color.alpha(color) == 0;
                    android.view.Window window = getActivity().getWindow();
                    View webView = bridge != null ? bridge.getWebView() : null;
                    applyLegacyNativeChrome(window, webView, color, transparentChrome, enabled);
                    applyStatusBarIconsWithRetries(window, lightIcons, "setLegacyChromeDebug");
                }

                JSObject ret = new JSObject();
                ret.put("enabled", enabled);
                ret.put("platform", "android");
                ret.put("osVersion", String.valueOf(Build.VERSION.SDK_INT));
                call.resolve(ret);
            } catch (Exception error) {
                call.reject("Error aplicando debug chrome legacy.", error);
            }
        });
    }

    @PluginMethod
    public void playUiSfx(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("started", false);
        ret.put("mode", "android");
        call.resolve(ret);
    }

    @PluginMethod
    public void detectLanguage(PluginCall call) {
        String rawText = call.getString("text", "");
        String text = rawText == null ? "" : rawText.trim();
        JSObject result = new JSObject();
        result.put("available", true);
        result.put("textLength", text.length());
        result.put("alphaChars", countAlphaChars(text));

        if (text.isEmpty()) {
            result.put("dominantLanguage", "");
            result.put("confidence", 0);
            result.put("alternatives", new JSONArray());
            call.resolve(result);
            return;
        }

        LanguageIdentifier identifier = LanguageIdentification.getClient();
        identifier
            .identifyPossibleLanguages(text)
            .addOnSuccessListener(identifiedLanguages -> {
                JSONArray alternatives = new JSONArray();
                String dominantLanguage = "";
                double confidence = 0;

                for (IdentifiedLanguage identifiedLanguage : identifiedLanguages) {
                    String languageTag = identifiedLanguage.getLanguageTag();
                    float languageConfidence = identifiedLanguage.getConfidence();
                    if (languageTag == null || languageTag.isEmpty() || "und".equals(languageTag)) {
                        continue;
                    }
                    JSObject language = new JSObject();
                    language.put("language", languageTag);
                    language.put("confidence", languageConfidence);
                    alternatives.put(language);
                    if (dominantLanguage.isEmpty()) {
                        dominantLanguage = languageTag;
                        confidence = languageConfidence;
                    }
                }

                result.put("dominantLanguage", dominantLanguage);
                result.put("confidence", confidence);
                result.put("alternatives", alternatives);
                try {
                    identifier.close();
                } catch (Exception ignored) {
                }
                call.resolve(result);
            })
            .addOnFailureListener(error -> {
                try {
                    identifier.close();
                } catch (Exception ignored) {
                }
            call.reject("Error detectando idioma: " + error.getMessage(), error);
            });
    }

    private String normalizeTranslationLanguage(String language) {
        if (language == null) return "";
        String normalized = language.trim().toLowerCase();
        if (normalized.isEmpty()) return "";
        return normalized.split("[-_]")[0];
    }

    @Override
    protected void handleOnDestroy() {
        synchronized (TRANSLATION_LOCK) {
            if (spanishToEnglishTranslator != null) {
                try {
                    spanishToEnglishTranslator.close();
                } catch (Exception ignored) {
                }
                spanishToEnglishTranslator = null;
            }
        }
        super.handleOnDestroy();
    }

    private Translator getSpanishEnglishTranslator() {
        synchronized (TRANSLATION_LOCK) {
            if (spanishToEnglishTranslator == null) {
                TranslatorOptions options = new TranslatorOptions.Builder()
                    .setSourceLanguage(TranslateLanguage.SPANISH)
                    .setTargetLanguage(TranslateLanguage.ENGLISH)
                    .build();
                spanishToEnglishTranslator = Translation.getClient(options);
            }
            return spanishToEnglishTranslator;
        }
    }

    @PluginMethod
    public void getTranslationStatus(PluginCall call) {
        String sourceLanguage = normalizeTranslationLanguage(call.getString("sourceLanguage", "es"));
        String targetLanguage = normalizeTranslationLanguage(call.getString("targetLanguage", "en"));
        boolean supportedPair = "es".equals(sourceLanguage) && ("en".equals(targetLanguage) || targetLanguage.isEmpty());

        JSObject result = new JSObject();
        result.put("available", supportedPair);
        result.put("engine", "android-mlkit");
        result.put("platform", "android");
        result.put("sourceLanguage", sourceLanguage);
        result.put("targetLanguage", targetLanguage.isEmpty() ? "en" : targetLanguage);
        result.put("modelDownloaded", false);
        result.put("osVersion", String.valueOf(Build.VERSION.SDK_INT));
        result.put("reason", supportedPair ? "" : "unsupported_language_pair");
        call.resolve(result);
    }

    @PluginMethod
    public void translateText(PluginCall call) {
        String rawText = call.getString("text", "");
        String text = rawText == null ? "" : rawText.trim();
        String sourceLanguage = normalizeTranslationLanguage(call.getString("sourceLanguage", ""));
        String targetLanguage = normalizeTranslationLanguage(call.getString("targetLanguage", "en"));

        JSObject result = new JSObject();
        result.put("sourceLanguage", sourceLanguage);
        result.put("targetLanguage", targetLanguage.isEmpty() ? "en" : targetLanguage);
        result.put("sourceText", text);
        result.put("translatedText", "");
        result.put("engine", "android-mlkit");
        result.put("available", true);

        if (text.isEmpty()) {
            result.put("available", false);
            result.put("reason", "empty");
            call.resolve(result);
            return;
        }

        if ("en".equals(sourceLanguage) && ("".equals(targetLanguage) || "en".equals(targetLanguage))) {
            result.put("translatedText", text);
            result.put("available", true);
            result.put("modelDownloaded", true);
            call.resolve(result);
            return;
        }

        if (!"es".equals(sourceLanguage) || !("en".equals(targetLanguage) || targetLanguage.isEmpty())) {
            result.put("available", false);
            result.put("reason", "unsupported_language_pair");
            call.resolve(result);
            return;
        }

        Translator translator = getSpanishEnglishTranslator();
        DownloadConditions conditions = new DownloadConditions.Builder().build();
        translator
            .downloadModelIfNeeded(conditions)
            .addOnSuccessListener(unused -> translator.translate(text)
                .addOnSuccessListener(translatedText -> {
                    JSObject success = new JSObject();
                    success.put("available", true);
                    success.put("sourceLanguage", "es");
                    success.put("targetLanguage", "en");
                    success.put("sourceText", text);
                    success.put("translatedText", translatedText == null ? "" : translatedText.trim());
                    success.put("engine", "android-mlkit");
                    success.put("modelDownloaded", true);
                    call.resolve(success);
                })
                .addOnFailureListener(error -> {
                    result.put("available", false);
                    result.put("reason", error != null ? error.getMessage() : "translate_failed");
                    call.resolve(result);
                }))
            .addOnFailureListener(error -> {
                result.put("available", false);
                result.put("reason", error != null ? error.getMessage() : "download_failed");
                call.resolve(result);
            });
    }


    @PluginMethod
    public void setStartupHtml(PluginCall call) {
        String file = call.getString("file");
        if (file == null || file.isEmpty()) {
            Log.i("P4w4Plugin", ">#P4w4Plugin#> setStartupHtml: Falta el parámetro 'file'.");
            call.reject("Falta el parámetro 'file'.");
            return;
        }

        getContext()
            .getSharedPreferences("reload_html", Context.MODE_PRIVATE)
            .edit()
            .putString("startup_file", file)
            .apply();

        Log.i("P4w4Plugin", ">#P4w4Plugin#> setStartupHtml: SharedPreferences('reload_html'): " + file);

        call.resolve();
    }

    @PluginMethod
    public void reloadWebView(PluginCall call) {
        String file = getContext()
            .getSharedPreferences("reload_html", Context.MODE_PRIVATE)
            .getString("startup_file", "index.html");

        WebView webView = (WebView) getBridge().getWebView();

        // Ejecutar en el hilo principal
        new Handler(Looper.getMainLooper()).post(() -> {

            Log.i("P4w4Plugin", ">#P4w4Plugin#> reloadWebView: SharedPreferences('reload_html'): " + file);

            webView.loadUrl("file:///android_asset/public/" + file);

            Log.i("P4w4Plugin", ">#P4w4Plugin#> reloadWebView: Nuevo html cargado.");

            call.resolve();
        });
    }

    private static class WavInfo {
        final int sampleRate;
        final int dataOffset;
        final int dataLength;

        WavInfo(int sampleRate, int dataOffset, int dataLength) {
            this.sampleRate = sampleRate;
            this.dataOffset = dataOffset;
            this.dataLength = dataLength;
        }
    }

    private String normalizePath(String path) {
        if (path == null) return "";
        if (path.startsWith("file://")) {
            Uri uri = Uri.parse(path);
            String decoded = uri.getPath();
            return decoded != null ? decoded : path.replace("file://", "");
        }
        return path;
    }

    private int countAlphaChars(String text) {
        if (text == null || text.isEmpty()) return 0;
        int count = 0;
        for (int i = 0; i < text.length(); ) {
            int codePoint = text.codePointAt(i);
            if (Character.isLetter(codePoint)) {
                count += 1;
            }
            i += Character.charCount(codePoint);
        }
        return count;
    }

    private InputStream openInputStream(String path) throws IOException {
        if (path == null || path.isEmpty()) {
            throw new FileNotFoundException("Ruta vacia");
        }
        if (path.startsWith("content://")) {
            InputStream stream = getContext().getContentResolver().openInputStream(Uri.parse(path));
            if (stream == null) {
                throw new FileNotFoundException("No se pudo abrir el audio");
            }
            return stream;
        }
        String resolved = normalizePath(path);
        return new FileInputStream(resolved);
    }

    private byte[] readAllBytes(InputStream input) throws IOException {
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        byte[] buffer = new byte[8192];
        int read;
        while ((read = input.read(buffer)) != -1) {
            output.write(buffer, 0, read);
        }
        return output.toByteArray();
    }

    private int readIntLE(byte[] data, int offset) {
        return (data[offset] & 0xff) |
            ((data[offset + 1] & 0xff) << 8) |
            ((data[offset + 2] & 0xff) << 16) |
            ((data[offset + 3] & 0xff) << 24);
    }

    private WavInfo parseWav(byte[] data) {
        if (data.length < 44) return null;
        String riff = new String(data, 0, 4, StandardCharsets.US_ASCII);
        String wave = new String(data, 8, 4, StandardCharsets.US_ASCII);
        if (!"RIFF".equals(riff) || !"WAVE".equals(wave)) return null;
        int pos = 12;
        int sampleRate = 16000;
        int dataOffset = -1;
        int dataLength = -1;
        while (pos + 8 <= data.length) {
            String chunkId = new String(data, pos, 4, StandardCharsets.US_ASCII);
            int chunkSize = readIntLE(data, pos + 4);
            int nextPos = pos + 8 + chunkSize;
            if ("fmt ".equals(chunkId) && pos + 24 <= data.length) {
                sampleRate = readIntLE(data, pos + 12);
            } else if ("data".equals(chunkId)) {
                dataOffset = pos + 8;
                dataLength = Math.min(chunkSize, data.length - dataOffset);
                break;
            }
            if (chunkSize % 2 == 1) {
                nextPos += 1;
            }
            pos = nextPos;
        }
        if (dataOffset < 0 || dataLength <= 0) return null;
        return new WavInfo(sampleRate, dataOffset, dataLength);
    }

    private String extractTextFromResult(String json) {
        if (json == null || json.isEmpty()) return "";
        try {
            JSONObject obj = new JSONObject(json);
            return obj.optString("text", "");
        } catch (JSONException e) {
            return "";
        }
    }

    private void copyAssetFile(AssetManager assets, String assetPath, File destFile) throws IOException {
        if (destFile.exists()) return;
        File parent = destFile.getParentFile();
        if (parent != null && !parent.exists()) {
            parent.mkdirs();
        }
        try (InputStream input = assets.open(assetPath); OutputStream output = new FileOutputStream(destFile)) {
            byte[] buffer = new byte[8192];
            int read;
            while ((read = input.read(buffer)) != -1) {
                output.write(buffer, 0, read);
            }
        }
    }

    private void copyAssetDir(AssetManager assets, String assetPath, File destDir) throws IOException {
        String[] entries = assets.list(assetPath);
        if (entries == null) {
            throw new IOException("No se encontro el modelo en assets: " + assetPath);
        }
        if (entries.length == 0) {
            copyAssetFile(assets, assetPath, destDir);
            return;
        }
        if (!destDir.exists() && !destDir.mkdirs()) {
            throw new IOException("No se pudo crear " + destDir.getAbsolutePath());
        }
        for (String entry : entries) {
            String childAsset = assetPath + "/" + entry;
            File childDest = new File(destDir, entry);
            String[] childEntries = assets.list(childAsset);
            if (childEntries != null && childEntries.length > 0) {
                copyAssetDir(assets, childAsset, childDest);
            } else {
                copyAssetFile(assets, childAsset, childDest);
            }
        }
    }

    private boolean assetDirExists(AssetManager assets, String assetPath) {
        try {
            String[] entries = assets.list(assetPath);
            return entries != null && entries.length > 0;
        } catch (IOException e) {
            return false;
        }
    }

    private String resolveDefaultModelName() {
        AssetManager assets = getContext().getAssets();
        if (assetDirExists(assets, PREFERRED_VOSK_MODEL)) {
            return PREFERRED_VOSK_MODEL;
        }
        return DEFAULT_VOSK_MODEL;
    }

    private boolean looksLikePath(String modelPath) {
        return modelPath.contains("/") || modelPath.startsWith("file://") || modelPath.startsWith("content://");
    }

    private File ensureBundledModel(String modelName) throws IOException {
        AssetManager assets = getContext().getAssets();
        if (!assetDirExists(assets, modelName)) {
            throw new IOException("No se encontro el modelo en assets: " + modelName);
        }
        File modelDir = new File(getContext().getFilesDir(), modelName);
        if (modelDir.exists() && modelDir.isDirectory()) {
            return modelDir;
        }
        copyAssetDir(assets, modelName, modelDir);
        return modelDir;
    }

    private File ensureModelDir(String modelPath) throws IOException {
        if (modelPath != null && !modelPath.isEmpty()) {
            if (looksLikePath(modelPath)) {
                File modelDir = new File(normalizePath(modelPath));
                if (!modelDir.exists()) {
                    throw new IOException("No se encontro el modelo en " + modelDir.getAbsolutePath());
                }
                return modelDir;
            }
            return ensureBundledModel(modelPath);
        }
        return ensureBundledModel(resolveDefaultModelName());
    }

    private Model getVoskModel(String modelPath) throws IOException {
        File modelDir = ensureModelDir(modelPath);
        String resolvedPath = modelDir.getAbsolutePath();
        synchronized (VOSK_LOCK) {
            if (voskModel != null && resolvedPath.equals(voskModelPath)) {
                return voskModel;
            }
        }
        Model model = new Model(resolvedPath);
        synchronized (VOSK_LOCK) {
            voskModel = model;
            voskModelPath = resolvedPath;
        }
        return model;
    }

    private void writeWavHeader(RandomAccessFile file, int dataLength) throws IOException {
        int byteRate = NATIVE_RECORD_SAMPLE_RATE * 2;
        file.seek(0);
        file.writeBytes("RIFF");
        file.writeInt(Integer.reverseBytes(36 + dataLength));
        file.writeBytes("WAVEfmt ");
        file.writeInt(Integer.reverseBytes(16));
        file.writeShort(Short.reverseBytes((short) 1));
        file.writeShort(Short.reverseBytes((short) 1));
        file.writeInt(Integer.reverseBytes(NATIVE_RECORD_SAMPLE_RATE));
        file.writeInt(Integer.reverseBytes(byteRate));
        file.writeShort(Short.reverseBytes((short) 2));
        file.writeShort(Short.reverseBytes((short) 16));
        file.writeBytes("data");
        file.writeInt(Integer.reverseBytes(dataLength));
    }

    @PluginMethod
    public void startAudioRecording(PluginCall call) {
        if (androidx.core.content.ContextCompat.checkSelfPermission(getContext(), android.Manifest.permission.RECORD_AUDIO)
            != android.content.pm.PackageManager.PERMISSION_GRANTED) {
            call.reject("Permiso de micrófono no concedido.", "MICROPHONE_PERMISSION_REQUIRED");
            return;
        }
        synchronized (nativeRecordingLock) {
            if (nativeRecordingThread != null) {
                call.reject("Ya hay una grabación en curso.", "RECORDING_IN_PROGRESS");
                return;
            }
            int minBuffer = AudioRecord.getMinBufferSize(
                NATIVE_RECORD_SAMPLE_RATE,
                AudioFormat.CHANNEL_IN_MONO,
                AudioFormat.ENCODING_PCM_16BIT
            );
            if (minBuffer <= 0) {
                call.reject("El micrófono no admite la configuración de grabación.", "RECORDING_UNAVAILABLE");
                return;
            }
            try {
                int bufferSize = Math.max(minBuffer * 2, 4096);
                nativeAudioRecord = new AudioRecord(
                    MediaRecorder.AudioSource.VOICE_RECOGNITION,
                    NATIVE_RECORD_SAMPLE_RATE,
                    AudioFormat.CHANNEL_IN_MONO,
                    AudioFormat.ENCODING_PCM_16BIT,
                    bufferSize
                );
                if (nativeAudioRecord.getState() != AudioRecord.STATE_INITIALIZED) {
                    nativeAudioRecord.release();
                    nativeAudioRecord = null;
                    call.reject("No se pudo inicializar el micrófono.", "RECORDING_UNAVAILABLE");
                    return;
                }
                nativeRecordingFile = new File(getContext().getCacheDir(), "speak-native-" + System.currentTimeMillis() + ".wav");
                nativeRecordingStartedAt = System.currentTimeMillis();
                nativeRecordingStopRequested.set(false);
                nativeAudioRecord.startRecording();
                nativeRecordingThread = new Thread(() -> {
                    int dataLength = 0;
                    byte[] buffer = new byte[4096];
                    try (RandomAccessFile output = new RandomAccessFile(nativeRecordingFile, "rw")) {
                        output.setLength(0);
                        output.write(new byte[44]);
                        while (!nativeRecordingStopRequested.get()) {
                            int read = nativeAudioRecord.read(buffer, 0, buffer.length);
                            if (read > 0) {
                                output.write(buffer, 0, read);
                                dataLength += read;
                            } else if (read == AudioRecord.ERROR_INVALID_OPERATION || read == AudioRecord.ERROR_BAD_VALUE) {
                                break;
                            }
                        }
                        writeWavHeader(output, dataLength);
                    } catch (Exception error) {
                        Log.e("P4w4Plugin", "Error grabando audio nativo", error);
                    }
                }, "p4w4-audio-record");
                nativeRecordingThread.start();
                call.resolve(new JSObject().put("started", true).put("sampleRate", NATIVE_RECORD_SAMPLE_RATE));
            } catch (Exception error) {
                nativeAudioRecord = null;
                nativeRecordingThread = null;
                call.reject("Error iniciando grabación: " + error.getMessage(), "RECORDING_UNAVAILABLE");
            }
        }
    }

    @PluginMethod
    public void stopAudioRecording(PluginCall call) {
        Thread recordingThread;
        AudioRecord recorder;
        File outputFile;
        synchronized (nativeRecordingLock) {
            recordingThread = nativeRecordingThread;
            recorder = nativeAudioRecord;
            outputFile = nativeRecordingFile;
            if (recordingThread == null || recorder == null || outputFile == null) {
                call.reject("No hay una grabación nativa en curso.", "NO_RECORDING");
                return;
            }
            nativeRecordingStopRequested.set(true);
        }
        try {
            recorder.stop();
        } catch (Exception ignored) {
            // The recording thread will still finalize the WAV header.
        }
        try {
            recordingThread.join(3000);
        } catch (InterruptedException interrupted) {
            Thread.currentThread().interrupt();
        }
        synchronized (nativeRecordingLock) {
            try { recorder.release(); } catch (Exception ignored) { }
            nativeAudioRecord = null;
            nativeRecordingThread = null;
            nativeRecordingFile = null;
        }
        if (!outputFile.exists() || outputFile.length() <= 44) {
            call.reject("La grabación no contiene audio.", "EMPTY_RECORDING");
            return;
        }
        JSObject result = new JSObject();
        result.put("path", outputFile.getAbsolutePath());
        result.put("sampleRate", NATIVE_RECORD_SAMPLE_RATE);
        result.put("durationMs", Math.max(0, System.currentTimeMillis() - nativeRecordingStartedAt));
        result.put("bytes", outputFile.length());
        call.resolve(result);
    }

    @PluginMethod
    public void transcribeAudio(PluginCall call) {
        String path = call.getString("path");
        String modelPath = call.getString("modelPath");
        Integer sampleRateOverride = call.getInt("sampleRate");
        if (path == null || path.isEmpty()) {
            call.reject("Falta el path del audio.");
            return;
        }

        getBridge().execute(() -> {
            Recognizer recognizer = null;
            try {
                Model model = getVoskModel(modelPath);
                byte[] audioBytes;
                try (InputStream input = openInputStream(path)) {
                    audioBytes = readAllBytes(input);
                }
                WavInfo wav = parseWav(audioBytes);
                int sampleRate = sampleRateOverride != null
                    ? sampleRateOverride
                    : (wav != null ? wav.sampleRate : 16000);
                int offset = wav != null ? wav.dataOffset : 0;
                int length = wav != null ? wav.dataLength : audioBytes.length;
                recognizer = new Recognizer(model, (float) sampleRate);
                int remaining = length;
                int position = offset;
                byte[] buffer = new byte[4096];
                while (remaining > 0) {
                    int chunk = Math.min(buffer.length, remaining);
                    System.arraycopy(audioBytes, position, buffer, 0, chunk);
                    recognizer.acceptWaveForm(buffer, chunk);
                    position += chunk;
                    remaining -= chunk;
                }
                String resultJson = recognizer.getFinalResult();
                String text = extractTextFromResult(resultJson);
                JSObject ret = new JSObject();
                ret.put("text", text);
                call.resolve(ret);
            } catch (Exception e) {
                call.reject("Error de transcripcion: " + e.getMessage());
            } finally {
                if (recognizer != null) {
                    recognizer.close();
                }
            }
        });
    }







    private int pickAudibleStream(AudioManager audioManager) {
        if (audioManager == null) {
            return AudioManager.STREAM_MUSIC;
        }

        int[] preferredStreams = new int[] {
            AudioManager.STREAM_NOTIFICATION,
            AudioManager.STREAM_RING,
            AudioManager.STREAM_MUSIC,
            AudioManager.STREAM_ALARM,
            AudioManager.STREAM_SYSTEM
        };
        for (int stream : preferredStreams) {
            try {
                if (audioManager.getStreamVolume(stream) > 0) {
                    return stream;
                }
            } catch (Exception ignored) {
            }
        }
        return AudioManager.STREAM_MUSIC;
    }

    private boolean triggerShortVibration(int durationMs) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                VibratorManager vibratorManager = (VibratorManager) getContext().getSystemService(Context.VIBRATOR_MANAGER_SERVICE);
                if (vibratorManager == null) {
                    return false;
                }
                Vibrator vibrator = vibratorManager.getDefaultVibrator();
                if (vibrator == null || !vibrator.hasVibrator()) {
                    return false;
                }
                VibrationEffect effect = VibrationEffect.createOneShot(durationMs, VibrationEffect.DEFAULT_AMPLITUDE);
                vibrator.vibrate(effect);
                return true;
            }

            Vibrator vibrator = (Vibrator) getContext().getSystemService(Context.VIBRATOR_SERVICE);
            if (vibrator == null || !vibrator.hasVibrator()) {
                return false;
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                VibrationEffect effect = VibrationEffect.createOneShot(durationMs, VibrationEffect.DEFAULT_AMPLITUDE);
                vibrator.vibrate(effect);
            } else {
                vibrator.vibrate(durationMs);
            }
            return true;
        } catch (Exception ignored) {
            return false;
        }
    }

    @PluginMethod
    public void playNotificationBell(PluginCall call) {
        int durationMs = 170;
        Integer customDuration = call.getInt("durationMs");
        if (customDuration != null && customDuration > 0) {
            durationMs = Math.max(40, Math.min(customDuration, 1500));
        }
        Integer customTone = call.getInt("soundId");
        final int toneType = customTone != null ? customTone : ToneGenerator.TONE_PROP_BEEP2;
        Boolean vibrateOption = call.getBoolean("vibrate");
        final boolean shouldVibrate = vibrateOption == null || vibrateOption;

        final int toneDuration = durationMs;

        getActivity().runOnUiThread(() -> {
            ToneGenerator tone = null;
            int usedStream = AudioManager.STREAM_NOTIFICATION;
            boolean started = false;
            boolean vibrated = false;
            String mode = "none";
            try {
                Uri ringtoneUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);
                if (ringtoneUri == null) {
                    ringtoneUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE);
                }
                if (ringtoneUri != null) {
                    Ringtone ringtone = RingtoneManager.getRingtone(getContext(), ringtoneUri);
                    if (ringtone != null) {
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                            ringtone.setAudioAttributes(
                                new AudioAttributes.Builder()
                                    .setUsage(AudioAttributes.USAGE_NOTIFICATION)
                                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                                    .build()
                            );
                        }
                        ringtone.play();
                        started = true;
                        mode = "ringtone";
                    }
                }

                if (!started) {
                    AudioManager audioManager = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
                    usedStream = pickAudibleStream(audioManager);
                    tone = new ToneGenerator(usedStream, 100);
                    started = tone.startTone(toneType, toneDuration);

                    if (!started && usedStream != AudioManager.STREAM_MUSIC) {
                        tone.release();
                        tone = new ToneGenerator(AudioManager.STREAM_MUSIC, 100);
                        usedStream = AudioManager.STREAM_MUSIC;
                        started = tone.startTone(toneType, toneDuration);
                    }

                    ToneGenerator finalTone = tone;
                    new Handler(Looper.getMainLooper()).postDelayed(finalTone::release, toneDuration + 80L);
                    mode = "tone";
                }

                if (shouldVibrate) {
                    int vibrationMs = Math.max(60, Math.min(toneDuration, 220));
                    vibrated = triggerShortVibration(vibrationMs);
                }

                JSObject ret = new JSObject();
                ret.put("started", started);
                ret.put("stream", usedStream);
                ret.put("vibrated", vibrated);
                ret.put("mode", mode);
                call.resolve(ret);
            } catch (Exception e) {
                if (tone != null) {
                    tone.release();
                }
                if (shouldVibrate) {
                    triggerShortVibration(Math.max(60, Math.min(toneDuration, 220)));
                }
                call.reject("No se pudo reproducir tono: " + e.getMessage());
            }
        });
    }

    @PluginMethod
    public void restartApp(PluginCall call) {
        // Reinicia la app matando el proceso
        Process.killProcess(Process.myPid());

        Log.i("P4w4Plugin", ">#P4w4Plugin#> restartApp: Cerrando la App.");

        // No se llama a call.resolve(); porque la app se cierra
    }



    
}

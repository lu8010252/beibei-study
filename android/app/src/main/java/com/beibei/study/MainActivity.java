package com.beibei.study;

/* 贝贝学习中心 · 投影 / 电视 WebView 壳
 *
 * 设计要点（面向 Android 8.0 投影，系统 WebView 常为 Chrome 62 且无法升级）：
 *  - 纯 Android Framework API，零第三方依赖，APK 小、启动快、构建稳。
 *  - 全屏沉浸 + 横屏 + 屏幕常亮，适配电视 / 投影。
 *  - 遥控器方向键 / 确定 / 返回 / 菜单由本层统一接管并转发给网页，
 *    不依赖旧 WebView 对 DPAD 的键盘事件派发（旧内核常给出 Unidentified）。
 *  - 原生中文 TTS 通过 JavascriptInterface 提供给网页，解决投影 WebView
 *    没有中文语音包、speechSynthesis 不出声的问题。
 *  - 内置地址配置页与错误诊断页，遥控器即可完成首次配置与故障排查。
 *
 * 本站代码为原创实现，未复制任何第三方项目源码。
 */

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.SharedPreferences;
import android.content.pm.ActivityInfo;
import android.os.Build;
import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.util.Log;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.util.Locale;

public class MainActivity extends Activity {

    private static final String TAG = "BeibeiTV";
    private static final String PREFS = "beibei_tv";
    private static final String KEY_URL = "serverUrl";
    private static final String ASSET_SETUP = "file:///android_asset/setup.html";
    private static final String ASSET_ERROR = "file:///android_asset/error.html";

    private WebView web;
    private SharedPreferences prefs;
    private TextToSpeech tts;
    private volatile boolean ttsReady = false;
    private volatile boolean chineseOk = false;
    private boolean inSetup = false;
    private boolean inError = false;
    private long lastBackAt = 0;
    private String lastFailUrl = "";
    private String lastFailMsg = "";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        prefs = getSharedPreferences(PREFS, MODE_PRIVATE);
        setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        hideSystemUi();

        web = new WebView(this);
        setContentView(web);
        configureWebView();
        initTts();

        String url = getServerUrl();
        if (url.isEmpty()) openSetup();
        else loadSite(url);
    }

    /* ---------------- 全屏 ---------------- */

    private void hideSystemUi() {
        View v = getWindow().getDecorView();
        v.setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                        | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemUi();
    }

    /* ---------------- WebView ---------------- */

    @SuppressLint("SetJavaScriptEnabled")
    private void configureWebView() {
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(true);
        s.setAllowContentAccess(true);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        s.setUserAgentString(s.getUserAgentString() + " BeibeiTV/1.0 (projector)");
        web.setBackgroundColor(0xFFF5F2E9);
        web.addJavascriptInterface(new Bridge(), "BeibeiNative");

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest req) {
                return false;
            }

            @Override
            public void onReceivedError(WebView v, WebResourceRequest req, WebResourceError err) {
                if (req == null || req.isForMainFrame()) {
                    String desc = err != null ? String.valueOf(err.getDescription()) : "网络错误";
                    String url = req != null ? String.valueOf(req.getUrl()) : getServerUrl();
                    Log.w(TAG, "onReceivedError " + url + " :: " + desc);
                    showError(url, desc);
                }
            }

            @Override
            public void onPageFinished(WebView v, String url) {
                hideSystemUi();
                if (url.startsWith("file:///android_asset/setup.html")) {
                    inject("window.__bbSetupInit && window.__bbSetupInit(" + jsq(getServerUrl())
                            + "," + jsq(v.getSettings().getUserAgentString()) + ")", null);
                } else if (url.startsWith("file:///android_asset/error.html")) {
                    inject("window.__bbErrorInit && window.__bbErrorInit(" + jsq(lastFailUrl)
                            + "," + jsq(lastFailMsg) + ","
                            + jsq(v.getSettings().getUserAgentString()) + ")", null);
                }
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onConsoleMessage(ConsoleMessage cm) {
                Log.d(TAG, "console[" + cm.lineNumber() + "]: " + cm.message());
                return true;
            }
        });

        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG);
    }

    private void inject(String script, ValueCallback<String> cb) {
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                try { web.evaluateJavascript(script, cb); }
                catch (Exception e) { Log.w(TAG, "inject failed: " + e.getMessage()); }
            }
        });
    }

    private static String jsq(String s) {
        if (s == null) return "\"\"";
        return "\"" + s.replace("\\", "\\\\").replace("\"", "\\\"")
                .replace("\n", "\\n").replace("\r", "") + "\"";
    }

    /* ---------------- 页面切换 ---------------- */

    private String getServerUrl() {
        String saved = prefs.getString(KEY_URL, "");
        if (saved != null && !saved.trim().isEmpty()) return saved.trim();
        String def = BuildConfig.DEFAULT_SERVER_URL;
        return def == null ? "" : def.trim();
    }

    static String sanitize(String raw) {
        if (raw == null) return "";
        String u = raw.trim();
        if (u.isEmpty()) return "";
        if (!u.startsWith("http://") && !u.startsWith("https://")) u = "http://" + u;
        return u;
    }

    private void loadSite(String raw) {
        final String u = sanitize(raw);
        if (u.isEmpty()) { openSetup(); return; }
        inSetup = false;
        inError = false;
        lastFailMsg = "";
        runOnUiThread(new Runnable() {
            @Override
            public void run() { web.loadUrl(u); }
        });
    }

    private void openSetup() {
        inSetup = true;
        inError = false;
        runOnUiThread(new Runnable() {
            @Override
            public void run() { web.loadUrl(ASSET_SETUP); }
        });
    }

    private void showError(String url, String msg) {
        if (inError) return;
        inError = true;
        inSetup = false;
        lastFailUrl = url == null ? getServerUrl() : url;
        lastFailMsg = msg == null ? "页面加载失败" : msg;
        runOnUiThread(new Runnable() {
            @Override
            public void run() { web.loadUrl(ASSET_ERROR); }
        });
    }

    /* ---------------- 原生中文 TTS ---------------- */

    private void initTts() {
        tts = new TextToSpeech(this, new TextToSpeech.OnInitListener() {
            @Override
            public void onInit(int status) {
                if (status != TextToSpeech.SUCCESS) {
                    Log.w(TAG, "TTS 初始化失败，网页将回退到浏览器语音");
                    return;
                }
                int r = tts.setLanguage(Locale.SIMPLIFIED_CHINESE);
                chineseOk = (r != TextToSpeech.LANG_MISSING_DATA
                        && r != TextToSpeech.LANG_NOT_SUPPORTED);
                ttsReady = true;
                Log.i(TAG, "TTS 就绪，中文语音=" + chineseOk);
                if (!chineseOk) {
                    Log.w(TAG, "系统缺少中文语音数据，请在 设置→语言与输入法→文字转语音 安装中文语音包");
                }
                tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                    @Override public void onStart(String id) { }
                    @Override public void onDone(String id) { notifyTtsDone(); }
                    @Override public void onError(String id) { notifyTtsDone(); }
                });
            }
        });
    }

    private void notifyTtsDone() {
        inject("window.BB && BB.speech && BB.speech.ttsDone && BB.speech.ttsDone()", null);
    }

    private void speak(final String text, final double rate) {
        if (text == null || text.isEmpty() || !ttsReady || !chineseOk || tts == null) return;
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                try {
                    float r = (float) (rate > 0 ? rate : 0.85);
                    tts.setSpeechRate(r);
                    Bundle p = new Bundle();
                    p.putString(TextToSpeech.Engine.KEY_PARAM_UTTERANCE_ID, "beibei");
                    tts.speak(text, TextToSpeech.QUEUE_FLUSH, p, "beibei");
                } catch (Exception e) {
                    Log.w(TAG, "speak failed: " + e.getMessage());
                    notifyTtsDone();
                }
            }
        });
    }

    /* ---------------- 遥控器按键 ---------------- */

    private static String mapKey(int c) {
        switch (c) {
            case KeyEvent.KEYCODE_DPAD_UP: return "ArrowUp";
            case KeyEvent.KEYCODE_DPAD_DOWN: return "ArrowDown";
            case KeyEvent.KEYCODE_DPAD_LEFT: return "ArrowLeft";
            case KeyEvent.KEYCODE_DPAD_RIGHT: return "ArrowRight";
            case KeyEvent.KEYCODE_DPAD_CENTER:
            case KeyEvent.KEYCODE_ENTER:
            case KeyEvent.KEYCODE_NUMPAD_ENTER: return "Enter";
            default: return null;
        }
    }

    private static boolean handledKey(int c) {
        if (mapKey(c) != null) return true;
        return c == KeyEvent.KEYCODE_BACK || c == KeyEvent.KEYCODE_MENU
                || c == KeyEvent.KEYCODE_SETTINGS;
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        int code = event.getKeyCode();
        int action = event.getAction();

        if (action == KeyEvent.ACTION_DOWN) {
            if (code == KeyEvent.KEYCODE_BACK) {
                if (event.getRepeatCount() > 0) { openSetup(); return true; }
                handleBack();
                return true;
            }
            if (code == KeyEvent.KEYCODE_MENU || code == KeyEvent.KEYCODE_SETTINGS) {
                openSetup();
                return true;
            }
            String key = mapKey(code);
            if (key != null) {
                inject("window.__bbKey && window.__bbKey(" + jsq(key) + ")", null);
                return true;
            }
            /* 数字键 / 删除键 / 字母键透传给 WebView，供输入框使用 */
        } else if (action == KeyEvent.ACTION_MULTIPLE || action == KeyEvent.ACTION_UP) {
            if (handledKey(code)) return true;
        }
        return super.dispatchKeyEvent(event);
    }

    private void handleBack() {
        inject("(function(){try{return !!(window.__bbBack && window.__bbBack())}catch(e){return false}})()",
                new ValueCallback<String>() {
                    @Override
                    public void onReceiveValue(String value) {
                        boolean used = "true".equals(value);
                        if (used) return;
                        long now = System.currentTimeMillis();
                        if (now - lastBackAt < 2500) {
                            finish();
                        } else {
                            lastBackAt = now;
                            Toast.makeText(MainActivity.this, "再按一次返回键退出", Toast.LENGTH_SHORT).show();
                        }
                    }
                });
    }

    /* ---------------- JS 桥 ---------------- */

    private class Bridge {
        @JavascriptInterface
        public boolean ttsAvailable() { return ttsReady && chineseOk; }

        @JavascriptInterface
        public void speak(String text, double rate) { MainActivity.this.speak(text, rate); }

        @JavascriptInterface
        public void stopTts() {
            runOnUiThread(new Runnable() {
                @Override public void run() { if (tts != null) tts.stop(); }
            });
        }

        @JavascriptInterface
        public void onPageReady() { Log.i(TAG, "页面已就绪"); }

        @JavascriptInterface
        public void log(String msg) { Log.d(TAG, "[web] " + msg); }

        @JavascriptInterface
        public void openSettings() { openSetup(); }

        @JavascriptInterface
        public void closeSetup() { loadSite(getServerUrl()); }

        @JavascriptInterface
        public String getServerUrl() { return MainActivity.this.getServerUrl(); }

        @JavascriptInterface
        public void saveServerUrl(String url) {
            final String u = sanitize(url);
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    prefs.edit().putString(KEY_URL, u).apply();
                    Toast.makeText(MainActivity.this, "已保存访问地址", Toast.LENGTH_SHORT).show();
                    loadSite(u);
                }
            });
        }

        @JavascriptInterface
        public void retry() { loadSite(getServerUrl()); }

        @JavascriptInterface
        public String getWebViewInfo() {
            return web.getSettings().getUserAgentString();
        }
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (tts != null) { try { tts.stop(); } catch (Exception ignored) { } }
    }

    @Override
    protected void onDestroy() {
        if (tts != null) { try { tts.shutdown(); } catch (Exception ignored) { } }
        if (web != null) web.destroy();
        super.onDestroy();
    }
}

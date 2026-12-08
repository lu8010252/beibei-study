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
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.ActivityInfo;
import android.os.Build;
import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.util.Log;
import android.graphics.Rect;
import android.view.KeyEvent;
import android.view.View;
import android.view.ViewTreeObserver;
import android.view.WindowManager;
import android.view.inputmethod.InputMethodManager;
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
    private InputMethodManager imm;
    /* fieldFocused：网页里有输入框处于聚焦状态（JS 通过 BeibeiNative.setTyping 上报）。
       pageTyping：正在用输入法打字（在输入框上按「确定」呼出键盘后置位）。
       两者为真时遥控器按键都不再被本层吃掉，交给 WebView / 系统输入法。 */
    private volatile boolean fieldFocused = false;
    private volatile boolean pageTyping = false;
    private long typingStartedAt = 0;
    private boolean swPurged = false;
    private long imeWarnAt = 0;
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
        imm = (InputMethodManager) getSystemService(Context.INPUT_METHOD_SERVICE);
        initTts();

        /* 主动监听布局变化：键盘收起时自动重置输入状态（详见 checkKeyboardState 注释）。 */
        getWindow().getDecorView().getViewTreeObserver().addOnGlobalLayoutListener(
                new ViewTreeObserver.OnGlobalLayoutListener() {
                    @Override public void onGlobalLayout() { checkKeyboardState(); }
                });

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
        /* 输入法弹出时本窗口会失去/重获焦点，此时再刷一遍 immersive 标志
           在部分电视 ROM 上会把刚弹出的输入法顶回去，正在输入就跳过。 */
        if (hasFocus && !pageTyping) hideSystemUi();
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
        s.setCacheMode(WebSettings.LOAD_NO_CACHE);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        s.setUserAgentString(s.getUserAgentString() + " BeibeiTV/1.0 (projector)");
        web.setBackgroundColor(0xFFF5F2E9);
        /* 电视端默认不是 touch mode，WebView 不拿焦点时 showSoftInput 会直接失败，
           输入法就永远弹不出来。这里显式设为可聚焦（含 touch mode）。 */
        web.setFocusable(true);
        web.setFocusableInTouchMode(true);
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
                /* 投影 WebView 的 ServiceWorker/缓存极顽固（pm clear 都清不掉），
                   导致服务器更新镜像后仍显示旧界面。原生层不受 SW 影响，这里在页面加载后
                   注销所有 SW 并清空 CacheStorage，再刷新一次走网络拉新版（每次启动只刷一次）。 */
                if (!swPurged && url.startsWith("http")) {
                    swPurged = true;
                    inject("(function(){try{if(!navigator.serviceWorker)return;navigator.serviceWorker.getRegistrations().then(function(rs){if(!rs||!rs.length)return;rs.forEach(function(r){try{r.unregister()}catch(e){}});try{if(window.caches){caches.keys().then(function(ks){ks.forEach(function(k){caches.delete(k)})})}}catch(e){}setTimeout(function(){try{location.reload()}catch(e){}},400);});}catch(e){}})()", null);
                }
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
        pageTyping = false;
        fieldFocused = false;
        lastFailMsg = "";
        runOnUiThread(new Runnable() {
            @Override
            public void run() { web.loadUrl(u); }
        });
    }

    private void openSetup() {
        inSetup = true;
        inError = false;
        pageTyping = false;
        fieldFocused = false;
        runOnUiThread(new Runnable() {
            @Override
            public void run() { web.loadUrl(ASSET_SETUP); }
        });
    }

    private void showError(String url, String msg) {
        if (inError) return;
        inError = true;
        inSetup = false;
        pageTyping = false;
        fieldFocused = false;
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

    private static boolean isOkKey(int c) {
        return c == KeyEvent.KEYCODE_DPAD_CENTER || c == KeyEvent.KEYCODE_ENTER
                || c == KeyEvent.KEYCODE_NUMPAD_ENTER;
    }

    /* 进出输入状态：进入时把「由输入法接管」告知网页，退出时收起键盘并让输入框失焦 */
    private void setTypingMode(boolean on) {
        pageTyping = on;
        if (on) {
            typingStartedAt = System.currentTimeMillis();
            inject("window.__bbTyping && window.__bbTyping(true)", null);
        } else {
            hideIme();
            fieldFocused = false;
            inject("window.__bbTyping && window.__bbTyping(false);"
                    + "window.__bbBlurInput && window.__bbBlurInput()", null);
        }
    }

    /* 检测系统软键盘是否可见：decorView 可见区域底部与根视图高度的差值。
       电视端输入法弹出时，BACK 键常被输入法窗口优先消费，本层 dispatchKeyEvent
       收不到该按键，导致 pageTyping / inputMode 残留为真、方向键永久失效。
       因此必须主动检测键盘收起，自动重置输入状态。 */
    private boolean isKeyboardVisible() {
        try {
            View decor = getWindow().getDecorView();
            Rect r = new Rect();
            decor.getWindowVisibleDisplayFrame(r);
            int screenH = decor.getRootView().getHeight();
            if (screenH <= 0) return false;
            int keypadH = screenH - r.bottom;
            return keypadH > screenH * 0.15;
        } catch (Exception e) {
            return false;
        }
    }

    /* 键盘已收起但 pageTyping 仍为真时（呼出后刚过宽限期），自动重置状态。 */
    private void checkKeyboardState() {
        if (pageTyping && System.currentTimeMillis() - typingStartedAt > 1200
                && !isKeyboardVisible()) {
            setTypingMode(false);
        }
    }

    /* 主动呼出系统输入法。
       电视 / 投影插着遥控器时，系统会把设备判定为「有物理键盘」，
       WebView 拿到焦点也不会自动弹软键盘；SHOW_FORCED 可以绕过这一判断。 */
    private boolean showIme() {
        if (web == null) return false;
        try {
            if (imm == null) imm = (InputMethodManager) getSystemService(Context.INPUT_METHOD_SERVICE);
            if (imm == null) return false;
            if (!web.hasFocus()) web.requestFocus();
            boolean ok = imm.showSoftInput(web, InputMethodManager.SHOW_FORCED);
            if (!ok) ok = imm.showSoftInput(web, InputMethodManager.SHOW_IMPLICIT);
            Log.i(TAG, "showIme=" + ok);
            return ok;
        } catch (Exception e) {
            Log.w(TAG, "showIme failed: " + e.getMessage());
            return false;
        }
    }

    private void hideIme() {
        try {
            if (imm == null) imm = (InputMethodManager) getSystemService(Context.INPUT_METHOD_SERVICE);
            if (imm != null && web != null) imm.hideSoftInputFromWindow(web.getWindowToken(), 0);
        } catch (Exception ignored) { }
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        /* 即时校正：键盘已收起但状态残留时先重置，避免方向键被 inputMode 拦截。 */
        checkKeyboardState();
        int code = event.getKeyCode();
        int action = event.getAction();

        /* 已经开始用输入法打字：本层不再拦截任何按键（返回键除外），
           方向键交给输入法选候选字、确定键交给输入法上屏。 */
        if (pageTyping) {
            if (action == KeyEvent.ACTION_DOWN && code == KeyEvent.KEYCODE_BACK) {
                setTypingMode(false);
                return true;
            }
            return super.dispatchKeyEvent(event);
        }

        /* 输入框聚焦、还没呼出键盘时，按确定＝呼出系统输入法。
           以前这里把所有按键都吃掉再注入 __bbKey，WebView 收不到原生按键，
           系统输入法永远不会弹出（电视端输不了地址的主因）。 */
        if (fieldFocused && action == KeyEvent.ACTION_DOWN && isOkKey(code)) {
            if (showIme()) { setTypingMode(true); return true; }
            long now = System.currentTimeMillis();
            if (now - imeWarnAt > 4000) {
                imeWarnAt = now;
                Toast.makeText(this,
                        "这台电视没有可用的输入法：请到「设置 → 语言与输入法」安装一个，或直接用遥控器数字键输入",
                        Toast.LENGTH_LONG).show();
            }
            return super.dispatchKeyEvent(event);
        }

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

        /* 网页把「输入框是否聚焦」报上来。聚焦后遥控器按键不再被本层拦截，
           方向键在框内移动光标、数字键直接输入、确定键呼出输入法。 */
        @JavascriptInterface
        public void setTyping(boolean on) {
            fieldFocused = on;
            if (!on) pageTyping = false;
        }

        @JavascriptInterface
        public void showKeyboard() {
            fieldFocused = true;
            pageTyping = true;
            runOnUiThread(new Runnable() {
                @Override public void run() { showIme(); }
            });
        }

        @JavascriptInterface
        public void hideKeyboard() {
            runOnUiThread(new Runnable() {
                @Override public void run() { hideIme(); }
            });
        }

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

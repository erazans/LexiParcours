package com.lexiparcours.app;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Message;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.webkit.CookieManager;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.lang.reflect.Field;
import java.lang.reflect.Method;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

public class MainActivity extends Activity {

    private static final int FILE_CHOOSER_REQUEST_CODE = 1001;
    private static final int AUDIO_PERMISSION_REQUEST_CODE = 1002;

    // Authorized HTTPS Firebase Hosting domain for LexiParcours.
    // Intercepted locally from assets/www/ so Google Sign-In popups succeed
    // without auth/unauthorized-domain.
    private static final String APP_HOST = "supple-cascade-4pz3c.web.app";
    private static final String APP_URL = "https://" + APP_HOST + "/";

    private FrameLayout rootLayout;
    private WebView webView;
    private WebView popupWebView;
    private ValueCallback<Uri[]> filePathCallback;
    private PermissionRequest pendingPermissionRequest;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        configureSystemBarsAndCutout();

        rootLayout = new FrameLayout(this);
        // Pure black frame guarantees a clean black top notification/camera bar
        // and clean black cutout margins in both portrait and landscape.
        rootLayout.setBackgroundColor(Color.BLACK);
        rootLayout.setFitsSystemWindows(false);
        rootLayout.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
            @Override
            public WindowInsets onApplyWindowInsets(View v, WindowInsets insets) {
                int left = insets.getSystemWindowInsetLeft();
                int top = insets.getSystemWindowInsetTop();
                int right = insets.getSystemWindowInsetRight();
                int bottom = insets.getSystemWindowInsetBottom();

                // On Android 9+ (API 28+), also account for display cutout / camera punch-hole
                if (Build.VERSION.SDK_INT >= 28) {
                    try {
                        Method getCutout = WindowInsets.class.getMethod("getDisplayCutout");
                        Object cutout = getCutout.invoke(insets);
                        if (cutout != null) {
                            Class<?> cutoutClass = cutout.getClass();
                            int cLeft = (Integer) cutoutClass.getMethod("getSafeInsetLeft").invoke(cutout);
                            int cTop = (Integer) cutoutClass.getMethod("getSafeInsetTop").invoke(cutout);
                            int cRight = (Integer) cutoutClass.getMethod("getSafeInsetRight").invoke(cutout);
                            int cBottom = (Integer) cutoutClass.getMethod("getSafeInsetBottom").invoke(cutout);
                            left = Math.max(left, cLeft);
                            top = Math.max(top, cTop);
                            right = Math.max(right, cRight);
                            bottom = Math.max(bottom, cBottom);
                        }
                    } catch (Exception ignored) {
                    }
                }

                v.setPadding(left, top, right, bottom);
                return insets.consumeSystemWindowInsets();
            }
        });
        setContentView(rootLayout);
        rootLayout.requestApplyInsets();

        webView = new WebView(this);
        webView.setBackgroundColor(Color.parseColor("#020617"));
        rootLayout.addView(webView, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT));

        configureWebView(webView);
        webView.setWebViewClient(new MainWebViewClient());
        webView.setWebChromeClient(new MainWebChromeClient());

        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState);
        } else {
            webView.loadUrl(APP_URL);
        }
    }

    private void configureSystemBarsAndCutout() {
        Window window = getWindow();
        if (window == null) return;

        window.clearFlags(WindowManager.LayoutParams.FLAG_TRANSLUCENT_STATUS
                | WindowManager.LayoutParams.FLAG_TRANSLUCENT_NAVIGATION
                | WindowManager.LayoutParams.FLAG_FULLSCREEN);
        window.addFlags(WindowManager.LayoutParams.FLAG_DRAWS_SYSTEM_BAR_BACKGROUNDS);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            window.setStatusBarColor(Color.BLACK);
            window.setNavigationBarColor(Color.BLACK);
        }

        // Keep notification icons crisp white against the solid black status bar
        View decor = window.getDecorView();
        if (decor != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            int flags = decor.getSystemUiVisibility();
            flags &= ~View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
            decor.setSystemUiVisibility(flags);
        }

        // Android 9+ (API 28+): never extend app content behind notch / punch-hole camera
        if (Build.VERSION.SDK_INT >= 28) {
            try {
                WindowManager.LayoutParams lp = window.getAttributes();
                Field cutoutField = WindowManager.LayoutParams.class.getField("layoutInDisplayCutoutMode");
                // LAYOUT_IN_DISPLAY_CUTOUT_MODE_NEVER = 2
                cutoutField.setInt(lp, 2);
                window.setAttributes(lp);
            } catch (Exception ignored) {
            }
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    private void configureWebView(WebView view) {
        WebSettings settings = view.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(true);
        settings.setAllowContentAccess(true);
        settings.setJavaScriptCanOpenWindowsAutomatically(true);
        settings.setSupportMultipleWindows(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setLoadWithOverviewMode(true);
        settings.setUseWideViewPort(true);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);

        // Remove WebView markers ("; wv" and "Version/X.Y") so Google OAuth
        // never rejects sign-in with 403 disallowed_useragent.
        String defaultUa = settings.getUserAgentString();
        if (defaultUa != null) {
            String cleanUa = defaultUa
                    .replace("; wv", "")
                    .replaceAll("Version/\\d+\\.\\d+\\s*", "");
            settings.setUserAgentString(cleanUa);
        }

        CookieManager cookieManager = CookieManager.getInstance();
        cookieManager.setAcceptCookie(true);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            cookieManager.setAcceptThirdPartyCookies(view, true);
        }
    }

    private static boolean isAllowedInternalHost(String host) {
        if (host == null) return false;
        return APP_HOST.equals(host)
                || "localhost".equals(host)
                || "127.0.0.1".equals(host)
                || host.endsWith("firebaseapp.com")
                || host.endsWith("web.app")
                || host.endsWith("google.com")
                || host.endsWith("googleapis.com")
                || host.endsWith("googleusercontent.com")
                || host.endsWith("gstatic.com");
    }

    private static String guessMime(String path) {
        String lower = path.toLowerCase(Locale.US);
        if (lower.endsWith(".html")) return "text/html";
        if (lower.endsWith(".js") || lower.endsWith(".mjs")) return "application/javascript";
        if (lower.endsWith(".css")) return "text/css";
        if (lower.endsWith(".json")) return "application/json";
        if (lower.endsWith(".webmanifest")) return "application/manifest+json";
        if (lower.endsWith(".svg")) return "image/svg+xml";
        if (lower.endsWith(".png")) return "image/png";
        if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
        if (lower.endsWith(".ico")) return "image/x-icon";
        if (lower.endsWith(".woff")) return "font/woff";
        if (lower.endsWith(".woff2")) return "font/woff2";
        if (lower.endsWith(".txt")) return "text/plain";
        return "application/octet-stream";
    }

    private WebResourceResponse handleLocalAsset(Uri uri) {
        String path = uri.getPath();
        if (path == null || path.isEmpty() || "/".equals(path)) {
            path = "/index.html";
        }
        // Let Firebase Auth reserved paths go to real network if ever hit
        if (path.startsWith("/__/")) {
            return null;
        }
        if ("/api/tts".equals(path)) {
            return handleTtsProxy(uri);
        }

        String relPath = path.startsWith("/") ? path.substring(1) : path;
        InputStream stream = null;
        try {
            stream = getAssets().open("www/" + relPath);
        } catch (IOException e) {
            if (!relPath.contains(".")) {
                relPath = "index.html";
                try {
                    stream = getAssets().open("www/index.html");
                } catch (IOException ignored) {
                    stream = null;
                }
            }
        }

        if (stream == null) {
            return new WebResourceResponse(
                    "text/plain",
                    "UTF-8",
                    404,
                    "Not Found",
                    new HashMap<String, String>(),
                    new ByteArrayInputStream(new byte[0]));
        }

        String mime = guessMime(relPath);
        String encoding = (mime.startsWith("text/")
                || mime.contains("javascript")
                || mime.contains("json")
                || mime.contains("svg")) ? "UTF-8" : null;
        Map<String, String> headers = new HashMap<String, String>();
        headers.put("Cache-Control",
                "index.html".equals(relPath) ? "no-cache" : "public, max-age=31536000");
        return new WebResourceResponse(mime, encoding, 200, "OK", headers, stream);
    }

    private WebResourceResponse handleTtsProxy(Uri uri) {
        String text = uri.getQueryParameter("text");
        if (text == null || text.trim().isEmpty()) {
            return new WebResourceResponse(
                    "text/plain", "UTF-8", 400, "Bad Request",
                    new HashMap<String, String>(),
                    new ByteArrayInputStream(new byte[0]));
        }
        String rawLang = uri.getQueryParameter("lang");
        String lang = "ja";
        if (rawLang != null) {
            String l = rawLang.toLowerCase(Locale.US);
            if (l.startsWith("fr")) lang = "fr";
            else if (l.startsWith("en")) lang = "en";
            else if (l.startsWith("es")) lang = "es";
            else if (l.startsWith("de")) lang = "de";
        }

        HttpURLConnection conn = null;
        try {
            String target = "https://translate.google.com/translate_tts?ie=UTF-8&tl="
                    + lang + "&client=tw-ob&q=" + URLEncoder.encode(text.trim(), "UTF-8");
            conn = (HttpURLConnection) new URL(target).openConnection();
            conn.setConnectTimeout(4500);
            conn.setReadTimeout(5000);
            conn.setRequestProperty("User-Agent",
                    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
                            + "(KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36");
            conn.setRequestProperty("Referer", "https://translate.google.com/");
            if (conn.getResponseCode() == 200) {
                InputStream in = conn.getInputStream();
                ByteArrayOutputStream baos = new ByteArrayOutputStream();
                byte[] buf = new byte[8192];
                int n;
                while ((n = in.read(buf)) > 0) {
                    baos.write(buf, 0, n);
                }
                in.close();
                byte[] audio = baos.toByteArray();
                if (audio.length > 200) {
                    Map<String, String> headers = new HashMap<String, String>();
                    headers.put("Cache-Control", "public, max-age=86400");
                    return new WebResourceResponse(
                            "audio/mpeg", null, 200, "OK", headers,
                            new ByteArrayInputStream(audio));
                }
            }
        } catch (Exception ignored) {
        } finally {
            if (conn != null) conn.disconnect();
        }

        return new WebResourceResponse(
                "text/plain", "UTF-8", 503, "Service Unavailable",
                new HashMap<String, String>(),
                new ByteArrayInputStream(new byte[0]));
    }

    private class MainWebViewClient extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            if (request != null && request.getUrl() != null) {
                Uri uri = request.getUrl();
                if (APP_HOST.equals(uri.getHost())) {
                    WebResourceResponse res = handleLocalAsset(uri);
                    if (res != null) return res;
                }
            }
            return super.shouldInterceptRequest(view, request);
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, String url) {
            if (url == null) return false;
            Uri uri = Uri.parse(url);
            if (isAllowedInternalHost(uri.getHost())) {
                return false;
            }
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, uri));
            } catch (Exception ignored) {
            }
            return true;
        }
    }

    private class MainWebChromeClient extends WebChromeClient {
        @Override
        public boolean onCreateWindow(WebView view, boolean isDialog, boolean isUserGesture, Message resultMsg) {
            closePopupWebView();

            popupWebView = new WebView(MainActivity.this);
            popupWebView.setBackgroundColor(Color.parseColor("#020617"));
            configureWebView(popupWebView);
            popupWebView.setWebViewClient(new WebViewClient() {
                @Override
                public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest request) {
                    if (request != null && request.getUrl() != null
                            && APP_HOST.equals(request.getUrl().getHost())) {
                        WebResourceResponse res = handleLocalAsset(request.getUrl());
                        if (res != null) return res;
                    }
                    return super.shouldInterceptRequest(v, request);
                }

                @Override
                public boolean shouldOverrideUrlLoading(WebView v, String url) {
                    if (url == null) return false;
                    Uri uri = Uri.parse(url);
                    if (isAllowedInternalHost(uri.getHost())) {
                        return false;
                    }
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, uri));
                    } catch (Exception ignored) {
                    }
                    return true;
                }
            });
            popupWebView.setWebChromeClient(new WebChromeClient() {
                @Override
                public void onCloseWindow(WebView window) {
                    closePopupWebView();
                }
            });

            rootLayout.addView(popupWebView, new FrameLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.MATCH_PARENT));

            WebView.WebViewTransport transport = (WebView.WebViewTransport) resultMsg.obj;
            transport.setWebView(popupWebView);
            resultMsg.sendToTarget();
            return true;
        }

        @Override
        public void onCloseWindow(WebView window) {
            closePopupWebView();
        }

        @Override
        public void onPermissionRequest(final PermissionRequest request) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                boolean wantsAudio = false;
                for (String res : request.getResources()) {
                    if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(res)) {
                        wantsAudio = true;
                        break;
                    }
                }
                if (wantsAudio && checkSelfPermission(Manifest.permission.RECORD_AUDIO)
                        != PackageManager.PERMISSION_GRANTED) {
                    pendingPermissionRequest = request;
                    requestPermissions(
                            new String[]{Manifest.permission.RECORD_AUDIO},
                            AUDIO_PERMISSION_REQUEST_CODE);
                    return;
                }
            }
            request.grant(request.getResources());
        }

        @Override
        public boolean onShowFileChooser(
                WebView webView,
                ValueCallback<Uri[]> callback,
                FileChooserParams fileChooserParams) {
            if (filePathCallback != null) {
                filePathCallback.onReceiveValue(null);
            }
            filePathCallback = callback;
            Intent intent = fileChooserParams.createIntent();
            try {
                startActivityForResult(intent, FILE_CHOOSER_REQUEST_CODE);
            } catch (Exception e) {
                filePathCallback = null;
                return false;
            }
            return true;
        }
    }

    private void closePopupWebView() {
        if (popupWebView != null) {
            rootLayout.removeView(popupWebView);
            popupWebView.destroy();
            popupWebView = null;
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode == FILE_CHOOSER_REQUEST_CODE && filePathCallback != null) {
            Uri[] results = WebChromeClient.FileChooserParams.parseResult(resultCode, data);
            filePathCallback.onReceiveValue(results);
            filePathCallback = null;
            return;
        }
        super.onActivityResult(requestCode, resultCode, data);
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        if (requestCode == AUDIO_PERMISSION_REQUEST_CODE && pendingPermissionRequest != null) {
            if (grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED) {
                pendingPermissionRequest.grant(pendingPermissionRequest.getResources());
            } else {
                pendingPermissionRequest.deny();
            }
            pendingPermissionRequest = null;
            return;
        }
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        if (webView != null) {
            webView.saveState(outState);
        }
    }

    @Override
    public void onBackPressed() {
        if (popupWebView != null) {
            if (popupWebView.canGoBack()) {
                popupWebView.goBack();
            } else {
                closePopupWebView();
            }
            return;
        }
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
            return;
        }
        super.onBackPressed();
    }

    @Override
    protected void onDestroy() {
        closePopupWebView();
        if (webView != null) {
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}

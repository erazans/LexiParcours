import fs from 'fs';
import path from 'path';

const androidRoot = path.resolve('android');
if (!fs.existsSync(androidRoot)) {
  console.error('android/ directory not found. Run `npx cap add android` first.');
  process.exit(1);
}

// 1. Patch res/values/styles.xml and res/values-v28/styles.xml for pure-black status bar & cutout protection
const valuesDir = path.join(androidRoot, 'app/src/main/res/values');
const valuesV28Dir = path.join(androidRoot, 'app/src/main/res/values-v28');
fs.mkdirSync(valuesDir, {recursive: true});
fs.mkdirSync(valuesV28Dir, {recursive: true});

const stylesXmlPath = path.join(valuesDir, 'styles.xml');
if (fs.existsSync(stylesXmlPath)) {
  let styles = fs.readFileSync(stylesXmlPath, 'utf8');
  if (!styles.includes('android:statusBarColor')) {
    styles = styles.replace(
      /<style name="AppTheme\.NoActionBar"[^>]*>/,
      `$&\n        <item name="android:statusBarColor">#000000</item>\n        <item name="android:navigationBarColor">#000000</item>\n        <item name="android:windowBackground">#000000</item>\n        <item name="android:windowDrawsSystemBarBackgrounds">true</item>\n        <item name="android:windowTranslucentStatus">false</item>\n        <item name="android:windowTranslucentNavigation">false</item>\n        <item name="android:windowLightStatusBar">false</item>`,
    );
    fs.writeFileSync(stylesXmlPath, styles, 'utf8');
    console.log('Patched android/app/src/main/res/values/styles.xml');
  }
}

const stylesV28Xml = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="AppTheme.NoActionBar" parent="Theme.AppCompat.DayNight.NoActionBar">
        <item name="windowActionBar">false</item>
        <item name="windowNoTitle">true</item>
        <item name="android:statusBarColor">#000000</item>
        <item name="android:navigationBarColor">#000000</item>
        <item name="android:windowBackground">#000000</item>
        <item name="android:windowDrawsSystemBarBackgrounds">true</item>
        <item name="android:windowTranslucentStatus">false</item>
        <item name="android:windowTranslucentNavigation">false</item>
        <item name="android:windowLightStatusBar">false</item>
        <item name="android:windowLayoutInDisplayCutoutMode">never</item>
    </style>
</resources>
`;
fs.writeFileSync(path.join(valuesV28Dir, 'styles.xml'), stylesV28Xml, 'utf8');
console.log('Wrote android/app/src/main/res/values-v28/styles.xml');

// 2. Patch MainActivity.java for:
//    - Solid pure-black notification/status bar + camera notch/punch-hole insets protection
//    - In-app WebView popup handler so Firebase Google signInWithPopup retains window.opener
const mainActivityPath = path.join(
  androidRoot,
  'app/src/main/java/com/lexiparcours/app/MainActivity.java',
);
fs.mkdirSync(path.dirname(mainActivityPath), {recursive: true});

const mainActivityJava = `package com.lexiparcours.app;

import android.annotation.SuppressLint;
import android.content.Intent;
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
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebChromeClient;

public class MainActivity extends BridgeActivity {

    private static final String CLEAN_MOBILE_UA =
            "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 "
                    + "(KHTML, like Gecko) Chrome/128.0.6613.127 Mobile Safari/537.36";

    private WebView popupWebView;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        configureSystemBarsAndCutout();
        applySafeAreaInsets();
        configureGoogleSignInPopups();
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

        View decor = window.getDecorView();
        if (decor != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            int flags = decor.getSystemUiVisibility();
            flags &= ~View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
            decor.setSystemUiVisibility(flags);
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            WindowManager.LayoutParams lp = window.getAttributes();
            lp.layoutInDisplayCutoutMode =
                    WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_NEVER;
            window.setAttributes(lp);
        }
    }

    private void applySafeAreaInsets() {
        View content = findViewById(android.R.id.content);
        if (content == null) return;

        content.setBackgroundColor(Color.BLACK);
        content.setOnApplyWindowInsetsListener((v, insets) -> {
            int left = insets.getSystemWindowInsetLeft();
            int top = insets.getSystemWindowInsetTop();
            int right = insets.getSystemWindowInsetRight();
            int bottom = insets.getSystemWindowInsetBottom();

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P && insets.getDisplayCutout() != null) {
                left = Math.max(left, insets.getDisplayCutout().getSafeInsetLeft());
                top = Math.max(top, insets.getDisplayCutout().getSafeInsetTop());
                right = Math.max(right, insets.getDisplayCutout().getSafeInsetRight());
                bottom = Math.max(bottom, insets.getDisplayCutout().getSafeInsetBottom());
            }

            v.setPadding(left, top, right, bottom);
            return insets.consumeSystemWindowInsets();
        });
        content.requestApplyInsets();
    }

    @SuppressLint("SetJavaScriptEnabled")
    private void configureGoogleSignInPopups() {
        if (getBridge() == null || getBridge().getWebView() == null) return;
        WebView mainWebView = getBridge().getWebView();
        mainWebView.setBackgroundColor(Color.parseColor("#020617"));

        WebSettings settings = mainWebView.getSettings();
        settings.setSupportMultipleWindows(true);
        settings.setJavaScriptCanOpenWindowsAutomatically(true);
        settings.setUserAgentString(CLEAN_MOBILE_UA);

        CookieManager cm = CookieManager.getInstance();
        cm.setAcceptCookie(true);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            cm.setAcceptThirdPartyCookies(mainWebView, true);
        }

        mainWebView.setWebChromeClient(new BridgeWebChromeClient(getBridge()) {
            @Override
            public boolean onCreateWindow(
                    WebView view,
                    boolean isDialog,
                    boolean isUserGesture,
                    Message resultMsg) {
                closePopupWebView();

                ViewGroup container = findViewById(android.R.id.content);
                if (container == null) return false;

                popupWebView = new WebView(MainActivity.this);
                popupWebView.setBackgroundColor(Color.parseColor("#020617"));

                WebSettings pSettings = popupWebView.getSettings();
                pSettings.setJavaScriptEnabled(true);
                pSettings.setDomStorageEnabled(true);
                pSettings.setDatabaseEnabled(true);
                pSettings.setJavaScriptCanOpenWindowsAutomatically(true);
                pSettings.setSupportMultipleWindows(true);
                pSettings.setUserAgentString(CLEAN_MOBILE_UA);

                CookieManager pcm = CookieManager.getInstance();
                pcm.setAcceptCookie(true);
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                    pcm.setAcceptThirdPartyCookies(popupWebView, true);
                }

                popupWebView.setWebViewClient(new WebViewClient() {
                    @Override
                    public boolean shouldOverrideUrlLoading(WebView v, String url) {
                        if (url == null) return false;
                        Uri uri = Uri.parse(url);
                        String host = uri.getHost();
                        if (host != null && (host.endsWith("google.com")
                                || host.endsWith("googleapis.com")
                                || host.endsWith("googleusercontent.com")
                                || host.endsWith("gstatic.com")
                                || host.endsWith("firebaseapp.com")
                                || host.endsWith("web.app"))) {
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

                container.addView(
                        popupWebView,
                        new FrameLayout.LayoutParams(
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
        });
    }

    private void closePopupWebView() {
        if (popupWebView != null) {
            ViewGroup container = findViewById(android.R.id.content);
            if (container != null) {
                container.removeView(popupWebView);
            }
            popupWebView.destroy();
            popupWebView = null;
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
        super.onBackPressed();
    }

    @Override
    public void onDestroy() {
        closePopupWebView();
        super.onDestroy();
    }
}
`;

fs.writeFileSync(mainActivityPath, mainActivityJava, 'utf8');
console.log('Patched android/app/src/main/java/com/lexiparcours/app/MainActivity.java');

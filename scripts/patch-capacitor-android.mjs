import fs from 'fs';
import path from 'path';

const androidRoot = path.resolve('android');
if (!fs.existsSync(androidRoot)) {
  console.error('android/ directory not found. Run `npx cap add android` first.');
  process.exit(1);
}

// 0. Sync Android versionName & monotonic versionCode from package.json
const pkgJson = JSON.parse(fs.readFileSync(path.resolve('package.json'), 'utf8'));
const appVersion = String(pkgJson.version || '1.0.0').replace(/^v/i, '');
const versionParts = appVersion
  .split('-')[0]
  .split('.')
  .map((n) => Number.parseInt(n, 10) || 0);
const versionCode = Math.max(
  1,
  (versionParts[0] || 1) * 10000 + (versionParts[1] || 0) * 100 + (versionParts[2] || 0),
);

const appGradlePath = path.join(androidRoot, 'app/build.gradle');
if (fs.existsSync(appGradlePath)) {
  let gradle = fs.readFileSync(appGradlePath, 'utf8');
  gradle = gradle.replace(/versionCode\s+\d+/, `versionCode ${versionCode}`);
  gradle = gradle.replace(/versionName\s+"[^"]*"/, `versionName "${appVersion}"`);
  fs.writeFileSync(appGradlePath, gradle, 'utf8');
  console.log(`Synced android/app/build.gradle -> versionName="${appVersion}", versionCode=${versionCode}`);
}

// 1. Patch res/values/styles.xml and res/values-v28/styles.xml for pure-black status bar & cutout protection
const valuesDir = path.join(androidRoot, 'app/src/main/res/values');
const valuesV28Dir = path.join(androidRoot, 'app/src/main/res/values-v28');
const xmlDir = path.join(androidRoot, 'app/src/main/res/xml');
fs.mkdirSync(valuesDir, {recursive: true});
fs.mkdirSync(valuesV28Dir, {recursive: true});
fs.mkdirSync(xmlDir, {recursive: true});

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

// Ensure FileProvider file_paths.xml allows serving cached APK updates
const filePathsXml = path.join(xmlDir, 'file_paths.xml');
if (fs.existsSync(filePathsXml)) {
  let xml = fs.readFileSync(filePathsXml, 'utf8');
  if (!xml.includes('cache-path')) {
    xml = xml.replace(
      /<\/paths>/,
      '    <cache-path name="updates_cache" path="." />\n</paths>',
    );
    fs.writeFileSync(filePathsXml, xml, 'utf8');
    console.log('Patched android/app/src/main/res/xml/file_paths.xml with cache-path');
  }
} else {
  fs.writeFileSync(
    filePathsXml,
    `<?xml version="1.0" encoding="utf-8"?>\n<paths xmlns:android="http://schemas.android.com/apk/res/android">\n    <external-path name="my_images" path="." />\n    <cache-path name="updates_cache" path="." />\n</paths>\n`,
    'utf8',
  );
  console.log('Created android/app/src/main/res/xml/file_paths.xml');
}

// 2. Patch AndroidManifest.xml to declare CAMERA, RECORD_AUDIO & REQUEST_INSTALL_PACKAGES permissions
const manifestPath = path.join(androidRoot, 'app/src/main/AndroidManifest.xml');
if (fs.existsSync(manifestPath)) {
  let manifest = fs.readFileSync(manifestPath, 'utf8');
  let changed = false;

  if (!manifest.includes('android.permission.CAMERA')) {
    manifest = manifest.replace(
      /<application/,
      '    <uses-permission android:name="android.permission.CAMERA" />\n' +
        '    <uses-feature android:name="android.hardware.camera" android:required="false" />\n\n    <application',
    );
    changed = true;
  }

  if (!manifest.includes('android.permission.RECORD_AUDIO')) {
    manifest = manifest.replace(
      /<application/,
      '    <uses-permission android:name="android.permission.RECORD_AUDIO" />\n\n    <application',
    );
    changed = true;
  }

  if (!manifest.includes('android.permission.REQUEST_INSTALL_PACKAGES')) {
    manifest = manifest.replace(
      /<application/,
      '    <uses-permission android:name="android.permission.REQUEST_INSTALL_PACKAGES" />\n\n    <application',
    );
    changed = true;
  }

  if (changed) {
    fs.writeFileSync(manifestPath, manifest, 'utf8');
    console.log('Patched android/app/src/main/AndroidManifest.xml with CAMERA, RECORD_AUDIO & REQUEST_INSTALL_PACKAGES');
  }
}

// 3. Patch MainActivity.java for:
//    - Solid pure-black notification/status bar + camera notch/punch-hole insets protection
//    - Runtime CAMERA & RECORD_AUDIO WebView permission granting (for live QR Code sync scanner)
//    - Native GitHub Release APK updater bridge (window.LexiAndroidUpdater) with strict HTTPS GitHub allowlist
const mainActivityPath = path.join(
  androidRoot,
  'app/src/main/java/com/lexiparcours/app/MainActivity.java',
);
fs.mkdirSync(path.dirname(mainActivityPath), {recursive: true});

const mainActivityJava = `package com.lexiparcours.app;

import android.Manifest;
import android.annotation.SuppressLint;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.WebView;

import androidx.core.content.FileProvider;

import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebChromeClient;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

import org.json.JSONObject;

public class MainActivity extends BridgeActivity {

    private static final int MEDIA_PERMISSION_REQUEST_CODE = 1004;
    private PermissionRequest pendingPermissionRequest;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        configureSystemBarsAndCutout();
        applySafeAreaInsets();
        configureWebViewPermissions();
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

    @SuppressLint("AddJavascriptInterface")
    private void configureWebViewPermissions() {
        if (getBridge() == null || getBridge().getWebView() == null) return;
        WebView mainWebView = getBridge().getWebView();
        mainWebView.setBackgroundColor(Color.parseColor("#020617"));
        mainWebView.addJavascriptInterface(new AndroidUpdaterBridge(), "LexiAndroidUpdater");

        mainWebView.setWebChromeClient(new BridgeWebChromeClient(getBridge()) {
            @Override
            public void onPermissionRequest(final PermissionRequest request) {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    List<String> needed = new ArrayList<>();
                    for (String res : request.getResources()) {
                        if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(res)
                                && checkSelfPermission(Manifest.permission.CAMERA)
                                        != PackageManager.PERMISSION_GRANTED) {
                            needed.add(Manifest.permission.CAMERA);
                        }
                        if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(res)
                                && checkSelfPermission(Manifest.permission.RECORD_AUDIO)
                                        != PackageManager.PERMISSION_GRANTED) {
                            needed.add(Manifest.permission.RECORD_AUDIO);
                        }
                    }
                    if (!needed.isEmpty()) {
                        pendingPermissionRequest = request;
                        requestPermissions(
                                needed.toArray(new String[0]),
                                MEDIA_PERMISSION_REQUEST_CODE);
                        return;
                    }
                }
                request.grant(request.getResources());
            }
        });
    }

    private static boolean isTrustedGitHubUrl(String rawUrl) {
        try {
            URL url = new URL(rawUrl);
            if (!"https".equalsIgnoreCase(url.getProtocol())) return false;
            String host = url.getHost().toLowerCase(Locale.ROOT);
            return host.equals("github.com")
                    || host.equals("api.github.com")
                    || host.endsWith(".githubusercontent.com")
                    || host.matches("^github-production-release-asset-[a-z0-9-]+\\\\.s3\\\\.amazonaws\\\\.com$");
        } catch (Exception e) {
            return false;
        }
    }

    private void emitUpdateEvent(String stage, int percent, long received, long total, String errorMsg) {
        if (getBridge() == null || getBridge().getWebView() == null) return;
        try {
            JSONObject payload = new JSONObject();
            payload.put("stage", stage);
            payload.put("percent", percent);
            payload.put("receivedBytes", received);
            payload.put("totalBytes", total);
            payload.put("error", errorMsg == null ? JSONObject.NULL : errorMsg);
            final String js = "window.__lexiAndroidUpdateEvent && window.__lexiAndroidUpdateEvent("
                    + payload.toString() + ");";
            runOnUiThread(() -> getBridge().getWebView().evaluateJavascript(js, null));
        } catch (Exception ignored) {
            // Ignore JSON serialization error
        }
    }

    private class AndroidUpdaterBridge {
        @JavascriptInterface
        public String getAppVersion() {
            try {
                PackageInfo info = getPackageManager().getPackageInfo(getPackageName(), 0);
                return info.versionName != null ? info.versionName : "${appVersion}";
            } catch (Exception e) {
                return "${appVersion}";
            }
        }

        @JavascriptInterface
        public void openExternalUrl(String rawUrl) {
            if (!isTrustedGitHubUrl(rawUrl)) return;
            runOnUiThread(() -> {
                Intent browserIntent = new Intent(Intent.ACTION_VIEW, Uri.parse(rawUrl));
                browserIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(browserIntent);
            });
        }

        @JavascriptInterface
        public void downloadAndInstallApk(String downloadUrl, String rawFileName) {
            if (!isTrustedGitHubUrl(downloadUrl)) {
                emitUpdateEvent("error", 0, 0, 0, "Lien de mise à jour GitHub invalide.");
                return;
            }

            new Thread(() -> {
                HttpURLConnection conn = null;
                File apkFile = null;
                try {
                    emitUpdateEvent("downloading", 0, 0, 0, null);
                    String currentUrl = downloadUrl;
                    for (int hop = 0; hop <= 5; hop++) {
                        if (!isTrustedGitHubUrl(currentUrl)) {
                            throw new SecurityException("Redirection vers un domaine non autorisé.");
                        }
                        URL url = new URL(currentUrl);
                        conn = (HttpURLConnection) url.openConnection();
                        conn.setInstanceFollowRedirects(false);
                        conn.setConnectTimeout(15000);
                        conn.setReadTimeout(30000);
                        conn.setRequestProperty("User-Agent", "LexiParcours-Android-Updater/1.0");
                        int code = conn.getResponseCode();
                        if (code >= 300 && code < 400) {
                            String location = conn.getHeaderField("Location");
                            conn.disconnect();
                            if (location == null || location.isEmpty()) {
                                throw new Exception("Redirection invalide.");
                            }
                            currentUrl = new URL(url, location).toString();
                            continue;
                        }
                        if (code != HttpURLConnection.HTTP_OK) {
                            throw new Exception("Erreur HTTP " + code);
                        }
                        break;
                    }

                    if (conn == null) {
                        throw new Exception("Connexion impossible.");
                    }

                    String sanitized = (rawFileName == null ? "LexiParcours-Update.apk" : rawFileName)
                            .replaceAll("[^A-Za-z0-9._-]", "_");
                    if (!sanitized.toLowerCase(Locale.ROOT).endsWith(".apk")) {
                        sanitized = sanitized + ".apk";
                    }

                    File updatesDir = new File(getCacheDir(), "updates");
                    if (!updatesDir.exists()) {
                        updatesDir.mkdirs();
                    }
                    apkFile = new File(updatesDir, sanitized);
                    if (!apkFile.getCanonicalPath().startsWith(updatesDir.getCanonicalPath() + File.separator)) {
                        throw new SecurityException("Chemin de fichier invalide.");
                    }

                    long totalBytes = conn.getContentLengthLong();
                    long maxBytes = 250L * 1024L * 1024L;
                    long received = 0;

                    try (InputStream in = conn.getInputStream();
                         FileOutputStream out = new FileOutputStream(apkFile)) {
                        byte[] buf = new byte[16384];
                        int len;
                        int lastPct = -1;
                        while ((len = in.read(buf)) != -1) {
                            received += len;
                            if (received > maxBytes) {
                                throw new Exception("Fichier APK trop volumineux.");
                            }
                            out.write(buf, 0, len);
                            int pct = totalBytes > 0
                                    ? (int) Math.min(100, (received * 100) / totalBytes)
                                    : 0;
                            if (pct != lastPct) {
                                lastPct = pct;
                                emitUpdateEvent("downloading", pct, received, totalBytes, null);
                            }
                        }
                    }

                    emitUpdateEvent("installing", 100, received, totalBytes > 0 ? totalBytes : received, null);

                    final File readyApk = apkFile;
                    runOnUiThread(() -> {
                        try {
                            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                                    && !getPackageManager().canRequestPackageInstalls()) {
                                Intent permIntent = new Intent(
                                        Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                                        Uri.parse("package:" + getPackageName()));
                                permIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                                startActivity(permIntent);
                                emitUpdateEvent(
                                        "error",
                                        100,
                                        0,
                                        0,
                                        "Autorisez l’installation depuis LexiParcours dans les réglages Android, puis relancez la mise à jour.");
                                return;
                            }

                            Uri apkUri = FileProvider.getUriForFile(
                                    MainActivity.this,
                                    getPackageName() + ".fileprovider",
                                    readyApk);
                            Intent installIntent = new Intent(Intent.ACTION_VIEW);
                            installIntent.setDataAndType(apkUri, "application/vnd.android.package-archive");
                            installIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                            startActivity(installIntent);
                        } catch (Exception ex) {
                            emitUpdateEvent("error", 0, 0, 0, ex.getMessage());
                        }
                    });
                } catch (Exception e) {
                    if (apkFile != null && apkFile.exists()) {
                        apkFile.delete();
                    }
                    emitUpdateEvent("error", 0, 0, 0, e.getMessage());
                } finally {
                    if (conn != null) {
                        conn.disconnect();
                    }
                }
            }).start();
        }
    }

    @Override
    public void onRequestPermissionsResult(
            int requestCode,
            String[] permissions,
            int[] grantResults) {
        if (requestCode == MEDIA_PERMISSION_REQUEST_CODE && pendingPermissionRequest != null) {
            boolean allGranted = grantResults.length > 0;
            for (int result : grantResults) {
                if (result != PackageManager.PERMISSION_GRANTED) {
                    allGranted = false;
                    break;
                }
            }
            if (allGranted) {
                pendingPermissionRequest.grant(pendingPermissionRequest.getResources());
            } else {
                pendingPermissionRequest.deny();
            }
            pendingPermissionRequest = null;
            return;
        }
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
    }
}
`;

fs.writeFileSync(mainActivityPath, mainActivityJava, 'utf8');
console.log('Patched android/app/src/main/java/com/lexiparcours/app/MainActivity.java');

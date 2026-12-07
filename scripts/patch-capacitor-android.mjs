import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

const androidRoot = path.resolve('android');
if (!fs.existsSync(androidRoot)) {
  console.error('android/ directory not found. Run `npx cap add android` first.');
  process.exit(1);
}

// --- Pure-Node PNG decode / area-average resize / encode helpers (zero external deps) ---
const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC32_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makePngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function decodePngRgba(filePath) {
  const buf = fs.readFileSync(filePath);
  const pngSig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  if (buf.length < 33 || !buf.subarray(0, 8).equals(pngSig)) {
    throw new Error(`Invalid PNG signature: ${filePath}`);
  }
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  const bitDepth = buf[24];
  const colorType = buf[25];
  if (bitDepth !== 8 || (colorType !== 6 && colorType !== 2)) {
    throw new Error(`Unsupported PNG format (bitDepth=${bitDepth}, colorType=${colorType}) in ${filePath}`);
  }
  const bpp = colorType === 6 ? 4 : 3;
  const idatChunks = [];
  let offset = 8;
  while (offset + 12 <= buf.length) {
    const len = buf.readUInt32BE(offset);
    const type = buf.toString('ascii', offset + 4, offset + 8);
    if (type === 'IDAT') {
      idatChunks.push(buf.subarray(offset + 8, offset + 8 + len));
    } else if (type === 'IEND') {
      break;
    }
    offset += 12 + len;
  }
  const raw = zlib.inflateSync(Buffer.concat(idatChunks));
  const stride = width * bpp;
  const unpacked = Buffer.alloc(height * stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const rowIn = y * (stride + 1) + 1;
    const rowOut = y * stride;
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? unpacked[rowOut + x - bpp] : 0;
      const b = y > 0 ? unpacked[rowOut - stride + x] : 0;
      const c = x >= bpp && y > 0 ? unpacked[rowOut - stride + x - bpp] : 0;
      const v = raw[rowIn + x];
      let out = v;
      if (filter === 1) out = (v + a) & 255;
      else if (filter === 2) out = (v + b) & 255;
      else if (filter === 3) out = (v + ((a + b) >> 1)) & 255;
      else if (filter === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        out = (v + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c)) & 255;
      }
      unpacked[rowOut + x] = out;
    }
  }
  if (bpp === 4) {
    return {width, height, rgba: unpacked};
  }
  const rgba = Buffer.alloc(width * height * 4);
  for (let i = 0, j = 0; i < unpacked.length; i += 3, j += 4) {
    rgba[j] = unpacked[i];
    rgba[j + 1] = unpacked[i + 1];
    rgba[j + 2] = unpacked[i + 2];
    rgba[j + 3] = 255;
  }
  return {width, height, rgba};
}

function resizeRgba(src, srcW, srcH, dstW, dstH, {circleMask = false} = {}) {
  const dst = Buffer.alloc(dstW * dstH * 4);
  const scaleX = srcW / dstW;
  const scaleY = srcH / dstH;
  const cx = dstW / 2;
  const cy = dstH / 2;
  const radius = Math.min(dstW, dstH) / 2;

  for (let dy = 0; dy < dstH; dy++) {
    const sy0 = dy * scaleY;
    const sy1 = Math.min(srcH, (dy + 1) * scaleY);
    const iy0 = Math.floor(sy0);
    const iy1 = Math.min(srcH - 1, Math.ceil(sy1) - 1);

    for (let dx = 0; dx < dstW; dx++) {
      const sx0 = dx * scaleX;
      const sx1 = Math.min(srcW, (dx + 1) * scaleX);
      const ix0 = Math.floor(sx0);
      const ix1 = Math.min(srcW - 1, Math.ceil(sx1) - 1);

      let sumR = 0;
      let sumG = 0;
      let sumB = 0;
      let sumA = 0;
      let totalWeight = 0;

      for (let sy = iy0; sy <= iy1; sy++) {
        const wy = Math.min(sy + 1, sy1) - Math.max(sy, sy0);
        if (wy <= 0) continue;
        for (let sx = ix0; sx <= ix1; sx++) {
          const wx = Math.min(sx + 1, sx1) - Math.max(sx, sx0);
          if (wx <= 0) continue;
          const w = wx * wy;
          const idx = (sy * srcW + sx) * 4;
          const a = src[idx + 3] / 255;
          sumR += src[idx] * a * w;
          sumG += src[idx + 1] * a * w;
          sumB += src[idx + 2] * a * w;
          sumA += a * w;
          totalWeight += w;
        }
      }

      const outIdx = (dy * dstW + dx) * 4;
      let alpha = totalWeight > 0 ? sumA / totalWeight : 0;
      if (alpha > 0) {
        dst[outIdx] = Math.min(255, Math.round(sumR / sumA));
        dst[outIdx + 1] = Math.min(255, Math.round(sumG / sumA));
        dst[outIdx + 2] = Math.min(255, Math.round(sumB / sumA));
      }

      if (circleMask) {
        const dist = Math.hypot(dx + 0.5 - cx, dy + 0.5 - cy);
        const edge = Math.max(0, Math.min(1, radius - dist + 0.5));
        alpha *= edge;
      }
      dst[outIdx + 3] = Math.min(255, Math.round(alpha * 255));
    }
  }
  return dst;
}

function encodePngRgba(rgba, width, height) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // None filter
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const compressed = zlib.deflateSync(raw, {level: 9});
  return Buffer.concat([
    sig,
    makePngChunk('IHDR', ihdr),
    makePngChunk('IDAT', compressed),
    makePngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function applyLauncherIcons(resRoot) {
  const standardIconPath = path.resolve('public/pwa-512x512.png');
  const maskableIconPath = path.resolve('public/pwa-maskable-512x512.png');
  if (!fs.existsSync(standardIconPath)) {
    console.warn('Skipping Android launcher icon sync: public/pwa-512x512.png not found.');
    return;
  }

  const standardImg = decodePngRgba(standardIconPath);
  const maskableImg = fs.existsSync(maskableIconPath)
    ? decodePngRgba(maskableIconPath)
    : standardImg;

  // Match the exact emerald background color from the Windows icon
  const bgValuesDir = path.join(resRoot, 'values');
  fs.mkdirSync(bgValuesDir, {recursive: true});
  fs.writeFileSync(
    path.join(bgValuesDir, 'ic_launcher_background.xml'),
    `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#059669</color>\n</resources>\n`,
    'utf8',
  );

  const anyDpiDir = path.join(resRoot, 'mipmap-anydpi-v26');
  fs.mkdirSync(anyDpiDir, {recursive: true});
  const adaptiveXml = `<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n    <background android:drawable="@color/ic_launcher_background"/>\n    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>\n</adaptive-icon>\n`;
  fs.writeFileSync(path.join(anyDpiDir, 'ic_launcher.xml'), adaptiveXml, 'utf8');
  fs.writeFileSync(path.join(anyDpiDir, 'ic_launcher_round.xml'), adaptiveXml, 'utf8');

  const densities = [
    {name: 'mdpi', legacy: 48, foreground: 108},
    {name: 'hdpi', legacy: 72, foreground: 162},
    {name: 'xhdpi', legacy: 96, foreground: 216},
    {name: 'xxhdpi', legacy: 144, foreground: 324},
    {name: 'xxxhdpi', legacy: 192, foreground: 432},
  ];

  for (const d of densities) {
    const dir = path.join(resRoot, `mipmap-${d.name}`);
    fs.mkdirSync(dir, {recursive: true});

    for (const stale of ['ic_launcher.webp', 'ic_launcher_round.webp', 'ic_launcher_foreground.webp']) {
      const stalePath = path.join(dir, stale);
      if (fs.existsSync(stalePath)) {
        fs.unlinkSync(stalePath);
      }
    }

    const legacyRgba = resizeRgba(standardImg.rgba, standardImg.width, standardImg.height, d.legacy, d.legacy);
    fs.writeFileSync(path.join(dir, 'ic_launcher.png'), encodePngRgba(legacyRgba, d.legacy, d.legacy));

    const roundRgba = resizeRgba(maskableImg.rgba, maskableImg.width, maskableImg.height, d.legacy, d.legacy, {
      circleMask: true,
    });
    fs.writeFileSync(path.join(dir, 'ic_launcher_round.png'), encodePngRgba(roundRgba, d.legacy, d.legacy));

    const fgRgba = resizeRgba(maskableImg.rgba, maskableImg.width, maskableImg.height, d.foreground, d.foreground);
    fs.writeFileSync(
      path.join(dir, 'ic_launcher_foreground.png'),
      encodePngRgba(fgRgba, d.foreground, d.foreground),
    );
  }
  console.log('Generated Android launcher icons (mdpi..xxxhdpi + adaptive v26) matching Windows icon.');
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

// 0b. Replace default Capacitor launcher icons with the LexiParcours Windows app icon
applyLauncherIcons(path.join(androidRoot, 'app/src/main/res'));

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

// 2. Patch AndroidManifest.xml with CAMERA, RECORD_AUDIO, REQUEST_INSTALL_PACKAGES,
//    POST_NOTIFICATIONS, RECEIVE_BOOT_COMPLETED, TTS_SERVICE query & daily reminder receivers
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

  if (!manifest.includes('android.permission.POST_NOTIFICATIONS')) {
    manifest = manifest.replace(
      /<application/,
      '    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />\n\n    <application',
    );
    changed = true;
  }

  if (!manifest.includes('android.permission.RECEIVE_BOOT_COMPLETED')) {
    manifest = manifest.replace(
      /<application/,
      '    <uses-permission android:name="android.permission.RECEIVE_BOOT_COMPLETED" />\n\n    <application',
    );
    changed = true;
  }

  if (!manifest.includes('android.intent.action.TTS_SERVICE')) {
    manifest = manifest.replace(
      /<application/,
      '    <queries>\n' +
        '        <intent>\n' +
        '            <action android:name="android.intent.action.TTS_SERVICE" />\n' +
        '        </intent>\n' +
        '    </queries>\n\n    <application',
    );
    changed = true;
  }

  if (!manifest.includes('DailyReminderReceiver')) {
    manifest = manifest.replace(
      /<\/application>/,
      '        <receiver\n' +
        '            android:name=".DailyReminderReceiver"\n' +
        '            android:exported="false" />\n' +
        '        <receiver\n' +
        '            android:name=".BootReminderReceiver"\n' +
        '            android:exported="true">\n' +
        '            <intent-filter>\n' +
        '                <action android:name="android.intent.action.BOOT_COMPLETED" />\n' +
        '                <action android:name="android.intent.action.MY_PACKAGE_REPLACED" />\n' +
        '            </intent-filter>\n' +
        '        </receiver>\n' +
        '    </application>',
    );
    changed = true;
  }

  if (changed) {
    fs.writeFileSync(manifestPath, manifest, 'utf8');
    console.log('Patched android/app/src/main/AndroidManifest.xml (permissions, TTS query & reminder receivers)');
  }
}

// 3. Write native Android notification helper & broadcast receivers + MainActivity.java
const javaPkgDir = path.join(
  androidRoot,
  'app/src/main/java/com/lexiparcours/app',
);
fs.mkdirSync(javaPkgDir, {recursive: true});

const dailyReminderHelperJava = `package com.lexiparcours.app;

import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.os.Build;

import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;

import java.util.Calendar;

public final class DailyReminderHelper {

    public static final String CHANNEL_ID = "lexiparcours_reminders";
    private static final String CHANNEL_NAME = "Rappels LexiParcours";
    private static final String CHANNEL_DESC = "Rappels quotidiens d'étude japonais et alertes de révision.";
    private static final String PREFS_NAME = "lexiparcours_reminder_prefs";
    private static final String KEY_ENABLED = "enabled";
    private static final String KEY_HOUR = "hour";
    private static final String KEY_MINUTE = "minute";
    private static final String KEY_TITLE = "title";
    private static final String KEY_BODY = "body";
    private static final int DAILY_ALARM_REQUEST_CODE = 4201;
    public static final int DAILY_NOTIFICATION_ID = 4201;

    private DailyReminderHelper() {}

    public static void ensureChannel(Context ctx) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager nm = ctx.getSystemService(NotificationManager.class);
            if (nm == null) return;
            NotificationChannel existing = nm.getNotificationChannel(CHANNEL_ID);
            if (existing == null) {
                NotificationChannel channel = new NotificationChannel(
                        CHANNEL_ID,
                        CHANNEL_NAME,
                        NotificationManager.IMPORTANCE_HIGH);
                channel.setDescription(CHANNEL_DESC);
                channel.enableLights(true);
                channel.setLightColor(Color.parseColor("#059669"));
                channel.enableVibration(true);
                nm.createNotificationChannel(channel);
            }
        }
    }

    public static boolean canPostNotifications(Context ctx) {
        if (Build.VERSION.SDK_INT >= 33) {
            if (ContextCompat.checkSelfPermission(ctx, "android.permission.POST_NOTIFICATIONS")
                    != PackageManager.PERMISSION_GRANTED) {
                return false;
            }
        }
        return NotificationManagerCompat.from(ctx).areNotificationsEnabled();
    }

    public static boolean showNotification(Context ctx, int notificationId, String title, String body) {
        ensureChannel(ctx);
        if (!canPostNotifications(ctx)) {
            return false;
        }

        String safeTitle = clampText(title, 120, "LexiParcours");
        String safeBody = clampText(body, 360, "C'est l'heure de pratiquer votre japonais !");

        Intent launchIntent = new Intent(ctx, MainActivity.class);
        launchIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);

        int piFlags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            piFlags |= PendingIntent.FLAG_IMMUTABLE;
        }
        PendingIntent contentIntent = PendingIntent.getActivity(ctx, notificationId, launchIntent, piFlags);

        int smallIcon = ctx.getApplicationInfo().icon != 0
                ? ctx.getApplicationInfo().icon
                : android.R.drawable.ic_dialog_info;

        NotificationCompat.Builder builder = new NotificationCompat.Builder(ctx, CHANNEL_ID)
                .setSmallIcon(smallIcon)
                .setColor(Color.parseColor("#059669"))
                .setContentTitle(safeTitle)
                .setContentText(safeBody)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(safeBody))
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setCategory(NotificationCompat.CATEGORY_REMINDER)
                .setDefaults(NotificationCompat.DEFAULT_ALL)
                .setAutoCancel(true)
                .setContentIntent(contentIntent);

        try {
            builder.setLargeIcon(BitmapFactory.decodeResource(ctx.getResources(), smallIcon));
        } catch (Exception ignored) {
            // Optional large icon
        }

        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) {
            nm.notify(notificationId, builder.build());
            return true;
        }
        return false;
    }

    public static boolean saveAndScheduleDaily(
            Context ctx,
            boolean enabled,
            int hour,
            int minute,
            String title,
            String body) {
        int safeHour = Math.max(0, Math.min(23, hour));
        int safeMinute = Math.max(0, Math.min(59, minute));
        SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        prefs.edit()
                .putBoolean(KEY_ENABLED, enabled)
                .putInt(KEY_HOUR, safeHour)
                .putInt(KEY_MINUTE, safeMinute)
                .putString(KEY_TITLE, clampText(title, 120, "Rappel LexiParcours"))
                .putString(KEY_BODY, clampText(body, 360, "Maintenez votre série quotidienne de japonais !"))
                .apply();
        return scheduleFromPrefs(ctx);
    }

    public static boolean scheduleFromPrefs(Context ctx) {
        SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        boolean enabled = prefs.getBoolean(KEY_ENABLED, false);
        AlarmManager alarmManager = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (alarmManager == null) return false;

        Intent intent = new Intent(ctx, DailyReminderReceiver.class);
        int piFlags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            piFlags |= PendingIntent.FLAG_IMMUTABLE;
        }
        PendingIntent pendingIntent = PendingIntent.getBroadcast(
                ctx,
                DAILY_ALARM_REQUEST_CODE,
                intent,
                piFlags);

        alarmManager.cancel(pendingIntent);
        if (!enabled) {
            return true;
        }

        int hour = prefs.getInt(KEY_HOUR, 19);
        int minute = prefs.getInt(KEY_MINUTE, 0);

        Calendar cal = Calendar.getInstance();
        cal.set(Calendar.HOUR_OF_DAY, hour);
        cal.set(Calendar.MINUTE, minute);
        cal.set(Calendar.SECOND, 0);
        cal.set(Calendar.MILLISECOND, 0);
        if (cal.getTimeInMillis() <= System.currentTimeMillis() + 5000L) {
            cal.add(Calendar.DAY_OF_YEAR, 1);
        }

        long triggerAt = cal.getTimeInMillis();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            alarmManager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAt, pendingIntent);
        } else {
            alarmManager.set(AlarmManager.RTC_WAKEUP, triggerAt, pendingIntent);
        }
        return true;
    }

    public static String getSavedTitle(Context ctx) {
        SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        return prefs.getString(KEY_TITLE, "Rappel LexiParcours");
    }

    public static String getSavedBody(Context ctx) {
        SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        return prefs.getString(KEY_BODY, "C'est l'heure de votre session de japonais !");
    }

    public static boolean isEnabled(Context ctx) {
        SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        return prefs.getBoolean(KEY_ENABLED, false);
    }

    private static String clampText(String input, int maxLen, String fallback) {
        if (input == null) return fallback;
        String trimmed = input.trim();
        if (trimmed.isEmpty()) return fallback;
        return trimmed.length() > maxLen ? trimmed.substring(0, maxLen) : trimmed;
    }
}
`;

const dailyReminderReceiverJava = `package com.lexiparcours.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public class DailyReminderReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (!DailyReminderHelper.isEnabled(context)) {
            return;
        }
        DailyReminderHelper.showNotification(
                context,
                DailyReminderHelper.DAILY_NOTIFICATION_ID,
                DailyReminderHelper.getSavedTitle(context),
                DailyReminderHelper.getSavedBody(context));
        // Schedule next day's reminder automatically
        DailyReminderHelper.scheduleFromPrefs(context);
    }
}
`;

const bootReminderReceiverJava = `package com.lexiparcours.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public class BootReminderReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null || intent.getAction() == null) return;
        String action = intent.getAction();
        if (Intent.ACTION_BOOT_COMPLETED.equals(action)
                || Intent.ACTION_MY_PACKAGE_REPLACED.equals(action)) {
            DailyReminderHelper.scheduleFromPrefs(context);
        }
    }
}
`;

fs.writeFileSync(path.join(javaPkgDir, 'DailyReminderHelper.java'), dailyReminderHelperJava, 'utf8');
fs.writeFileSync(path.join(javaPkgDir, 'DailyReminderReceiver.java'), dailyReminderReceiverJava, 'utf8');
fs.writeFileSync(path.join(javaPkgDir, 'BootReminderReceiver.java'), bootReminderReceiverJava, 'utf8');
console.log('Wrote DailyReminderHelper.java, DailyReminderReceiver.java, BootReminderReceiver.java');

const mainActivityJava = `package com.lexiparcours.app;

import android.Manifest;
import android.annotation.SuppressLint;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.media.PlaybackParams;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.WebView;

import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.FileProvider;

import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebChromeClient;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.concurrent.atomic.AtomicInteger;

import org.json.JSONObject;

public class MainActivity extends BridgeActivity {

    private static final int MEDIA_PERMISSION_REQUEST_CODE = 1004;
    private static final int NOTIFICATION_PERMISSION_REQUEST_CODE = 1005;
    private static final Set<String> ALLOWED_TTS_LANGS =
            new HashSet<>(Arrays.asList("ja", "fr", "en", "es", "de"));

    private PermissionRequest pendingPermissionRequest;
    private String pendingNotifTitle;
    private String pendingNotifBody;
    private boolean notificationPermissionRequestedOnce = false;

    private TextToSpeech textToSpeech;
    private volatile boolean ttsReady = false;
    private final Object mediaLock = new Object();
    private MediaPlayer activeMediaPlayer;
    private final AtomicInteger activeTtsSeq = new AtomicInteger(0);
    private final AtomicInteger dynamicNotifId = new AtomicInteger(5000);

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        DailyReminderHelper.ensureChannel(this);
        initNativeTts();
        configureSystemBarsAndCutout();
        applySafeAreaInsets();
        configureWebViewPermissions();
    }

    @Override
    public void onDestroy() {
        stopAllNativeAudio();
        if (textToSpeech != null) {
            try {
                textToSpeech.stop();
                textToSpeech.shutdown();
            } catch (Exception ignored) {
                // Ignore shutdown error
            }
            textToSpeech = null;
        }
        super.onDestroy();
    }

    private void initNativeTts() {
        try {
            textToSpeech = new TextToSpeech(getApplicationContext(), status -> {
                if (status == TextToSpeech.SUCCESS && textToSpeech != null) {
                    ttsReady = true;
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                        textToSpeech.setAudioAttributes(new AudioAttributes.Builder()
                                .setUsage(AudioAttributes.USAGE_MEDIA)
                                .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                                .build());
                    }
                    textToSpeech.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                        @Override
                        public void onStart(String utteranceId) {
                            emitTtsEvent(parseSeqId(utteranceId), "start");
                        }

                        @Override
                        public void onDone(String utteranceId) {
                            emitTtsEvent(parseSeqId(utteranceId), "end");
                        }

                        @Override
                        public void onError(String utteranceId) {
                            emitTtsEvent(parseSeqId(utteranceId), "error");
                        }
                    });
                } else {
                    ttsReady = false;
                }
            });
        } catch (Exception ignored) {
            ttsReady = false;
        }
    }

    private static int parseSeqId(String utteranceId) {
        if (utteranceId == null) return -1;
        try {
            return Integer.parseInt(utteranceId);
        } catch (Exception e) {
            return -1;
        }
    }

    private void stopAllNativeAudio() {
        if (textToSpeech != null && ttsReady) {
            try {
                textToSpeech.stop();
            } catch (Exception ignored) {
                // Ignore
            }
        }
        synchronized (mediaLock) {
            if (activeMediaPlayer != null) {
                try {
                    if (activeMediaPlayer.isPlaying()) {
                        activeMediaPlayer.stop();
                    }
                } catch (Exception ignored) {
                    // Ignore
                }
                try {
                    activeMediaPlayer.release();
                } catch (Exception ignored) {
                    // Ignore
                }
                activeMediaPlayer = null;
            }
        }
    }

    private void emitTtsEvent(int seqId, String type) {
        if (seqId < 0 || getBridge() == null || getBridge().getWebView() == null) return;
        try {
            JSONObject payload = new JSONObject();
            payload.put("seqId", seqId);
            payload.put("type", type);
            final String js = "window.__lexiAndroidTtsEvent && window.__lexiAndroidTtsEvent("
                    + payload.toString() + ");";
            runOnUiThread(() -> {
                if (getBridge() != null && getBridge().getWebView() != null) {
                    getBridge().getWebView().evaluateJavascript(js, null);
                }
            });
        } catch (Exception ignored) {
            // Ignore
        }
    }

    private void emitNotificationPermission(String status) {
        if (getBridge() == null || getBridge().getWebView() == null) return;
        final String js = "window.__lexiAndroidNotificationPermission && window.__lexiAndroidNotificationPermission("
                + JSONObject.quote(status) + ");";
        runOnUiThread(() -> {
            if (getBridge() != null && getBridge().getWebView() != null) {
                getBridge().getWebView().evaluateJavascript(js, null);
            }
        });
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
        mainWebView.getSettings().setMediaPlaybackRequiresUserGesture(false);
        mainWebView.addJavascriptInterface(new AndroidUpdaterBridge(), "LexiAndroidUpdater");
        mainWebView.addJavascriptInterface(new AndroidTtsBridge(), "LexiAndroidTts");
        mainWebView.addJavascriptInterface(new AndroidNotificationsBridge(), "LexiAndroidNotifications");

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

    private static Locale resolveLocale(String rawLang) {
        if (rawLang == null || rawLang.trim().isEmpty()) {
            return Locale.JAPAN;
        }
        String normalized = rawLang.trim().toLowerCase(Locale.ROOT);
        if (normalized.startsWith("ja")) return Locale.JAPAN;
        if (normalized.startsWith("fr")) return Locale.FRANCE;
        if (normalized.startsWith("en")) return Locale.US;
        if (normalized.startsWith("de")) return Locale.GERMANY;
        if (normalized.startsWith("es")) return new Locale("es", "ES");
        return Locale.forLanguageTag(rawLang);
    }

    private static String resolveShortLang(String rawLang) {
        if (rawLang == null || rawLang.trim().isEmpty()) return "ja";
        String shortCode = rawLang.trim().toLowerCase(Locale.ROOT).split("[-_]")[0];
        return ALLOWED_TTS_LANGS.contains(shortCode) ? shortCode : "ja";
    }

    private static String sha256Hex(String input) throws Exception {
        MessageDigest md = MessageDigest.getInstance("SHA-256");
        byte[] digest = md.digest(input.getBytes(StandardCharsets.UTF_8));
        StringBuilder sb = new StringBuilder(digest.length * 2);
        for (byte b : digest) {
            sb.append(String.format(Locale.ROOT, "%02x", b));
        }
        return sb.toString();
    }

    private File fetchOrGetCachedTtsMp3(String text, String shortLang) {
        try {
            File cacheDir = new File(getCacheDir(), "tts_cache");
            if (!cacheDir.exists()) {
                cacheDir.mkdirs();
            }
            String hash = sha256Hex(shortLang + ":" + text);
            File mp3File = new File(cacheDir, hash + ".mp3");
            if (mp3File.exists() && mp3File.length() > 200) {
                return mp3File;
            }

            String encoded = URLEncoder.encode(text, "UTF-8");
            String[] endpoints = new String[] {
                "https://translate.google.com/translate_tts?ie=UTF-8&tl=" + shortLang + "&client=tw-ob&q=" + encoded,
                "https://translate.googleapis.com/translate_tts?ie=UTF-8&tl=" + shortLang + "&client=gtx&q=" + encoded
            };

            for (String endpoint : endpoints) {
                HttpURLConnection conn = null;
                try {
                    URL url = new URL(endpoint);
                    conn = (HttpURLConnection) url.openConnection();
                    conn.setConnectTimeout(6000);
                    conn.setReadTimeout(8000);
                    conn.setRequestProperty(
                            "User-Agent",
                            "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Mobile Safari/537.36");
                    conn.setRequestProperty("Referer", "https://translate.google.com/");
                    conn.setRequestProperty("Accept", "audio/mpeg,audio/*;q=0.9,*/*;q=0.8");

                    int code = conn.getResponseCode();
                    String ct = conn.getContentType() != null
                            ? conn.getContentType().toLowerCase(Locale.ROOT)
                            : "";
                    if (code == HttpURLConnection.HTTP_OK
                            && (ct.contains("audio") || ct.contains("octet-stream"))) {
                        File tmpFile = new File(cacheDir, hash + ".tmp");
                        long total = 0;
                        try (InputStream in = conn.getInputStream();
                             FileOutputStream out = new FileOutputStream(tmpFile)) {
                            byte[] buf = new byte[8192];
                            int len;
                            while ((len = in.read(buf)) != -1) {
                                total += len;
                                if (total > 2 * 1024 * 1024) {
                                    throw new Exception("Audio too large");
                                }
                                out.write(buf, 0, len);
                            }
                        }
                        if (total > 200) {
                            if (mp3File.exists()) mp3File.delete();
                            if (tmpFile.renameTo(mp3File)) {
                                return mp3File;
                            }
                            return tmpFile;
                        } else if (tmpFile.exists()) {
                            tmpFile.delete();
                        }
                    }
                } catch (Exception ignored) {
                    // Try next endpoint
                } finally {
                    if (conn != null) conn.disconnect();
                }
            }
        } catch (Exception ignored) {
            // Cache / network failure
        }
        return null;
    }

    private boolean playMp3File(File mp3File, float rate, int seqId) {
        if (mp3File == null || !mp3File.exists()) return false;
        if (activeTtsSeq.get() != seqId) return true;
        MediaPlayer mp = new MediaPlayer();
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                mp.setAudioAttributes(new AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_MEDIA)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                        .build());
            }
            mp.setDataSource(mp3File.getAbsolutePath());
            mp.prepare();
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                try {
                    PlaybackParams params = mp.getPlaybackParams();
                    params.setSpeed(Math.max(0.55f, Math.min(1.35f, rate)));
                    mp.setPlaybackParams(params);
                } catch (Exception ignored) {
                    // Fallback to normal speed
                }
            }
            mp.setOnCompletionListener(player -> {
                synchronized (mediaLock) {
                    if (activeMediaPlayer == player) {
                        activeMediaPlayer = null;
                    }
                }
                try {
                    player.release();
                } catch (Exception ignored) {
                    // Ignore
                }
                emitTtsEvent(seqId, "end");
            });
            mp.setOnErrorListener((player, what, extra) -> {
                synchronized (mediaLock) {
                    if (activeMediaPlayer == player) {
                        activeMediaPlayer = null;
                    }
                }
                try {
                    player.release();
                } catch (Exception ignored) {
                    // Ignore
                }
                emitTtsEvent(seqId, "error");
                return true;
            });

            synchronized (mediaLock) {
                if (activeTtsSeq.get() != seqId) {
                    mp.release();
                    return true;
                }
                activeMediaPlayer = mp;
                mp.start();
            }
            emitTtsEvent(seqId, "start");
            return true;
        } catch (Exception e) {
            try {
                mp.release();
            } catch (Exception ignored) {
                // Ignore
            }
            return false;
        }
    }

    private class AndroidTtsBridge {
        @JavascriptInterface
        public boolean isAvailable() {
            return true;
        }

        @JavascriptInterface
        public void stop() {
            activeTtsSeq.incrementAndGet();
            stopAllNativeAudio();
        }

        @JavascriptInterface
        public boolean speak(String rawText, String rawLang, float rate, String fallbackRomaji, int seqId) {
            if (rawText == null) return false;
            final String text = rawText.trim();
            if (text.isEmpty()) return false;
            final String safeText = text.length() > 260 ? text.substring(0, 260) : text;
            final float clampedRate = Math.max(0.5f, Math.min(1.4f, rate));
            final Locale locale = resolveLocale(rawLang);
            final String shortLang = resolveShortLang(rawLang);
            final String safeRomaji = (fallbackRomaji != null && !fallbackRomaji.trim().isEmpty())
                    ? fallbackRomaji.trim()
                    : safeText;

            activeTtsSeq.set(seqId);
            stopAllNativeAudio();

            // Tier 1: Native Android TextToSpeech if locale voice is installed
            if (textToSpeech != null && ttsReady) {
                try {
                    int availability = textToSpeech.isLanguageAvailable(locale);
                    if (availability == TextToSpeech.LANG_AVAILABLE
                            || availability == TextToSpeech.LANG_COUNTRY_AVAILABLE
                            || availability == TextToSpeech.LANG_COUNTRY_VAR_AVAILABLE) {
                        textToSpeech.setLanguage(locale);
                        textToSpeech.setSpeechRate(clampedRate);
                        int res;
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                            res = textToSpeech.speak(
                                    safeText,
                                    TextToSpeech.QUEUE_FLUSH,
                                    null,
                                    String.valueOf(seqId));
                        } else {
                            res = textToSpeech.speak(safeText, TextToSpeech.QUEUE_FLUSH, null);
                        }
                        if (res == TextToSpeech.SUCCESS) {
                            return true;
                        }
                    }
                } catch (Exception ignored) {
                    // Fall through to Tier 2 MP3 playback
                }
            }

            // Tier 2: Direct HTTPS MP3 TTS fetched natively & played via MediaPlayer (+ offline romaji fallback)
            new Thread(() -> {
                if (activeTtsSeq.get() != seqId) return;
                File mp3 = fetchOrGetCachedTtsMp3(safeText, shortLang);
                if (activeTtsSeq.get() != seqId) return;
                if (mp3 != null && playMp3File(mp3, clampedRate, seqId)) {
                    return;
                }
                // Tier 3: Offline fallback using phone's default TTS voice with romaji
                if (textToSpeech != null && ttsReady && activeTtsSeq.get() == seqId) {
                    try {
                        textToSpeech.setLanguage(Locale.FRANCE);
                        textToSpeech.setSpeechRate(clampedRate);
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                            int res = textToSpeech.speak(
                                    safeRomaji,
                                    TextToSpeech.QUEUE_FLUSH,
                                    null,
                                    String.valueOf(seqId));
                            if (res == TextToSpeech.SUCCESS) return;
                        }
                    } catch (Exception ignored) {
                        // Ignore
                    }
                }
                emitTtsEvent(seqId, "error");
            }).start();

            return true;
        }
    }

    private class AndroidNotificationsBridge {
        @JavascriptInterface
        public String getPermissionStatus() {
            if (DailyReminderHelper.canPostNotifications(MainActivity.this)) {
                return "granted";
            }
            if (Build.VERSION.SDK_INT >= 33) {
                boolean hasPerm = checkSelfPermission("android.permission.POST_NOTIFICATIONS")
                        == PackageManager.PERMISSION_GRANTED;
                if (!hasPerm) {
                    return notificationPermissionRequestedOnce ? "denied" : "default";
                }
            }
            return NotificationManagerCompat.from(MainActivity.this).areNotificationsEnabled()
                    ? "granted"
                    : "denied";
        }

        @JavascriptInterface
        public void requestPermission() {
            if (DailyReminderHelper.canPostNotifications(MainActivity.this)) {
                emitNotificationPermission("granted");
                return;
            }
            if (Build.VERSION.SDK_INT >= 33) {
                runOnUiThread(() -> {
                    notificationPermissionRequestedOnce = true;
                    requestPermissions(
                            new String[] { "android.permission.POST_NOTIFICATIONS" },
                            NOTIFICATION_PERMISSION_REQUEST_CODE);
                });
            } else {
                boolean enabled = NotificationManagerCompat.from(MainActivity.this).areNotificationsEnabled();
                emitNotificationPermission(enabled ? "granted" : "denied");
            }
        }

        @JavascriptInterface
        public boolean showNotification(String title, String body) {
            if (DailyReminderHelper.canPostNotifications(MainActivity.this)) {
                return DailyReminderHelper.showNotification(
                        MainActivity.this,
                        dynamicNotifId.incrementAndGet(),
                        title,
                        body);
            }
            if (Build.VERSION.SDK_INT >= 33) {
                pendingNotifTitle = title;
                pendingNotifBody = body;
                runOnUiThread(() -> {
                    notificationPermissionRequestedOnce = true;
                    requestPermissions(
                            new String[] { "android.permission.POST_NOTIFICATIONS" },
                            NOTIFICATION_PERMISSION_REQUEST_CODE);
                });
            }
            return false;
        }

        @JavascriptInterface
        public boolean scheduleDailyReminder(boolean enabled, int hour, int minute, String title, String body) {
            return DailyReminderHelper.saveAndScheduleDaily(
                    MainActivity.this,
                    enabled,
                    hour,
                    minute,
                    title,
                    body);
        }

        @JavascriptInterface
        public void openNotificationSettings() {
            runOnUiThread(() -> {
                try {
                    Intent intent = new Intent();
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                        intent.setAction(Settings.ACTION_APP_NOTIFICATION_SETTINGS);
                        intent.putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName());
                    } else {
                        intent.setAction(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
                        intent.setData(Uri.parse("package:" + getPackageName()));
                    }
                    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(intent);
                } catch (Exception ignored) {
                    // Ignore
                }
            });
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
        if (requestCode == NOTIFICATION_PERMISSION_REQUEST_CODE) {
            boolean granted = grantResults.length > 0
                    && grantResults[0] == PackageManager.PERMISSION_GRANTED
                    && DailyReminderHelper.canPostNotifications(this);
            emitNotificationPermission(granted ? "granted" : "denied");
            if (granted && pendingNotifTitle != null) {
                DailyReminderHelper.showNotification(
                        this,
                        dynamicNotifId.incrementAndGet(),
                        pendingNotifTitle,
                        pendingNotifBody);
            }
            pendingNotifTitle = null;
            pendingNotifBody = null;
            return;
        }
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
    }
}
`;

fs.writeFileSync(path.join(javaPkgDir, 'MainActivity.java'), mainActivityJava, 'utf8');
console.log('Patched android/app/src/main/java/com/lexiparcours/app/MainActivity.java');

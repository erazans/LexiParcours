import fs from 'fs';
import os from 'os';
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

// 0. Sync Android versionName, monotonic versionCode & deterministic debug signing keystore
const FIXED_ANDROID_DEBUG_KEYSTORE_B64 =
  'MIIJ8AIBAzCCCbYGCSqGSIb3DQEHAaCCCacEggmjMIIJnzCCBCcGCSqGSIb3DQEHBqCCBBgwggQUAgEAMIIEDQYJKoZIhvcNAQcBMBwGCiqGSIb3DQEMAQMwDgQICG9I9kvgba4CAggAgIID4FOjcHkg+Mx9nhX0Hc+qhbWkYaMwRS1Ilq+GmKsw+oOGbU6//xsU2waGT7/yodMeVuX+Hq7O1n/T+wppXa9I9jXxdPNxu10Pcb7daueqjK48IPVy4jN5QkMDA/etRnseGMewfDcTT88QsEJo3gX5utD8NNTrVa7qkxl+MOHvX3Jge7/0qncBbUfVdaOu0qTpTNKlVbwz+AFu4a9k0PsaRAZZp8uNAhFYxLvTlPxuyYPv/k+MT/NKvYNxCZjLF9gERQ+Z7cwN9da2No+lmVAr2866syPICbcxqK+D65CCJ/PvYu3zcVCG9xLqkL60zLoyJJ0phSbTAoqaAb1yvwxpThPsvca/wY8MZbk3CfcPTuCpSoifVizqdg0aiiL5TS92pMiERSz2JbV5/0MII1miy7c8zmz1S91tN2RnAoEhnnQPIgaJAIErRjRtmaRIQSe+63+dyADygRIU3F/9FkIklFDChOdDU5+uVO7ErkL35AfyaaL2NvxcmgvHs0kkofHKmjICeuiJ6VtRLw33oxv37PQwQQuZ8/sqzWortX84MHRmQ5NEpOKNR/wF+GMOqQVnN0z58K2N7GTb50mJs9VL9OkaC80aalCDJRnnu+fmfYfeJCjo0h+rZiRM2v5JZMeUNfxxsmLgIF3OQGKHKHBmlwO9wjcpcX7YLMT7fsHcQuEPHRNiMK/yN1NvruOCmI0t9j0y0Sq/t2TdaMRRFYFP2podrvES7vfj5cVIahnK6tLLVciEjSghCmq31sRL91Jh8RYPJSMrQLH4qOuKbavxy04Z0nQ03v3H8g7j/yu5WSCXmP/gGZ3rwYUKRMnaMqGgUPShdPwB/S2KPK6E0O4cfQYb2IPmoKkabg15/5DrtREo3QH/io+NEYF1iYcjjJwmWuluc1/HvKbUUj3XSpiJkx+irRXhBMVuw4bxZQ9yve3hA8J4KHYJ3tLT3SbWJURgFpDHNUy/mLFXDZBi3tc2bhmfAYzQUyXgvs4zBwmdj7wBqny+d1bofjyF2yIX+2LF9kgeKS8rPVcehncctiJiDk4z2WRo+GZZg7BWslR+ZWykRbS39F9jLhCF2orKxgHjZkhbFEmvdJIUhaqsX5tdH/zeX/u74HB9RNsEH7oGoOrCHRY3SrzlxGrj5mafps7+z8M/+/Ur+3x7ulRTGy6qsejISJpxiZkKDAskJw5KntZTip9dGSlizqfiA0GzSOfD6Ck3NUwJ0X+XxfRatRg2vB/irDjn0Wu4HD2I5rxBuEdnCKw99Iw7Eg3O7AqzMc9XezIWcmgGfaWqCLtMcnyguNUdYXNJWp7wc+tFw0l4rpJIMIIFcAYJKoZIhvcNAQcBoIIFYQSCBV0wggVZMIIFVQYLKoZIhvcNAQwKAQKgggTuMIIE6jAcBgoqhkiG9w0BDAEDMA4ECO/tE1zAOcSrAgIIAASCBMhGn3K6K55o7Dw2REWmY0Bj5BO8+1yHBgIPYmn3XdNPLStE9Goqs/b5QFsfm40GnG5uzmQTGS/8PAzWpngBY97dmk/LsJh15Wodn0sYQV6nw+tbT9gI5XAG5wYVPJ6VudkY0AMswvJ9ZU0IWRE1fUX6On8Eo7JTEtS3gcf8yIyO87LCP1HFgBiU+mvOBFhfU3QmLD6rz5FTrTfhlYCTbZQgesRqZxp6FaShamdVT4QkNFsKjqZ4SThAPFCu4mAzTvLu19hRy+pZLX7NW5WjhWCqgLhDyEcOMlRVxTo5iCAGSq5tB+ZLPbQFy93HGMZ0SHTGrSRXVwir1KWVxBvLh3ivOr7i7P5S3GtaC8wCtbHOJw/+tTg1w3sx97/fjrRbiGn9COnE1EViVhhozhE95AY5KVuK70j8xuriiXD79d2AY/AVk1CBbu9KPoFqfS3tdmvXOtPz6o9jTivG5g2HISM5UewsTtTw8KvmvvkxE95XcAva7EIwpl68VAfOMFXUI7XJfLcvkQxsrCYCd7J+NoLITsm6gm9/tQ5hP7UIRpCwH9xySXANsaPnjYbuUgsWSTZRQ961ORMxgeUhH8Ku24K3iG3HO1oAafGfTQI6iFfIBb2sjvKybXVu76JrzCZEFXuKBpDsmP6oqT7dSXRzt/mXZwJEBlIglGW3V4Gz52Pq7VKTgGi8LeDtVK8GYRM2pTwcs0aI4L/D3BeMKFGjvt+Oe2AJPXZYybqUYLBpoO0aK1vCrxxnvoLzCE8lqSHQWqbLzO6WgNx7dP+kUjtWft1T1ExUgnLU2L3MYROdkePoVD3NxLaJIlZyyiwZZqGBxmi0C6wZhNH4THksulhJqYGYM6vs52jRE3WvmFwaKR8SnOngSI/R3CJYkwy+1kayb0OYhoQv3ilfVS4+kAZ5jKXC85IRf07n6Kbp2j2n2W9XPwGRkRk59LY+wkAOH4ydPTbxDfdLYexx4hqkBOx+NzYDMl+ATnhii/tEpOQmojHKnzxoCdwj1zC/9n3u2ku8R2qF6DuuSN6PnrSN0q5HBB3ow4KB0yHLFvy9lg1qb/U2SZ0yfsvnLRk/R9aqRYRaTTKIBtG3/ZYBRoDHjRBmqLS+rOcyTJO6EI0U9y9yknNUp8oYNPmeb2ubXXqloO4+AwhhhVIZuvXLUlsxsuufoXAHzfKnYFais6fSsr1pILSNTMyFQIC6P4NlzYB9aHI+PLY4aVFdZdkO20/IHjJBwGoB3/C9Ov7FkdchtB/Sfhhpdix2iDbOzMNA7YAMRZaQN9mBthlyE9FxVtHT6tHCHwLmYdn4pRNv4tuqsxERfYUiTESwW6VTYeGRzc9bjbjpf9Kioaa0ZBj3+sjTZT0iW21V9jdw2MhJMJgQ0DNPpV/jHAStQ0omOoNsv2guyulC7A1YVXoa0k79ux4XhylZ9KBr4P6+a8odz4h/Y3+MoOJImhIX0qNnxhyNHcjcmqeJ4DXjF+YWl8jV+k6i3hnUm1FdbijgdDmoe7B6XCJogpNkuQCxAggWfwP0MMJUktX2m6b7uBncCzY8/z5IwmRqlCfkmDxpxVCWnrVQMv4xWlAwjyWioQwHQQ0wlBv2DHmkv6mIvnRB/opz7IzpudB8l+SttqDERUescEgxVDAjBgkqhkiG9w0BCRUxFgQUF+eS4Mm8p/FI8L8ne+95nMuH2nowLQYJKoZIhvcNAQkUMSAeHgBhAG4AZAByAG8AaQBkAGQAZQBiAHUAZwBrAGUAeTAxMCEwCQYFKw4DAhoFAAQUjxGioACR/g8NNdo2H9ebLadlnBAECHmNl0fXgXMKAgIIAA==';

const debugKeystoreBuf = Buffer.from(FIXED_ANDROID_DEBUG_KEYSTORE_B64, 'base64');
const appDebugKeystorePath = path.join(androidRoot, 'app/debug.keystore');
fs.mkdirSync(path.dirname(appDebugKeystorePath), {recursive: true});
fs.writeFileSync(appDebugKeystorePath, debugKeystoreBuf);
try {
  const userAndroidDir = path.join(os.homedir(), '.android');
  fs.mkdirSync(userAndroidDir, {recursive: true});
  fs.writeFileSync(path.join(userAndroidDir, 'debug.keystore'), debugKeystoreBuf);
} catch {
  // Ignore if homedir is read-only; android/app/debug.keystore is referenced directly in build.gradle
}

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
  if (!gradle.includes("storeFile file('debug.keystore')")) {
    gradle = gradle.replace(
      /android\s*\{/,
      `android {\n    signingConfigs {\n        debug {\n            storeFile file('debug.keystore')\n        }\n    }`,
    );
  }
  fs.writeFileSync(appGradlePath, gradle, 'utf8');
  console.log(`Synced android/app/build.gradle -> versionName="${appVersion}", versionCode=${versionCode} + deterministic debug.keystore`);
}

// 0a. Prepend Google's official Maven Central mirror before mavenCentral() to avoid HTTP 429 rate limits on CI runners
const mavenMirrorSnippet = `maven { url 'https://maven-central.storage-download.googleapis.com/maven2/' }`;
for (const gradleFileName of ['build.gradle', 'settings.gradle', 'app/build.gradle']) {
  const gradleFilePath = path.join(androidRoot, gradleFileName);
  if (fs.existsSync(gradleFilePath)) {
    let content = fs.readFileSync(gradleFilePath, 'utf8');
    if (content.includes('mavenCentral()') && !content.includes('maven-central.storage-download.googleapis.com')) {
      content = content.replace(
        /([ \t]*)mavenCentral\(\)/g,
        `$1${mavenMirrorSnippet}\n$1mavenCentral()`,
      );
      fs.writeFileSync(gradleFilePath, content, 'utf8');
      console.log(`Patched android/${gradleFileName} with Google Maven Central mirror`);
    }
  }
}

const gradlePropsPath = path.join(androidRoot, 'gradle.properties');
if (fs.existsSync(gradlePropsPath)) {
  let props = fs.readFileSync(gradlePropsPath, 'utf8');
  const additions = [];
  if (!props.includes('org.gradle.internal.http.connectionTimeout')) {
    additions.push('systemProp.org.gradle.internal.http.connectionTimeout=60000');
  }
  if (!props.includes('org.gradle.internal.http.socketTimeout')) {
    additions.push('systemProp.org.gradle.internal.http.socketTimeout=60000');
  }
  if (additions.length > 0) {
    props = `${props.trimEnd()}\n${additions.join('\n')}\n`;
    fs.writeFileSync(gradlePropsPath, props, 'utf8');
    console.log('Patched android/gradle.properties with resilient HTTP timeouts');
  }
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

// Ensure FileProvider file_paths.xml allows serving cached APK updates from all cache/files directories
const filePathsXml = path.join(xmlDir, 'file_paths.xml');
fs.writeFileSync(
  filePathsXml,
  `<?xml version="1.0" encoding="utf-8"?>\n<paths xmlns:android="http://schemas.android.com/apk/res/android">\n    <external-path name="my_images" path="." />\n    <cache-path name="my_cache_images" path="." />\n    <cache-path name="updates_cache" path="updates/" />\n    <files-path name="my_files" path="." />\n    <external-files-path name="my_external_files" path="." />\n    <external-cache-path name="my_external_cache" path="." />\n</paths>\n`,
  'utf8',
);
console.log('Wrote android/app/src/main/res/xml/file_paths.xml with complete FileProvider paths');

// 2. Patch AndroidManifest.xml with CAMERA, RECORD_AUDIO, REQUEST_INSTALL_PACKAGES,
//    POST_NOTIFICATIONS, RECEIVE_BOOT_COMPLETED, TTS_SERVICE & APK installer queries, and daily reminder receivers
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
        '        <intent>\n' +
        '            <action android:name="android.intent.action.VIEW" />\n' +
        '            <data android:mimeType="application/vnd.android.package-archive" />\n' +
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
    console.log('Patched android/app/src/main/AndroidManifest.xml (permissions, TTS/APK queries & reminder receivers)');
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
import android.content.ClipData;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.content.pm.Signature;
import android.graphics.Color;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.media.PlaybackParams;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.provider.Settings;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.WebView;
import android.widget.Toast;

import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.FileProvider;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebChromeClient;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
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
    private volatile File pendingInstallApkFile = null;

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
    public void onResume() {
        super.onResume();
        // If user just granted "Install unknown apps" in Android Settings, automatically resume installation
        File pendingApk = pendingInstallApkFile;
        if (pendingApk != null && pendingApk.exists()) {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O
                    || getPackageManager().canRequestPackageInstalls()) {
                pendingInstallApkFile = null;
                launchApkInstaller(pendingApk);
            }
        }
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

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            // Keep DecorView full-screen on Android 11+ so applySafeAreaInsets() is the sole
            // handler of status bar, cutout, navigation bar, and IME keyboard insets (no double resize).
            WindowCompat.setDecorFitsSystemWindows(window, false);
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            window.setStatusBarColor(Color.BLACK);
            window.setNavigationBarColor(Color.BLACK);
        }

        View decor = window.getDecorView();
        if (decor != null) {
            WindowInsetsControllerCompat insetsController =
                    WindowCompat.getInsetsController(window, decor);
            if (insetsController != null) {
                insetsController.setAppearanceLightStatusBars(false);
                insetsController.setAppearanceLightNavigationBars(false);
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                int flags = decor.getSystemUiVisibility();
                flags &= ~View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
                decor.setSystemUiVisibility(flags);
            }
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
        ViewCompat.setOnApplyWindowInsetsListener(content, (v, windowInsets) -> {
            Insets sys = windowInsets.getInsets(
                    WindowInsetsCompat.Type.systemBars()
                            | WindowInsetsCompat.Type.displayCutout());
            Insets ime = windowInsets.getInsets(WindowInsetsCompat.Type.ime());

            int left = sys.left;
            int top = sys.top;
            int right = sys.right;
            int bottom = sys.bottom;

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                if (ime.bottom > 0) {
                    int desiredImeBottom = ime.bottom;
                    // Guard against OEM ROMs (e.g. HyperOS/MIUI) that still shrink DecorView on adjustResize:
                    // subtract any height already trimmed from the root window so IME is never applied twice.
                    int fullWindowHeight = getWindowManager()
                            .getCurrentWindowMetrics()
                            .getBounds()
                            .height();
                    View rootView = v.getRootView();
                    int rootHeight = rootView != null ? rootView.getHeight() : fullWindowHeight;
                    if (rootHeight > 0 && fullWindowHeight > rootHeight) {
                        int alreadyShrunk = fullWindowHeight - rootHeight;
                        desiredImeBottom = Math.max(0, ime.bottom - alreadyShrunk);
                    }
                    bottom = desiredImeBottom > 0
                            ? Math.max(sys.bottom, desiredImeBottom)
                            : 0;
                }
            }

            v.setPadding(left, top, right, bottom);
            // Consume all insets (including IME) so Capacitor's CoordinatorLayout / WebView
            // cannot stack a second keyboard margin/padding and create a black gap above the keyboard.
            return WindowInsetsCompat.CONSUMED;
        });
        ViewCompat.requestApplyInsets(content);
    }

    @SuppressLint("AddJavascriptInterface")
    private void configureWebViewPermissions() {
        if (getBridge() == null || getBridge().getWebView() == null) return;
        WebView mainWebView = getBridge().getWebView();
        mainWebView.setBackgroundColor(Color.parseColor("#020617"));
        mainWebView.getSettings().setMediaPlaybackRequiresUserGesture(false);
        mainWebView.addJavascriptInterface(new AndroidUpdaterBridge(), "LexiAndroidUpdater");
        mainWebView.addJavascriptInterface(new AndroidFilesBridge(), "LexiAndroidFiles");
        mainWebView.addJavascriptInterface(new AndroidTtsBridge(), "LexiAndroidTts");
        mainWebView.addJavascriptInterface(new AndroidNotificationsBridge(), "LexiAndroidNotifications");

        // Neutralize any duplicate WindowInsets padding/margin installed by Capacitor 8 SystemBars
        // on the WebView or its parent CoordinatorLayout when the soft keyboard opens.
        mainWebView.post(() -> {
            View parent = (mainWebView.getParent() instanceof View)
                    ? (View) mainWebView.getParent()
                    : null;
            if (parent != null && parent.getId() != android.R.id.content) {
                parent.setPadding(0, 0, 0, 0);
                ViewCompat.setOnApplyWindowInsetsListener(parent, (pv, ins) -> {
                    pv.setPadding(0, 0, 0, 0);
                    return WindowInsetsCompat.CONSUMED;
                });
            }
            mainWebView.setPadding(0, 0, 0, 0);
            if (mainWebView.getLayoutParams() instanceof ViewGroup.MarginLayoutParams) {
                ViewGroup.MarginLayoutParams mlp =
                        (ViewGroup.MarginLayoutParams) mainWebView.getLayoutParams();
                if (mlp.leftMargin != 0
                        || mlp.topMargin != 0
                        || mlp.rightMargin != 0
                        || mlp.bottomMargin != 0) {
                    mlp.setMargins(0, 0, 0, 0);
                    mainWebView.setLayoutParams(mlp);
                }
            }
            View content = findViewById(android.R.id.content);
            if (content != null) {
                ViewCompat.requestApplyInsets(content);
            }
        });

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
                    || host.endsWith(".amazonaws.com");
        } catch (Exception e) {
            return false;
        }
    }

    private static boolean isValidZipApkFile(File file) {
        if (file == null || !file.exists() || file.length() < 100 * 1024) {
            return false;
        }
        try (FileInputStream fis = new FileInputStream(file)) {
            byte[] header = new byte[4];
            if (fis.read(header) != 4) return false;
            return header[0] == 0x50
                    && header[1] == 0x4B
                    && header[2] == 0x03
                    && header[3] == 0x04;
        } catch (Exception e) {
            return false;
        }
    }

    @SuppressWarnings("deprecation")
    private boolean hasSignatureConflictWithInstalledApp(File apkFile) {
        try {
            PackageManager pm = getPackageManager();
            PackageInfo installedInfo = pm.getPackageInfo(getPackageName(), PackageManager.GET_SIGNATURES);
            PackageInfo archiveInfo = pm.getPackageArchiveInfo(apkFile.getAbsolutePath(), PackageManager.GET_SIGNATURES);
            if (installedInfo == null || archiveInfo == null) return false;
            Signature[] installedSigs = installedInfo.signatures;
            Signature[] archiveSigs = archiveInfo.signatures;
            if (installedSigs == null || installedSigs.length == 0
                    || archiveSigs == null || archiveSigs.length == 0) {
                return false;
            }
            return !installedSigs[0].equals(archiveSigs[0]);
        } catch (Exception e) {
            return false;
        }
    }

    private void launchApkInstaller(File readyApk) {
        runOnUiThread(() -> {
            try {
                if (readyApk == null || !readyApk.exists()) {
                    emitUpdateEvent("error", 0, 0, 0, "Fichier APK introuvable.");
                    return;
                }

                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                        && !getPackageManager().canRequestPackageInstalls()) {
                    pendingInstallApkFile = readyApk;
                    Intent permIntent = new Intent(
                            Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                            Uri.parse("package:" + getPackageName()));
                    startActivity(permIntent);
                    emitUpdateEvent(
                            "error",
                            100,
                            readyApk.length(),
                            readyApk.length(),
                            "Activez « Autoriser depuis cette source » puis revenez en arrière : l'installation se lancera automatiquement.");
                    return;
                }

                readyApk.setReadable(true, false);
                boolean sigConflict = hasSignatureConflictWithInstalledApp(readyApk);

                Uri apkUri = FileProvider.getUriForFile(
                        MainActivity.this,
                        getPackageName() + ".fileprovider",
                        readyApk);

                Intent installIntent = new Intent(Intent.ACTION_VIEW);
                installIntent.setDataAndType(apkUri, "application/vnd.android.package-archive");
                installIntent.setClipData(ClipData.newRawUri("", apkUri));
                installIntent.putExtra(Intent.EXTRA_NOT_UNKNOWN_SOURCE, true);
                installIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION
                        | Intent.FLAG_ACTIVITY_NEW_TASK
                        | Intent.FLAG_ACTIVITY_CLEAR_TOP);

                List<ResolveInfo> resInfoList = getPackageManager().queryIntentActivities(
                        installIntent,
                        PackageManager.MATCH_DEFAULT_ONLY);
                for (ResolveInfo resolveInfo : resInfoList) {
                    if (resolveInfo.activityInfo != null && resolveInfo.activityInfo.packageName != null) {
                        grantUriPermission(
                                resolveInfo.activityInfo.packageName,
                                apkUri,
                                Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    }
                }

                emitUpdateEvent("installing", 100, readyApk.length(), readyApk.length(), null);
                startActivity(installIntent);

                if (sigConflict) {
                    emitUpdateEvent(
                            "error",
                            100,
                            readyApk.length(),
                            readyApk.length(),
                            "Si Android affiche « Application non installée (conflit) », sauvegardez votre progression, désinstallez cette ancienne version une seule fois puis installez la nouvelle version (les futures mises à jour utiliseront désormais une signature fixe).");
                }
            } catch (Exception ex) {
                emitUpdateEvent("error", 0, 0, 0, "Impossible d'ouvrir l'installateur Android : " + ex.getMessage());
            }
        });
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
                File tmpFile = null;
                File apkFile = null;
                try {
                    emitUpdateEvent("downloading", 0, 0, 0, null);
                    String currentUrl = downloadUrl;
                    for (int hop = 0; hop <= 8; hop++) {
                        URL url = new URL(currentUrl);
                        if (!"https".equalsIgnoreCase(url.getProtocol())) {
                            throw new SecurityException("Redirection vers une URL non sécurisée refusée.");
                        }
                        if (hop == 0 && !isTrustedGitHubUrl(currentUrl)) {
                            throw new SecurityException("Domaine GitHub initial non autorisé.");
                        }
                        conn = (HttpURLConnection) url.openConnection();
                        conn.setInstanceFollowRedirects(false);
                        conn.setConnectTimeout(15000);
                        conn.setReadTimeout(45000);
                        conn.setRequestProperty("User-Agent", "LexiParcours-Android-Updater/1.1");
                        conn.setRequestProperty("Accept", "application/octet-stream,*/*");
                        int code = conn.getResponseCode();
                        if (code >= 300 && code < 400) {
                            String location = conn.getHeaderField("Location");
                            conn.disconnect();
                            conn = null;
                            if (location == null || location.isEmpty()) {
                                throw new Exception("Redirection GitHub invalide.");
                            }
                            currentUrl = new URL(url, location).toString();
                            continue;
                        }
                        if (code != HttpURLConnection.HTTP_OK) {
                            throw new Exception("Erreur HTTP " + code + " lors du téléchargement de l'APK.");
                        }
                        break;
                    }

                    if (conn == null) {
                        throw new Exception("Trop de redirections ou connexion impossible.");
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
                    tmpFile = new File(updatesDir, sanitized + ".part");
                    if (!apkFile.getCanonicalPath().startsWith(updatesDir.getCanonicalPath() + File.separator)) {
                        throw new SecurityException("Chemin de fichier invalide.");
                    }
                    if (tmpFile.exists()) {
                        tmpFile.delete();
                    }

                    long totalBytes = conn.getContentLengthLong();
                    long maxBytes = 250L * 1024L * 1024L;
                    long received = 0;

                    try (InputStream in = conn.getInputStream();
                         FileOutputStream out = new FileOutputStream(tmpFile)) {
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
                        out.flush();
                    }

                    if (!isValidZipApkFile(tmpFile)) {
                        throw new Exception("Le fichier APK téléchargé est incomplet ou invalide.");
                    }

                    if (apkFile.exists()) {
                        apkFile.delete();
                    }
                    if (!tmpFile.renameTo(apkFile)) {
                        apkFile = tmpFile;
                    }

                    launchApkInstaller(apkFile);
                } catch (Exception e) {
                    if (tmpFile != null && tmpFile.exists()) {
                        tmpFile.delete();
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

    private class AndroidFilesBridge {
        @JavascriptInterface
        public String saveTextFile(String rawFileName, String rawMimeType, String content) {
            JSONObject res = new JSONObject();
            try {
                String safeName = (rawFileName == null ? "lexiparcours-export.csv" : rawFileName)
                        .replaceAll("[^A-Za-z0-9._-]", "_")
                        .replaceAll("^[.]+", "");
                if (safeName.isEmpty()) {
                    safeName = "lexiparcours-export.csv";
                }
                String baseMime = (rawMimeType == null || rawMimeType.trim().isEmpty())
                        ? "text/csv"
                        : rawMimeType.split(";")[0].trim();
                byte[] bytes = (content == null ? "" : content).getBytes(StandardCharsets.UTF_8);

                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    ContentValues values = new ContentValues();
                    values.put(MediaStore.Downloads.DISPLAY_NAME, safeName);
                    values.put(MediaStore.Downloads.MIME_TYPE, baseMime);
                    values.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
                    values.put(MediaStore.Downloads.IS_PENDING, 1);

                    ContentResolver resolver = getContentResolver();
                    Uri uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                    if (uri != null) {
                        try (OutputStream out = resolver.openOutputStream(uri)) {
                            if (out == null) {
                                throw new Exception("Flux d'écriture indisponible.");
                            }
                            out.write(bytes);
                            out.flush();
                        }
                        values.clear();
                        values.put(MediaStore.Downloads.IS_PENDING, 0);
                        resolver.update(uri, values, null, null);

                        final String toastName = safeName;
                        runOnUiThread(() -> Toast.makeText(
                                MainActivity.this,
                                "Enregistré dans Téléchargements/" + toastName,
                                Toast.LENGTH_LONG).show());

                        res.put("ok", true);
                        res.put("location", "Téléchargements/" + safeName);
                        return res.toString();
                    }
                }

                // Fallback for Android 9 and below (or if MediaStore insert returned null):
                // save to app cache and open native Share / Save chooser via FileProvider
                File exportsDir = new File(getCacheDir(), "exports");
                if (!exportsDir.exists()) {
                    exportsDir.mkdirs();
                }
                File outFile = new File(exportsDir, safeName);
                if (!outFile.getCanonicalPath().startsWith(exportsDir.getCanonicalPath() + File.separator)) {
                    throw new SecurityException("Chemin de fichier invalide.");
                }
                try (FileOutputStream fos = new FileOutputStream(outFile)) {
                    fos.write(bytes);
                    fos.flush();
                }

                final Uri shareUri = FileProvider.getUriForFile(
                        MainActivity.this,
                        getPackageName() + ".fileprovider",
                        outFile);
                final String finalMime = baseMime;
                final String finalName = safeName;
                runOnUiThread(() -> {
                    Intent shareIntent = new Intent(Intent.ACTION_SEND);
                    shareIntent.setType(finalMime);
                    shareIntent.putExtra(Intent.EXTRA_STREAM, shareUri);
                    shareIntent.putExtra(Intent.EXTRA_SUBJECT, finalName);
                    shareIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    Intent chooser = Intent.createChooser(shareIntent, "Enregistrer ou partager " + finalName);
                    chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(chooser);
                });

                res.put("ok", true);
                res.put("shared", true);
                res.put("location", safeName);
                return res.toString();
            } catch (Exception e) {
                try {
                    res.put("ok", false);
                    res.put("error", e.getMessage() != null ? e.getMessage() : "Erreur lors de l'export.");
                } catch (Exception ignored) {
                    // Ignore JSON error
                }
                return res.toString();
            }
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

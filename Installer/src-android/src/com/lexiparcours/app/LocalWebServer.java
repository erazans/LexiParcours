package com.lexiparcours.app;

import android.content.res.AssetManager;

import java.io.BufferedReader;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.URL;
import java.net.URLDecoder;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;

public class LocalWebServer {

    private static final int PREFERRED_PORT = 45124;

    private final AssetManager assets;
    private ServerSocket serverSocket;
    private volatile boolean running;
    private int port;

    public LocalWebServer(AssetManager assets) {
        this.assets = assets;
    }

    public int start() throws IOException {
        try {
            serverSocket = new ServerSocket(
                    PREFERRED_PORT, 50, InetAddress.getByName("127.0.0.1"));
        } catch (IOException ignored) {
            serverSocket = new ServerSocket(
                    0, 50, InetAddress.getByName("127.0.0.1"));
        }
        port = serverSocket.getLocalPort();
        running = true;

        Thread acceptThread = new Thread(new Runnable() {
            @Override
            public void run() {
                while (running) {
                    try {
                        final Socket client = serverSocket.accept();
                        new Thread(new Runnable() {
                            @Override
                            public void run() {
                                handleClient(client);
                            }
                        }).start();
                    } catch (IOException e) {
                        if (!running) break;
                    }
                }
            }
        }, "LexiParcours-HTTP");
        acceptThread.setDaemon(true);
        acceptThread.start();
        return port;
    }

    public void stop() {
        running = false;
        if (serverSocket != null) {
            try {
                serverSocket.close();
            } catch (IOException ignored) {
            }
            serverSocket = null;
        }
    }

    private void handleClient(Socket client) {
        try {
            client.setSoTimeout(5000);
            BufferedReader reader = new BufferedReader(
                    new InputStreamReader(client.getInputStream(), StandardCharsets.UTF_8));
            String requestLine = reader.readLine();
            if (requestLine == null || requestLine.isEmpty()) {
                return;
            }
            String[] parts = requestLine.split(" ");
            if (parts.length < 2) {
                return;
            }

            String method = parts[0];
            String target = parts[1];
            String path = target;
            String query = "";
            int qIdx = target.indexOf('?');
            if (qIdx >= 0) {
                path = target.substring(0, qIdx);
                query = target.substring(qIdx + 1);
            }

            OutputStream out = client.getOutputStream();

            if ("/api/tts".equals(path)) {
                handleTts(query, out);
                return;
            }

            path = URLDecoder.decode(path, "UTF-8");
            if (path.contains("..")) {
                sendSimple(out, 403, "Forbidden");
                return;
            }

            String assetPath;
            if ("/".equals(path) || path.isEmpty()) {
                assetPath = "www/index.html";
            } else {
                assetPath = "www" + path;
            }

            byte[] data = readAsset(assetPath);
            if (data == null && !path.contains(".")) {
                assetPath = "www/index.html";
                data = readAsset(assetPath);
            }

            if (data == null) {
                sendSimple(out, 404, "Not Found");
                return;
            }

            String mime = guessMime(assetPath);
            String cache = assetPath.endsWith(".html")
                    ? "no-cache"
                    : "public, max-age=31536000";
            String headers = "HTTP/1.1 200 OK\r\n"
                    + "Content-Type: " + mime + "\r\n"
                    + "Cache-Control: " + cache + "\r\n"
                    + "Content-Length: " + data.length + "\r\n"
                    + "Connection: close\r\n\r\n";
            out.write(headers.getBytes(StandardCharsets.UTF_8));
            if (!"HEAD".equalsIgnoreCase(method)) {
                out.write(data);
            }
            out.flush();
        } catch (Exception ignored) {
        } finally {
            try {
                client.close();
            } catch (IOException ignored) {
            }
        }
    }

    private void handleTts(String query, OutputStream out) throws IOException {
        Map<String, String> params = parseQuery(query);
        String text = params.get("text");
        if (text == null || text.trim().isEmpty()) {
            sendSimple(out, 400, "Bad Request");
            return;
        }
        String rawLang = params.get("lang");
        String lang = "ja";
        if (rawLang != null) {
            String l = rawLang.toLowerCase();
            if (l.startsWith("fr")) lang = "fr";
            else if (l.startsWith("en")) lang = "en";
            else if (l.startsWith("es")) lang = "es";
            else if (l.startsWith("de")) lang = "de";
        }

        byte[] audio = fetchTtsBytes(text.trim(), lang);
        if (audio != null && audio.length > 200) {
            String headers = "HTTP/1.1 200 OK\r\n"
                    + "Content-Type: audio/mpeg\r\n"
                    + "Cache-Control: public, max-age=86400\r\n"
                    + "Content-Length: " + audio.length + "\r\n"
                    + "Connection: close\r\n\r\n";
            out.write(headers.getBytes(StandardCharsets.UTF_8));
            out.write(audio);
            out.flush();
        } else {
            sendSimple(out, 503, "Service Unavailable");
        }
    }

    private byte[] fetchTtsBytes(String text, String lang) {
        try {
            String encoded = URLEncoder.encode(text, "UTF-8");
            String[] urls = new String[]{
                    "https://translate.google.com/translate_tts?ie=UTF-8&tl=" + lang + "&client=tw-ob&q=" + encoded,
                    "https://translate.googleapis.com/translate_tts?ie=UTF-8&tl=" + lang + "&client=gtx&q=" + encoded
            };
            for (String u : urls) {
                HttpURLConnection conn = null;
                try {
                    conn = (HttpURLConnection) new URL(u).openConnection();
                    conn.setConnectTimeout(4000);
                    conn.setReadTimeout(5000);
                    conn.setRequestProperty("User-Agent",
                            "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36");
                    conn.setRequestProperty("Referer", "https://translate.google.com/");
                    if (conn.getResponseCode() == 200) {
                        InputStream is = conn.getInputStream();
                        ByteArrayOutputStream bos = new ByteArrayOutputStream();
                        byte[] buf = new byte[8192];
                        int n;
                        while ((n = is.read(buf)) != -1) {
                            bos.write(buf, 0, n);
                        }
                        is.close();
                        byte[] result = bos.toByteArray();
                        if (result.length > 200) return result;
                    }
                } catch (Exception ignored) {
                } finally {
                    if (conn != null) conn.disconnect();
                }
            }
        } catch (Exception ignored) {
        }
        return null;
    }

    private Map<String, String> parseQuery(String query) {
        Map<String, String> map = new HashMap<String, String>();
        if (query == null || query.isEmpty()) return map;
        String[] pairs = query.split("&");
        for (String pair : pairs) {
            int eq = pair.indexOf('=');
            if (eq > 0) {
                try {
                    String k = URLDecoder.decode(pair.substring(0, eq), "UTF-8");
                    String v = URLDecoder.decode(pair.substring(eq + 1), "UTF-8");
                    map.put(k, v);
                } catch (Exception ignored) {
                }
            }
        }
        return map;
    }

    private byte[] readAsset(String assetPath) {
        InputStream is = null;
        try {
            is = assets.open(assetPath);
            ByteArrayOutputStream bos = new ByteArrayOutputStream();
            byte[] buf = new byte[16384];
            int n;
            while ((n = is.read(buf)) != -1) {
                bos.write(buf, 0, n);
            }
            return bos.toByteArray();
        } catch (IOException e) {
            return null;
        } finally {
            if (is != null) {
                try {
                    is.close();
                } catch (IOException ignored) {
                }
            }
        }
    }

    private void sendSimple(OutputStream out, int status, String reason) throws IOException {
        String resp = "HTTP/1.1 " + status + " " + reason
                + "\r\nContent-Length: 0\r\nConnection: close\r\n\r\n";
        out.write(resp.getBytes(StandardCharsets.UTF_8));
        out.flush();
    }

    private String guessMime(String path) {
        String p = path.toLowerCase();
        if (p.endsWith(".html")) return "text/html; charset=utf-8";
        if (p.endsWith(".js") || p.endsWith(".mjs")) return "application/javascript; charset=utf-8";
        if (p.endsWith(".css")) return "text/css; charset=utf-8";
        if (p.endsWith(".json")) return "application/json; charset=utf-8";
        if (p.endsWith(".webmanifest")) return "application/manifest+json; charset=utf-8";
        if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".jpg") || p.endsWith(".jpeg")) return "image/jpeg";
        if (p.endsWith(".svg")) return "image/svg+xml";
        if (p.endsWith(".ico")) return "image/x-icon";
        if (p.endsWith(".woff2")) return "font/woff2";
        if (p.endsWith(".woff")) return "font/woff";
        return "application/octet-stream";
    }
}

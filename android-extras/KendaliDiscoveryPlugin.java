package com.kendali.remote;

import android.content.Context;
import android.net.wifi.WifiManager;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.HttpURLConnection;
import java.net.InetAddress;
import java.net.SocketTimeoutException;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.HashSet;
import java.util.Iterator;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@CapacitorPlugin(name = "KendaliDiscovery")
public class KendaliDiscoveryPlugin extends Plugin {

    private static final String SSDP_ADDR = "239.255.255.250";
    private static final int SSDP_PORT = 1900;
    private static final Pattern LOCATION_PATTERN = Pattern.compile("(?im)^LOCATION:\\s*(.+)$");
    private static final Pattern SERVER_PATTERN = Pattern.compile("(?im)^SERVER:\\s*(.+)$");
    private static final Pattern IP_PATTERN = Pattern.compile("https?://([0-9.]+)(?::([0-9]+))?");

    @PluginMethod
    public void discoverDevices(PluginCall call) {
        final int timeoutMs = Math.max(1200, Math.min(6000, call.getInt("timeoutMs", 3000)));
        new Thread(() -> {
            JSArray devices = new JSArray();
            Set<String> seenIps = new HashSet<>();
            WifiManager.MulticastLock lock = null;
            DatagramSocket socket = null;

            try {
                WifiManager wm = (WifiManager) getContext().getApplicationContext().getSystemService(Context.WIFI_SERVICE);
                if (wm != null) {
                    lock = wm.createMulticastLock("kendali_ssdp_lock");
                    lock.setReferenceCounted(false);
                    lock.acquire();
                }

                socket = new DatagramSocket();
                socket.setSoTimeout(450);

                String query = "M-SEARCH * HTTP/1.1\r\n"
                        + "HOST: 239.255.255.250:1900\r\n"
                        + "MAN: \"ssdp:discover\"\r\n"
                        + "MX: 2\r\n"
                        + "ST: ssdp:all\r\n\r\n";

                byte[] sendData = query.getBytes(StandardCharsets.UTF_8);
                InetAddress group = InetAddress.getByName(SSDP_ADDR);
                DatagramPacket sendPacket = new DatagramPacket(sendData, sendData.length, group, SSDP_PORT);
                socket.send(sendPacket);
                // Send twice to improve reliability on home Wi-Fi routers
                socket.send(sendPacket);

                long deadline = System.currentTimeMillis() + timeoutMs;
                byte[] buf = new byte[2048];

                while (System.currentTimeMillis() < deadline) {
                    try {
                        DatagramPacket receivePacket = new DatagramPacket(buf, buf.length);
                        socket.receive(receivePacket);
                        String raw = new String(receivePacket.getData(), 0, receivePacket.getLength(), StandardCharsets.UTF_8);
                        String ip = receivePacket.getAddress().getHostAddress();
                        if (ip == null || seenIps.contains(ip)) continue;

                        Matcher locM = LOCATION_PATTERN.matcher(raw);
                        String location = locM.find() ? locM.group(1).trim() : "";
                        Matcher srvM = SERVER_PATTERN.matcher(raw);
                        String server = srvM.find() ? srvM.group(1).trim() : "";
                        String lower = (raw + " " + server + " " + location).toLowerCase();

                        String kind = "http";
                        String name = "Perangkat Wi-Fi";
                        int port = 80;
                        String targetUrl = "http://" + ip;

                        if (lower.contains("samsung") || lower.contains("tizen")) {
                            kind = "samsung_ws";
                            name = "Samsung Smart TV";
                            port = 8001;
                            targetUrl = "ws://" + ip + ":8001/api/v2/channels/samsung.remote.control";
                        } else if (lower.contains("lg") || lower.contains("webos") || lower.contains("lge")) {
                            kind = "lg_ws";
                            name = "LG webOS TV";
                            port = 3000;
                            targetUrl = "ws://" + ip + ":3000";
                        } else if (lower.contains("tasmota")) {
                            kind = "tasmota";
                            name = "Tasmota IR Bridge";
                            port = 80;
                            targetUrl = "http://" + ip + "/cm";
                        } else if (lower.contains("mediarenderer") || lower.contains("dial") || lower.contains("tv") || lower.contains("chromecast")) {
                            name = "Smart TV / Media";
                            Matcher ipM = IP_PATTERN.matcher(location);
                            if (ipM.find() && ipM.group(2) != null) {
                                port = Integer.parseInt(ipM.group(2));
                                targetUrl = "http://" + ip + ":" + port;
                            }
                        } else {
                            // Skip non-media routers to keep list clean
                            continue;
                        }

                        seenIps.add(ip);
                        JSObject item = new JSObject();
                        item.put("name", name);
                        item.put("ip", ip);
                        item.put("port", port);
                        item.put("url", targetUrl);
                        item.put("kind", kind);
                        item.put("location", location);
                        devices.put(item);
                    } catch (SocketTimeoutException ignored) {
                        // Continue listening until deadline
                    }
                }
            } catch (Exception ignored) {
                // Return whatever was discovered so far
            } finally {
                if (socket != null) socket.close();
                if (lock != null && lock.isHeld()) lock.release();
            }

            JSObject result = new JSObject();
            result.put("devices", devices);
            call.resolve(result);
        }).start();
    }

    @PluginMethod
    public void httpRequest(PluginCall call) {
        final String urlStr = call.getString("url", "");
        final String method = call.getString("method", "GET");
        final String body = call.getString("body", null);
        final int timeoutMs = Math.max(800, Math.min(8000, call.getInt("timeoutMs", 3500)));
        final JSONObject headers = call.getObject("headers", new JSONObject());

        if (urlStr == null || urlStr.isEmpty()) {
            call.reject("URL kosong");
            return;
        }

        new Thread(() -> {
            HttpURLConnection conn = null;
            try {
                URL url = new URL(urlStr);
                conn = (HttpURLConnection) url.openConnection();
                conn.setRequestMethod(method);
                conn.setConnectTimeout(timeoutMs);
                conn.setReadTimeout(timeoutMs);

                if (headers != null) {
                    Iterator<String> keys = headers.keys();
                    while (keys.hasNext()) {
                        String key = keys.next();
                        conn.setRequestProperty(key, headers.optString(key));
                    }
                }

                if ("POST".equalsIgnoreCase(method) && body != null) {
                    conn.setDoOutput(true);
                    try (OutputStream os = conn.getOutputStream()) {
                        os.write(body.getBytes(StandardCharsets.UTF_8));
                    }
                }

                int status = conn.getResponseCode();
                InputStream is = status >= 400 ? conn.getErrorStream() : conn.getInputStream();
                StringBuilder sb = new StringBuilder();
                if (is != null) {
                    try (BufferedReader br = new BufferedReader(new InputStreamReader(is, StandardCharsets.UTF_8))) {
                        String line;
                        while ((line = br.readLine()) != null) {
                            sb.append(line);
                        }
                    }
                }

                JSObject res = new JSObject();
                res.put("status", status);
                res.put("body", sb.toString());
                call.resolve(res);
            } catch (Exception e) {
                call.reject(e.getMessage() != null ? e.getMessage() : "Gagal terhubung");
            } finally {
                if (conn != null) conn.disconnect();
            }
        }).start();
    }
}

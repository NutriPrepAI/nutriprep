package ai.nutriprep.steps;

import android.content.res.AssetManager;
import android.net.Uri;
import android.webkit.*;
import java.io.*;
import java.util.*;
import java.util.regex.*;

// Resolve the existing Supabase-approved origin exclusively from the signed APK.
// Missing assets fail closed. There is no network fallback for this host.
final class AppAssets extends WebViewClient {
    static final String HOST = "nutriprepai.github.io";
    static final String APP = "https://" + HOST + "/nutriprep/";
    private final AssetManager assets;
    private final Runnable steps;
    AppAssets(AssetManager assets, Runnable steps) {
        this.assets = assets;
        this.steps = steps;
    }
    static boolean trusted(Uri uri) {
        return uri != null && "https".equals(uri.getScheme()) && HOST.equals(uri.getAuthority());
    }
    @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
        if (request.isForMainFrame() && "nutriprep://steps".equals(request.getUrl().toString())) steps.run();
        return !APP.equals(request.getUrl().toString());
    }
    private WebResourceResponse error(int status,String message) {
        return new WebResourceResponse("text/plain","UTF-8",status,message,null,new ByteArrayInputStream(new byte[0]));
    }
    @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
        Uri uri = request.getUrl();
        String host = uri.getHost();
        if (!HOST.equals(host)) {
            if (!request.isForMainFrame() && "https".equals(uri.getScheme()) &&
                ("ufugramwiamgoupgnqbn.supabase.co".equals(host) || "world.openfoodfacts.org".equals(host) || "tile.openstreetmap.org".equals(host))) return null;
            return error(403,"Forbidden");
        }
        String path = uri.getPath();
        if (!trusted(uri) || path == null || !path.startsWith("/nutriprep/") || path.contains("..") ||
            !path.matches("[a-zA-Z0-9_./() -]+")) return error(404,"Not found");
        String name = path.substring("/nutriprep/".length());
        if (name.isEmpty()) name = "index.html";
        if (request.isForMainFrame() && !name.equals("index.html")) return error(403,"Forbidden");
        try {
            String mime = MimeTypeMap.getSingleton().getMimeTypeFromExtension(name.substring(name.lastIndexOf('.')+1));
            if (name.endsWith(".js")) mime = "text/javascript";
            if (name.endsWith(".woff2")) mime = "font/woff2";
            if (mime == null) mime = "application/octet-stream";
            InputStream input = assets.open("www/"+name);
            Map<String,String> headers = new HashMap<>();
            headers.put("Cache-Control","no-store");
            if ("video/mp4".equals(mime)) {
                int length = input.available(); // AssetInputStream returns the remaining asset length.
                headers.put("Accept-Ranges","bytes");
                for (Map.Entry<String,String> h : request.getRequestHeaders().entrySet()) {
                    if (!"Range".equalsIgnoreCase(h.getKey())) continue;
                    try (InputStream stream = input) {
                        Matcher m = Pattern.compile("bytes=([0-9]{1,9})-([0-9]{0,9})").matcher(h.getValue());
                        if (!m.matches()) return error(416,"Invalid range");
                        int start = Integer.parseInt(m.group(1));
                        int end = m.group(2).isEmpty() ? length-1 : Math.min(length-1,Integer.parseInt(m.group(2)));
                        if (start > end || stream.skip(start) != start) return error(416,"Invalid range");
                        byte[] bytes = new byte[end-start+1];
                        new DataInputStream(stream).readFully(bytes);
                        headers.put("Content-Length", String.valueOf(bytes.length));
                        headers.put("Content-Range","bytes "+start+"-"+end+"/"+length);
                        return new WebResourceResponse(mime,null,206,"Partial Content",headers,new ByteArrayInputStream(bytes));
                    }
                }
                headers.put("Content-Length",String.valueOf(length));
            }
            return new WebResourceResponse(mime,mime.startsWith("text/")?"UTF-8":null,200,"OK",headers,input);
        } catch (IOException e) { return error(404,"Not found"); }
    }
}

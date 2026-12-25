package ai.nutriprep.steps;

import android.Manifest;
import android.app.Activity;
import android.content.*;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.*;
import android.provider.MediaStore;
import android.view.ViewGroup;
import android.webkit.*;
import android.widget.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import org.json.JSONObject;

public final class NutriPrepApp extends Activity {
    private static final int GPS=1, CAMERA=2, PICK=3, TAKE=4, SAVE=5, RECORD=6;
    private WebView web;
    private GeolocationPermissions.Callback gps;
    private String gpsOrigin;
    private PermissionRequest liveCamera;
    private ValueCallback<Uri[]> choose;
    private Uri capture;
    private String document;

    private boolean granted(String permission) {
        return checkSelfPermission(permission) == PackageManager.PERMISSION_GRANTED;
    }
    private boolean located() {
        return granted(Manifest.permission.ACCESS_COARSE_LOCATION) || granted(Manifest.permission.ACCESS_FINE_LOCATION);
    }
    private void message(String text) {
        Toast.makeText(this,text,Toast.LENGTH_LONG).show();
    }
    private String reading() {
        return "#np-steps="+StepWidget.count(this)+"&day="+LocalDate.now();
    }
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        CaptureProvider.clear(this);
        FrameLayout root = new FrameLayout(this);
        root.setFitsSystemWindows(true);
        root.setBackgroundColor(Color.rgb(6,14,24));
        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(6,14,24));
        root.addView(web,ViewGroup.LayoutParams.MATCH_PARENT,ViewGroup.LayoutParams.MATCH_PARENT);
        setContentView(root);
        WebSettings settings = web.getSettings();
        settings.setUserAgentString(settings.getUserAgentString()+" NutriPrep/1.3.1 (+https://nutriprepai.github.io/nutriprep/)");
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setGeolocationEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        web.setWebViewClient(new AppAssets(getAssets(), () ->
            startActivity(new Intent(this, MainActivity.class))));
        web.setWebChromeClient(new Chrome());
        web.addJavascriptInterface(new Steps(), "NutriPrepSteps");
        web.addJavascriptInterface(new Exports(), "NutriPrepFiles");
        web.loadUrl(AppAssets.APP + (getIntent().getBooleanExtra("reviewSteps",false) ? reading() : ""));
    }
    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        if (intent.getBooleanExtra("reviewSteps",false))
            web.evaluateJavascript("window.dispatchEvent(new CustomEvent('npSteps',{detail:"+JSONObject.quote(reading())+"}))",null);
    }
    @Override public void onBackPressed() {
        web.evaluateJavascript("(()=>{const d=document.querySelector('dialog[open]');if(!d)return false;d.dispatchEvent(new Event('cancel',{cancelable:true}));return true})()",
            handled -> { if (!"true".equals(handled)) moveTaskToBack(true); });
    }
    @Override protected void onPause() { web.onPause(); super.onPause(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); }
    @Override protected void onDestroy() {
        stopRecording();
        finishPicker(null);
        CaptureProvider.clear(this);
        ((ViewGroup)web.getParent()).removeView(web);
        web.destroy();
        super.onDestroy();
    }
    private final class Chrome extends WebChromeClient {
        @Override public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback callback) {
            if (!AppAssets.trusted(Uri.parse(origin)) || gps != null) {
                callback.invoke(origin,false,false);
            } else if (located()) {
                callback.invoke(origin,true,false);
            } else {
                gpsOrigin = origin;
                gps = callback;
                requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION,Manifest.permission.ACCESS_COARSE_LOCATION},GPS);
            }
        }
        @Override public void onGeolocationPermissionsHidePrompt() { gps = null; }
        @Override public void onPermissionRequest(PermissionRequest request) {
            String[] resources = request.getResources();
            if (!AppAssets.trusted(request.getOrigin()) || liveCamera != null || choose != null ||
                resources.length != 1 || !PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(resources[0])) {
                request.deny();
                return;
            }
            liveCamera = request;
            requestCamera();
        }
        @Override public void onPermissionRequestCanceled(PermissionRequest request) {
            if (liveCamera == request) liveCamera = null;
        }
        @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> result, FileChooserParams params) {
            if (choose != null || liveCamera != null) { result.onReceiveValue(null); return true; }
            choose = result;
            if (params.isCaptureEnabled()) requestCamera();
            else {
                String[] types = params.getAcceptTypes();
                pick(types.length > 0 && types[0].startsWith("image/"));
            }
            return true;
        }
    }
    private void requestCamera() {
        if (!granted(Manifest.permission.CAMERA))
            requestPermissions(new String[]{Manifest.permission.CAMERA},CAMERA);
        else cameraReady();
    }
    private void cameraReady() {
        boolean allowed = granted(Manifest.permission.CAMERA);
        if (liveCamera != null) {
            if (allowed) liveCamera.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE});
            else liveCamera.deny();
            liveCamera = null;
        } else if (choose != null) {
            if (!allowed) {
                message("Camera access is off. Allow it in Settings or choose Upload photo.");
                finishPicker(null);
                return;
            }
            try {
                capture = CaptureProvider.create(this);
                Intent take = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
                take.putExtra(MediaStore.EXTRA_OUTPUT, capture);
                take.setClipData(ClipData.newRawUri("Food photo",capture));
                take.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
                startActivityForResult(take,TAKE);
            } catch (IOException | ActivityNotFoundException | SecurityException e) {
                message("Camera unavailable. Choose an existing photo.");
                pick(true);
            }
        }
    }
    private void pick(boolean image) {
        Intent picker = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
            .setType(image ? "image/*" : "*/*");
        try { startActivityForResult(picker,PICK); }
        catch (ActivityNotFoundException e) { finishPicker(null); message("No file picker available."); }
    }
    private void finishPicker(Uri uri) {
        if (capture != null) {
            revokeUriPermission(capture,Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
            capture = null;
        }
        if (choose != null) {
            choose.onReceiveValue(uri == null ? null : new Uri[]{uri});
            choose = null;
        }
    }
    @Override public void onRequestPermissionsResult(int request,String[] names,int[] results) {
        super.onRequestPermissionsResult(request,names,results);
        if (request == GPS && gps != null) {
            gps.invoke(gpsOrigin,located(),false);
            gps = null;
        } else if (request == CAMERA) cameraReady();
        else if (request == RECORD) startRecording();
    }
    private void startRecording() {
        if (!RecordingService.starting()) return;
        if (!granted(Manifest.permission.ACCESS_FINE_LOCATION) ||
                !getSystemService(android.app.NotificationManager.class).areNotificationsEnabled() ||
                isFinishing() || isDestroyed()) {
            RecordingService.halt(true);
            return;
        }
        try { startForegroundService(new Intent(this,RecordingService.class)); }
        catch (RuntimeException e) { RecordingService.halt(true); }
    }
    private void stopRecording() {
        RecordingService.halt(false);
        stopService(new Intent(this,RecordingService.class));
    }
    private final class Steps {
        @JavascriptInterface public int count() {
            return StepService.running ? StepWidget.count(NutriPrepApp.this) : -1;
        }
        @JavascriptInterface public void begin() {
            RecordingService.begin();
            runOnUiThread(() -> {
                java.util.List<String> need = new java.util.ArrayList<>();
                if (Build.VERSION.SDK_INT >= 29 && !granted(Manifest.permission.ACTIVITY_RECOGNITION))
                    need.add(Manifest.permission.ACTIVITY_RECOGNITION);
                if (Build.VERSION.SDK_INT >= 33 && !granted(Manifest.permission.POST_NOTIFICATIONS))
                    need.add(Manifest.permission.POST_NOTIFICATIONS);
                if (!need.isEmpty()) requestPermissions(need.toArray(new String[0]), RECORD);
                else startRecording();
            });
        }
        @JavascriptInterface public String read() { return RecordingService.read(); }
        @JavascriptInterface public String stop() {
            stopRecording();
            return RecordingService.read();
        }
    }
    // Only a user-selected document can be written. No native read API or filesystem path.
    private final class Exports {
        @JavascriptInterface public void save(String name,String data) {
            if (name == null || !name.matches("nutriprep(-[0-9-]+[.]json|[.]ics)") || data == null) return;
            runOnUiThread(() -> {
                if (document != null || isFinishing()) return;
                document = data;
                Intent save = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType(name.endsWith(".ics") ? "text/calendar" : "application/json")
                    .putExtra(Intent.EXTRA_TITLE,name);
                try { startActivityForResult(save,SAVE); }
                catch (ActivityNotFoundException e) { document = null; message("No document picker available."); }
            });
        }
    }
    @Override protected void onActivityResult(int request,int result,Intent data) {
        super.onActivityResult(request,result,data);
        Uri uri = data != null && result == RESULT_OK ? data.getData() : null;
        if (uri != null && (!"content".equals(uri.getScheme()) || CaptureProvider.AUTHORITY.equals(uri.getAuthority()))) uri = null;
        if (request == TAKE) finishPicker(result == RESULT_OK ? capture : null);
        else if (request == PICK) finishPicker(uri);
        else if (request == SAVE) {
            final String content = document;
            final Uri dest = uri;
            document = null;
            if (dest == null || content == null) return;
            new Thread(() -> {
                try (OutputStream stream = getContentResolver().openOutputStream(dest,"wt")) {
                    if (stream == null) throw new IOException();
                    stream.write(content.getBytes(StandardCharsets.UTF_8));
                } catch (IOException | SecurityException e) {
                    runOnUiThread(() -> message("Could not save this file. Try another folder."));
                }
            }).start();
        }
    }
}

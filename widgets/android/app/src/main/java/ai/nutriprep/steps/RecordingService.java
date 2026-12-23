package ai.nutriprep.steps;

import android.app.*;
import android.content.*;
import android.hardware.*;
import android.location.*;
import android.os.*;
import org.json.*;
import java.time.LocalDate;

// The recording notification exists only during an explicitly started outdoor
// leg. Buffer locations in memory until the activity is visible again.
public final class RecordingService extends Service implements LocationListener, SensorEventListener {
    private static final String CHANNEL = "outdoor";
    private static final String PAUSE = "pause";
    private static String state = "paused";
    private static JSONArray points = new JSONArray();
    private static long start, duration, lastFix;
    private static int steps, baseline;
    private static boolean sensor;
    private static LocalDate day;
    private SensorManager sensors;
    private LocationManager gps;

    static synchronized void begin() {
        points = new JSONArray();
        state = "starting";
        sensor = false;
        steps = 0;
        baseline = -1;
        duration = 0;
        day = LocalDate.now();
    }

    static synchronized boolean starting() { return state.equals("starting"); }
    static synchronized void halt(boolean error) {
        if (state.equals("tracking")) duration = SystemClock.elapsedRealtime() - start;
        state = error ? "error" : "paused";
    }
    static synchronized String read() {
        long now = SystemClock.elapsedRealtime();
        long active = state.equals("tracking") ? now - start : duration;
        try {
            JSONObject frame = new JSONObject().put("state", state).put("seconds",active/1000.0)
                    .put("steps",steps).put("sensor",sensor).put("points",points)
                    .put("noSignal",state.equals("tracking") && now-lastFix > 20000);
            points = new JSONArray();
            return frame.toString();
        } catch (JSONException e) { throw new IllegalStateException(e); }
    }

    @Override public IBinder onBind(Intent intent) { return null; }
    @Override public int onStartCommand(Intent intent, int flags, int id) {
        synchronized (RecordingService.class) {
            if (intent == null || PAUSE.equals(intent.getAction()) || !starting()) {
                halt(false);
                stopSelf();
                return START_NOT_STICKY;
            }
            try {
                NotificationManager manager = getSystemService(NotificationManager.class);
                manager.createNotificationChannel(new NotificationChannel(CHANNEL, "Outdoor activity",
                        NotificationManager.IMPORTANCE_LOW));
                PendingIntent open = PendingIntent.getActivity(this, 21,
                        new Intent(this, NutriPrepApp.class), PendingIntent.FLAG_IMMUTABLE);
                PendingIntent pause = PendingIntent.getService(this, 22,
                        new Intent(this, RecordingService.class).setAction(PAUSE), PendingIntent.FLAG_IMMUTABLE);
                Notification notification = new Notification.Builder(this, CHANNEL)
                        .setContentTitle("NutriPrep is recording your route")
                        .setContentText("Tap to see distance and pace or finish.")
                        .setSmallIcon(R.drawable.steps_icon).setContentIntent(open)
                        .addAction(R.drawable.steps_icon, "Pause", pause).setOngoing(true).build();
                startForeground(22,notification);
                gps = getSystemService(LocationManager.class);
                if (!gps.isProviderEnabled(LocationManager.GPS_PROVIDER)) throw new IllegalStateException();
                start = lastFix = SystemClock.elapsedRealtime();
                state = "tracking";
                gps.requestLocationUpdates(LocationManager.GPS_PROVIDER, 1000, 0, this);
                sensors = getSystemService(SensorManager.class);
                Sensor counter = sensors.getDefaultSensor(Sensor.TYPE_STEP_COUNTER);
                if (counter != null) {
                    try { sensor = sensors.registerListener(this, counter, SensorManager.SENSOR_DELAY_NORMAL); }
                    catch (SecurityException denied) { sensor = false; }
                }
            } catch (RuntimeException e) {
                halt(true);
                stopSelf();
            }
        }
        return START_NOT_STICKY;
    }

    @Override public void onLocationChanged(Location fix) {
        synchronized (RecordingService.class) {
            if (!state.equals("tracking") || !fix.hasAccuracy()) return;
            if (!day.equals(LocalDate.now()) || points.length() >= 86400) {
                halt(false);
                stopSelf();
                return;
            }
            long when = fix.getElapsedRealtimeNanos()/1000000;
            if (when < start) return;
            try {
                points.put(new JSONArray().put(fix.getLatitude()).put(fix.getLongitude())
                        .put(fix.getAccuracy()).put(fix.getTime()).put((when-start)/1000.0));
                lastFix = when;
            } catch (JSONException ignored) {}
        }
    }
    @Override public void onSensorChanged(SensorEvent event) {
        synchronized (RecordingService.class) {
            if (!state.equals("tracking")) return;
            int count = (int) event.values[0];
            if (baseline >= 0) steps += Math.max(0, count - baseline);
            baseline = count;
        }
    }
    @Override public void onProviderDisabled(String name) { halt(true); stopSelf(); }
    @Override public void onProviderEnabled(String name) {}
    @Override public void onStatusChanged(String name, int status, Bundle extras) {}
    @Override public void onAccuracyChanged(Sensor sensor, int accuracy) {}
    @Override public void onDestroy() {
        synchronized (RecordingService.class) {
            if (state.equals("tracking")) halt(false);
        }
        if (gps != null) gps.removeUpdates(this);
        if (sensors != null) sensors.unregisterListener(this);
        super.onDestroy();
    }
}

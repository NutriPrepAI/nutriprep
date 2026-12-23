package ai.nutriprep.steps;

import android.app.*;
import android.content.*;
import android.provider.Settings;
import android.hardware.*;
import android.os.IBinder;
import java.time.LocalDate;

public class StepService extends Service implements SensorEventListener {
    // The sensor reports a cumulative count since boot. Always establish a
    // fresh baseline on start so paused intervals are never counted.
    static volatile boolean running;
    static void pause(Context c) {
        StepWidget.state(c).edit().remove("baseline").putBoolean("enabled",false).apply();
        running = false;
        c.stopService(new Intent(c,StepService.class));
    }
    private int baseline = -1;
    private SensorManager manager;
    private static final String CHANNEL = "counting";

    @Override public IBinder onBind(Intent intent) { return null; }

    @Override public int onStartCommand(Intent intent, int flags, int id) {
        SharedPreferences prefs = StepWidget.state(this);
        if ((intent != null && "pause".equals(intent.getAction())) ||
            (intent == null && !prefs.getBoolean("enabled",false))) {
            pause(this);
            return START_NOT_STICKY;
        }
        if (running) return START_STICKY;
        int boot = Settings.Global.getInt(getContentResolver(), Settings.Global.BOOT_COUNT, -1);
        if (intent == null && boot >= 0 && boot == prefs.getInt("boot",-1) &&
                LocalDate.now().toString().equals(prefs.getString("date","")))
            baseline = prefs.getInt("baseline",-1);
        prefs.edit().putInt("boot",boot).putBoolean("enabled",true).apply();
        NotificationManager nm = getSystemService(NotificationManager.class);
        nm.createNotificationChannel(new NotificationChannel(CHANNEL, "Step counting",
                NotificationManager.IMPORTANCE_LOW));
        Notification status = new Notification.Builder(this, CHANNEL)
                .setSmallIcon(R.drawable.steps_icon).setContentTitle("NutriPrep is counting steps")
                .setContentText("Tap to review your day or pause counting")
                .addAction(R.drawable.steps_icon,"Pause",PendingIntent.getService(this,12,
                        new Intent(this,StepService.class).setAction("pause"),PendingIntent.FLAG_IMMUTABLE))
                .setContentIntent(StepWidget.open(this)).setOngoing(true).build();
        try {
            startForeground(12, status);
            manager = getSystemService(SensorManager.class);
            Sensor counter = manager.getDefaultSensor(Sensor.TYPE_STEP_COUNTER);
            running = counter != null && manager.registerListener(this, counter, SensorManager.SENSOR_DELAY_NORMAL);
        } catch (SecurityException denied) {
            running = false;
        }
        if (!running) stopSelf();
        StepWidget.refresh(this);
        return running ? START_STICKY : START_NOT_STICKY;
    }

    @Override public void onSensorChanged(SensorEvent event) {
        if (!running) return;
        int reading = (int) event.values[0];
        int delta = baseline < 0 || !LocalDate.now().toString().equals(StepWidget.state(this).getString("date","")) ? 0 : Math.max(0, reading - baseline);
        baseline = reading;
        int count = Math.min(200000, StepWidget.count(this) + delta);
        StepWidget.state(this).edit().putString("date", LocalDate.now().toString())
                .putInt("baseline",reading).putInt("count", count).apply();
        StepWidget.refresh(this);
    }

    @Override public void onAccuracyChanged(Sensor sensor, int accuracy) {}
    @Override public void onDestroy() {
        running = false;
        if (manager != null) manager.unregisterListener(this);
        StepWidget.refresh(this);
        super.onDestroy();
    }
}

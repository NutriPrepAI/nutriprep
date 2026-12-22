package ai.nutriprep.steps;

import android.app.*;
import android.content.Intent;
import android.hardware.*;
import android.os.IBinder;
import java.time.LocalDate;

public class StepService extends Service implements SensorEventListener {
    // The sensor reports a cumulative count since boot. Always establish a
    // fresh baseline on start so paused intervals are never counted.
    static boolean running;
    private int baseline = -1;
    private SensorManager manager;
    private static final String CHANNEL = "counting";

    @Override public IBinder onBind(Intent intent) { return null; }

    @Override public int onStartCommand(Intent intent, int flags, int id) {
        if (running) return START_NOT_STICKY;
        NotificationManager nm = getSystemService(NotificationManager.class);
        nm.createNotificationChannel(new NotificationChannel(CHANNEL, "Step counting",
                NotificationManager.IMPORTANCE_LOW));
        Notification status = new Notification.Builder(this, CHANNEL)
                .setSmallIcon(R.drawable.steps_icon).setContentTitle("NutriPrep is counting steps")
                .setContentText("Tap to review your day or pause counting")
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
        return START_NOT_STICKY;
    }

    @Override public void onSensorChanged(SensorEvent event) {
        if (!running) return;
        int reading = (int) event.values[0];
        int delta = baseline < 0 ? 0 : Math.max(0, reading - baseline);
        baseline = reading;
        int count = Math.min(200000, StepWidget.count(this) + delta);
        StepWidget.state(this).edit().putString("date", LocalDate.now().toString())
                .putInt("count", count).apply();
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

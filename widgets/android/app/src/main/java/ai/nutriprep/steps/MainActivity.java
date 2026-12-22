package ai.nutriprep.steps;

import android.app.Activity;
import android.appwidget.AppWidgetManager;
import android.content.*;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.hardware.*;
import android.net.Uri;
import android.os.*;
import android.view.*;
import android.widget.*;
import java.time.LocalDate;
import java.text.NumberFormat;

public class MainActivity extends Activity {
    private TextView value, status;
    private LinearLayout body;
    private Button toggle, send;
    private boolean available;
    private static final String MOTION = "android.permission.ACTIVITY_RECOGNITION";

    private TextView label(String title, int size, String color) {
        TextView v = new TextView(this);
        v.setText(title); v.setTextColor(Color.parseColor(color)); v.setTextSize(size);
        v.setPadding(0, 15, 0, 15); body.addView(v);
        return v;
    }

    private Button action(String title, View.OnClickListener tap) {
        Button b = new Button(this);
        b.setText(title); b.setAllCaps(false); b.setOnClickListener(tap);
        body.addView(b, ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        return b;
    }

    private boolean granted() {
        return Build.VERSION.SDK_INT < 29 || checkSelfPermission(MOTION) == PackageManager.PERMISSION_GRANTED;
    }

    private void startSteps() {
        if (!granted()) {
            requestPermissions(Build.VERSION.SDK_INT >= 33 ?
                new String[]{MOTION, "android.permission.POST_NOTIFICATIONS"} : new String[]{MOTION}, 4);
            return;
        }
        startForegroundService(new Intent(this, StepService.class));
    }

    @Override public void onRequestPermissionsResult(int request, String[] names, int[] results) {
        super.onRequestPermissionsResult(request, names, results);
        if (request == 4 && granted()) startSteps();
        else Toast.makeText(this,"Allow physical activity in Settings to count steps.",Toast.LENGTH_LONG).show();
    }

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        ScrollView scroll = new ScrollView(this);
        scroll.setFitsSystemWindows(true);
        scroll.setBackgroundColor(Color.rgb(6, 15, 25));
        body = new LinearLayout(this); body.setOrientation(LinearLayout.VERTICAL);
        int pad = (int) (24 * getResources().getDisplayMetrics().density);
        body.setPadding(pad, pad, pad, pad);
        scroll.addView(body); setContentView(scroll);
        available = getSystemService(SensorManager.class).getDefaultSensor(Sensor.TYPE_STEP_COUNTER) != null;
        label("NutriPrep",26,"#60EEC4");
        label("Steps today",18,"#BED6E3");
        value = label("—",54,"#F4FBFF");
        status = label("",16,"#61CCFF");
        label("Counts steps from the first sensor reading after you start. A notification stays active while counting. Restart after rebooting your phone.",15,"#BED6E3");
        toggle = action("Start counting",v -> {
            if (StepService.running) stopService(new Intent(this,StepService.class));
            else startSteps();
        });
        toggle.setBackgroundTintList(android.content.res.ColorStateList.valueOf(Color.rgb(90,239,196)));
        toggle.setTextColor(Color.rgb(6, 26, 38));
        AppWidgetManager manager = AppWidgetManager.getInstance(this);
        if (manager.isRequestPinAppWidgetSupported()) {
            action("Add to Home screen",v -> {
                if(!manager.requestPinAppWidget(new ComponentName(this,StepWidget.class),null,null))
                    Toast.makeText(this,"Long-press the Home screen and choose Widgets.",Toast.LENGTH_LONG).show();
            });
        } else label("Long-press the Home screen and choose Widgets → NutriPrep Steps.",15,"#BED6E3");
        send = action("Review in NutriPrep",v -> {
            Uri link = Uri.parse(getString(R.string.nutriprep_url)).buildUpon()
                .appendQueryParameter("from","phone")
                .encodedFragment("np-steps="+StepWidget.count(this)+"&day="+LocalDate.now()).build();
            try { startActivity(new Intent(Intent.ACTION_VIEW,link)); }
            catch (ActivityNotFoundException error) {
                Toast.makeText(this,"Install a browser to open NutriPrep.",Toast.LENGTH_LONG).show();
            }
        });
        label("Your count stays on this device until you share it. Review opens the web app with today’s total. Saving replaces that day’s steps.",14,"#BED6E3");
    }
    private final Runnable update = new Runnable() {
        public void run() {
            int count = StepWidget.count(MainActivity.this);
            value.setText(NumberFormat.getIntegerInstance().format(count));
            toggle.setEnabled(available);
            send.setEnabled(count > 0);
            toggle.setText(StepService.running ? "Pause" : "Start counting");
            status.setText(!available ? "This phone has no hardware step counter." :
                StepService.running ? "Counting · Carry your phone as you walk" : "Paused");
            value.postDelayed(this,1000);
        }
    };
    @Override public void onResume() { super.onResume(); update.run(); StepWidget.refresh(this); }
    @Override public void onPause() { value.removeCallbacks(update); super.onPause(); }
}

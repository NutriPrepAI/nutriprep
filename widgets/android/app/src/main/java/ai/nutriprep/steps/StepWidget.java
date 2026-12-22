package ai.nutriprep.steps;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.widget.RemoteViews;
import java.text.NumberFormat;
import java.time.LocalDate;

public class StepWidget extends AppWidgetProvider {
    static SharedPreferences state(Context c) {
        return c.getSharedPreferences("walking", Context.MODE_PRIVATE);
    }

    static int count(Context c) {
        SharedPreferences p = state(c);
        return LocalDate.now().toString().equals(p.getString("date", "")) ? p.getInt("count", 0) : 0;
    }

    static PendingIntent open(Context c) {
        return PendingIntent.getActivity(c, 0, new Intent(c, MainActivity.class),
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    static void refresh(Context c) {
        AppWidgetManager manager = AppWidgetManager.getInstance(c);
        int[] ids = manager.getAppWidgetIds(new ComponentName(c, StepWidget.class));
        new StepWidget().onUpdate(c, manager, ids);
    }

    @Override public void onUpdate(Context c, AppWidgetManager manager, int[] ids) {
        if (ids.length == 0) return;
        RemoteViews view = new RemoteViews(c.getPackageName(), R.layout.steps);
        view.setTextViewText(R.id.count, NumberFormat.getIntegerInstance().format(count(c)));
        view.setTextViewText(R.id.state, StepService.running ? "Steps today · Live" : "Steps today · Paused");
        view.setOnClickPendingIntent(R.id.panel, open(c));
        manager.updateAppWidget(ids, view);
    }
}

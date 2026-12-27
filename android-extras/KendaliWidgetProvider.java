package com.kendali.remote;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.widget.RemoteViews;

/**
 * Native One UI Home Screen Widget for Kendali on Samsung Galaxy A15.
 * Provides quick-launch shortcuts directly into TV, AC, Widget, and Remote screens.
 */
public class KendaliWidgetProvider extends AppWidgetProvider {

    private static PendingIntent buildLaunchIntent(Context context, String query, int reqCode) {
        Intent intent = new Intent(context, MainActivity.class);
        intent.setAction(Intent.ACTION_VIEW);
        intent.setData(Uri.parse("http://localhost/" + query));
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        return PendingIntent.getActivity(
                context,
                reqCode,
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        for (int appWidgetId : appWidgetIds) {
            RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.kendali_widget);
            views.setOnClickPendingIntent(R.id.widget_title, buildLaunchIntent(context, "?tab=remote", 10));
            views.setOnClickPendingIntent(R.id.btn_widget_tv, buildLaunchIntent(context, "?device=dev-tv-tamu", 11));
            views.setOnClickPendingIntent(R.id.btn_widget_ac, buildLaunchIntent(context, "?device=dev-ac-kamar", 12));
            views.setOnClickPendingIntent(R.id.btn_widget_scene, buildLaunchIntent(context, "?tab=skenario", 13));
            views.setOnClickPendingIntent(R.id.btn_widget_all, buildLaunchIntent(context, "?tab=widget", 14));
            appWidgetManager.updateAppWidget(appWidgetId, views);
        }
    }
}

package com.dailypulse.lift

import android.Manifest
import android.app.*
import android.content.*
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import androidx.core.app.NotificationCompat
import org.json.JSONArray
import org.json.JSONObject
import java.time.*

internal fun eligible(day: LocalDate, once: String, days: Set<Int>, quota: Int, done: Set<String>): Boolean {
    val weekday = day.dayOfWeek.value - 1
    if (once.isNotEmpty() && once != day.toString()) return false
    if (days.isNotEmpty() && weekday !in days || day.toString() in done) return false
    val monday = day.minusDays(weekday.toLong())
    return quota == 0 || (0..6).count { monday.plusDays(it.toLong()).toString() in done } < quota
}

private fun JSONArray.items() = (0 until length()).map { getJSONObject(it) }
private fun JSONArray.strings() = (0 until length()).map { getString(it) }.toSet()

class HabitReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        synchronized(HabitAlarms) {
            when (intent.action) {
                "habit.done" -> HabitAlarms.complete(context, intent)
                "habit.fire" -> HabitAlarms.fire(context, intent)
            }
            HabitAlarms.schedule(context, intent.getStringExtra("id"))
        }
    }
}

internal object HabitAlarms {
    private const val channel = "daily_habits"
    private const val flags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    private fun prefs(c: Context) = c.getSharedPreferences(channel, Context.MODE_PRIVATE)
    private fun habits(c: Context) = JSONArray(prefs(c).getString("rules", "[]")).items()
    fun pending(c: Context) = JSONArray(prefs(c).getString("pending", "[]"))
    private fun manager(c: Context) = c.getSystemService(NotificationManager::class.java)
    private fun alarm(c: Context) = c.getSystemService(AlarmManager::class.java)
    private fun event(c: Context, action: String, id: String, day: String) =
        PendingIntent.getBroadcast(c, 0, Intent(c, HabitReceiver::class.java).apply {
            this.action = action
            data = Uri.Builder().scheme("habit").authority("local").appendPath(id).build()
            putExtra("id", id)
            putExtra("day", day)
        }, flags)

    @Synchronized fun sync(c: Context, rules: JSONArray, ack: Set<String>) {
        val updated = rules.items().associateBy { it.getString("id") }
        for (h in habits(c)) {
            val id = h.getString("id")
            alarm(c).cancel(event(c, "habit.fire", id, ""))
            val replacement = updated[id]
            if (replacement == null || !allowed(c, replacement, LocalDate.now())) manager(c).cancel(id, 1)
        }
        val remaining = pending(c).items().filter { it.getString("token") !in ack }
        prefs(c).edit().putString("rules", rules.toString()).putString("pending", JSONArray(remaining).toString()).apply()
        schedule(c)
    }

    private fun allowed(c: Context, h: JSONObject, day: LocalDate): Boolean {
        val done = h.getJSONArray("dates").strings() + pending(c).items()
            .filter { it.getString("id") == h.getString("id") }.map { it.getString("day") }
        val days = h.getJSONArray("weekdays").strings().map { it.toInt() }.toSet()
        return day.toString() >= h.getString("start") &&
            eligible(day, h.getString("once"), days, h.getInt("weeklyTarget"), done)
    }

    fun schedule(c: Context, only: String? = null) {
        val now = ZonedDateTime.now()
        for (h in habits(c)) {
            val id = h.getString("id")
            if (only != null && only != id) continue
            val once = h.getString("once")
            var day = maxOf(now.toLocalDate(), LocalDate.parse(h.getString("start")))
            if (once.isNotEmpty()) day = LocalDate.parse(once)
            val time = LocalTime.parse(h.getString("reminder"))
            // Search through the next full week. Future pre-completions can span more weeks.
            val limit = 14 + (h.getJSONArray("dates").length() + pending(c).length()) * 7
            for (offset in 0..limit) {
                val candidate = day.plusDays(offset.toLong())
                val at = candidate.atTime(time).atZone(now.zone)
                if (at > now && allowed(c, h, candidate)) {
                    alarm(c).setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at.toInstant().toEpochMilli(),
                        event(c, "habit.fire", id, candidate.toString()))
                    break
                }
                if (once.isNotEmpty()) break
            }
        }
    }

    fun complete(c: Context, intent: Intent) {
        val id = intent.getStringExtra("id") ?: return
        val day = intent.getStringExtra("day") ?: return
        manager(c).cancel(id, 1)
        val h = habits(c).find { it.getString("id") == id } ?: return
        if (day != LocalDate.now().toString() || !allowed(c, h, LocalDate.now())) return
        val action = JSONObject().put("id", id).put("day", day).put("token", java.util.UUID.randomUUID().toString())
        prefs(c).edit().putString("pending", pending(c).put(action).toString()).apply()
    }

    fun fire(c: Context, intent: Intent) {
        val id = intent.getStringExtra("id") ?: return
        val day = LocalDate.now()
        val h = habits(c).find { it.getString("id") == id } ?: return
        if (intent.getStringExtra("day") != day.toString() || !allowed(c, h, day)) return
        if (Build.VERSION.SDK_INT >= 33 && c.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return
        if (Build.VERSION.SDK_INT >= 26) manager(c).createNotificationChannel(
            NotificationChannel(channel, "Hábitos", NotificationManager.IMPORTANCE_DEFAULT))
        val open = PendingIntent.getActivity(c, 0, Intent(c, MainActivity::class.java), flags)
        val notification = NotificationCompat.Builder(c, channel)
            .setSmallIcon(android.R.drawable.ic_popup_reminder)
            .setContentTitle(h.getString("name")).setContentText("Tu hábito sigue pendiente.")
            .setAutoCancel(true).setContentIntent(open)
            .addAction(android.R.drawable.checkbox_on_background, "Marcar hecho", event(c, "habit.done", id, day.toString()))
            .build()
        manager(c).notify(id, 1, notification)
    }
}

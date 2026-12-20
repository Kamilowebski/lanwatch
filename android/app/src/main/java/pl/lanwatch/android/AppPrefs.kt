package pl.lanwatch.android

import android.content.Context
import android.content.SharedPreferences
import org.json.JSONArray
import org.json.JSONObject

object AppPrefs {
    lateinit var preferences: SharedPreferences
        private set
    fun init(context: Context) {
        preferences = context.getSharedPreferences("lanwatch-local", Context.MODE_PRIVATE)
    }
    fun addHistory(device: JSONObject) {
        val id = device.optString("auditUid", device.optString("id"))
        val old = JSONArray(preferences.getString("history", "[]"))
        val next = JSONArray()
        next.put(device)
        for (i in 0 until old.length()) {
            val item = old.optJSONObject(i) ?: continue
            if (item.optString("auditUid", item.optString("id")) != id && next.length() < 49) next.put(item)
        }
        preferences.edit().putString("history", next.toString()).apply()
    }
    fun history(): List<JSONObject> = readArray("history")
    fun favorites(): List<JSONObject> = readArray("favorites")
    fun isFavorite(device: JSONObject): Boolean {
        val id = device.optString("auditUid", device.optString("id"))
        return favorites().any { it.optString("auditUid", it.optString("id")) == id }
    }
    fun toggleFavorite(device: JSONObject) {
        val id = device.optString("auditUid", device.optString("id"))
        val next = JSONArray()
        var found = false
        favorites().forEach {
            if (it.optString("auditUid", it.optString("id")) == id) found = true else next.put(it)
        }
        if (!found) next.put(device)
        preferences.edit().putString("favorites", next.toString()).apply()
    }
    private fun readArray(key: String): List<JSONObject> {
        val array = JSONArray(preferences.getString(key, "[]"))
        return (0 until array.length()).mapNotNull { array.optJSONObject(it) }
    }
}

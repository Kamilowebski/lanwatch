package pl.lanwatch.android

import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import java.nio.charset.StandardCharsets
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.SecretKeySpec
import org.json.JSONObject

object QrCrypto {
    private const val KEY_ALIAS = "lanwatch.android.key-wrap.v1"
    private const val KEY_PREFIX = "LANWATCH-KEY:1:"
    private const val DATA_PREFIX = "LANWATCH:1:"

    private fun wrappingKey(): SecretKey {
        val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        (store.getKey(KEY_ALIAS, null) as? SecretKey)?.let { return it }
        val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
        generator.init(KeyGenParameterSpec.Builder(KEY_ALIAS,
            KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setKeySize(256).setRandomizedEncryptionRequired(true).build())
        return generator.generateKey()
    }

    fun importPairingQr(raw: String) {
        require(raw.startsWith(KEY_PREFIX)) { "To nie jest kod parowania LANWatch." }
        val keyBytes = Base64.decode(raw.removePrefix(KEY_PREFIX), Base64.DEFAULT)
        require(keyBytes.size == 32) { "Nieprawidłowy rozmiar klucza." }
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, wrappingKey())
        val encrypted = cipher.doFinal(keyBytes)
        val prefs = AppPrefs.preferences
        prefs.edit()
            .putString("wrapped_key", Base64.encodeToString(cipher.iv + encrypted, Base64.NO_WRAP))
            .apply()
    }

    private fun machineKey(): SecretKey {
        val packed = AppPrefs.preferences.getString("wrapped_key", null)
            ?: error("Najpierw zeskanuj kod parowania z LANWatch Desktop.")
        val bytes = Base64.decode(packed, Base64.DEFAULT)
        require(bytes.size > 28) { "Uszkodzony zapis klucza." }
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.DECRYPT_MODE, wrappingKey(), GCMParameterSpec(128, bytes.copyOfRange(0, 12)))
        return SecretKeySpec(cipher.doFinal(bytes.copyOfRange(12, bytes.size)), "AES")
    }

    fun decryptMachineQr(raw: String): JSONObject {
        require(raw.startsWith(DATA_PREFIX)) { "Nieznany format kodu QR." }
        val packed = Base64.decode(raw.removePrefix(DATA_PREFIX), Base64.DEFAULT)
        require(packed.size > 28) { "Kod QR jest niekompletny." }
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.DECRYPT_MODE, machineKey(), GCMParameterSpec(128, packed.copyOfRange(0, 12)))
        val json = String(cipher.doFinal(packed.copyOfRange(12, packed.size)), StandardCharsets.UTF_8)
        val result = JSONObject(json)
        require(result.optInt("version") == 1) { "Nieobsługiwana wersja karty maszyny." }
        return result.getJSONObject("device")
    }

    fun isPairingQr(raw: String) = raw.startsWith(KEY_PREFIX)
}

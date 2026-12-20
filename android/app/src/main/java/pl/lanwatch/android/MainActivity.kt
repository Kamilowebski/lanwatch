package pl.lanwatch.android

import android.Manifest
import android.content.pm.PackageManager
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.Preview
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.key
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import com.google.mlkit.vision.barcode.BarcodeScanning
import com.google.mlkit.vision.common.InputImage
import org.json.JSONObject
import java.util.concurrent.Executors

class MainActivity : ComponentActivity() {
    private val requestCamera = registerForActivityResult(ActivityResultContracts.RequestPermission()) { }
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        AppPrefs.init(this)
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) requestCamera.launch(Manifest.permission.CAMERA)
        setContent { LanWatchApp() }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun LanWatchApp() {
    var tab by remember { mutableStateOf(0) }
    var selected by remember { mutableStateOf<JSONObject?>(null) }
    var message by remember { mutableStateOf("Zeskanuj kartę maszyny lub kod parowania.") }
    var refresh by remember { mutableIntStateOf(0) }
    var scanToken by remember { mutableIntStateOf(0) }
    MaterialTheme(colorScheme = darkColorScheme(primary = androidx.compose.ui.graphics.Color(0xFF72C8B2))) {
        Scaffold(
            topBar = { TopAppBar(title = { Text("LANWatch") }, actions = {
                IconButton(onClick = { tab = 2 }) { Icon(Icons.Default.Settings, "Ustawienia") }
            }) },
            bottomBar = {
                NavigationBar {
                    NavigationBarItem(selected = tab == 0, onClick = { tab = 0 }, icon = { Icon(Icons.Default.QrCodeScanner, null) }, label = { Text("Skanuj") })
                    NavigationBarItem(selected = tab == 1, onClick = { tab = 1; refresh++ }, icon = { Icon(Icons.Default.History, null) }, label = { Text("Historia") })
                    NavigationBarItem(selected = tab == 2, onClick = { tab = 2; refresh++ }, icon = { Icon(Icons.Default.Star, null) }, label = { Text("Ulubione") })
                }
            }
        ) { padding ->
            Column(Modifier.fillMaxSize().padding(padding).padding(16.dp)) {
                when (tab) {
                    0 -> {
                        Text(message, style = MaterialTheme.typography.bodyMedium)
                        Spacer(Modifier.height(12.dp))
                        key(scanToken) { CameraScanner(Modifier.fillMaxWidth().weight(1f)) { value ->
                            try {
                                if (QrCrypto.isPairingQr(value)) {
                                    QrCrypto.importPairingQr(value)
                                    message = "Telefon sparowany. Teraz zeskanuj kod maszyny."
                                } else {
                                    val device = QrCrypto.decryptMachineQr(value)
                                    AppPrefs.addHistory(device)
                                    selected = device
                                    message = "Karta maszyny odczytana."
                                }
                            } catch (error: Exception) {
                                message = error.message ?: "Nie udało się odczytać kodu."
                            }
                            scanToken++
                        } }
                        selected?.let { MachineCard(it, onFavorite = { AppPrefs.toggleFavorite(it); refresh++ }) }
                    }
                    1, 2 -> {
                        val list = remember(tab, refresh) { if (tab == 1) AppPrefs.history() else AppPrefs.favorites() }
                        Text(if (tab == 1) "Ostatnio skanowane" else "Zapisane maszyny", style = MaterialTheme.typography.titleMedium)
                        Spacer(Modifier.height(8.dp))
                        LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            items(list) { device ->
                                ElevatedCard(onClick = { selected = device }) {
                                    Row(Modifier.fillMaxWidth().padding(14.dp), horizontalArrangement = Arrangement.SpaceBetween) {
                                        Column(Modifier.weight(1f)) {
                                            Text(device.optString("hostName", "Maszyna"), style = MaterialTheme.typography.titleMedium)
                                            Text(device.optString("ip", "Brak IP"), style = MaterialTheme.typography.bodySmall)
                                        }
                                        IconButton(onClick = { AppPrefs.toggleFavorite(device); refresh++ }) {
                                            Icon(if (AppPrefs.isFavorite(device)) Icons.Default.Star else Icons.Default.StarBorder, "Ulubione")
                                        }
                                    }
                                }
                            }
                        }
                        selected?.let { MachineCard(it, onFavorite = { AppPrefs.toggleFavorite(it); refresh++ }) }
                    }
                    else -> {
                        Text("Bezpieczeństwo i dane", style = MaterialTheme.typography.titleMedium)
                        Spacer(Modifier.height(12.dp))
                        Text(if (AppPrefs.preferences.contains("wrapped_key")) "Telefon jest sparowany z kluczem LANWatch." else "Brak klucza. W zakładce Skanuj zeskanuj kod parowania z Desktop.")
                        Spacer(Modifier.height(8.dp))
                        Text("Dane kart, historia i ulubione są przechowywane lokalnie. Aplikacja nie łączy się z siecią.")
                        TextButton(onClick = { AppPrefs.preferences.edit().clear().apply(); selected = null; refresh++ }) { Text("Usuń klucz i dane lokalne") }
                    }
                }
            }
        }
    }
}

@Composable
private fun MachineCard(device: JSONObject, onFavorite: () -> Unit) {
    var favorite by remember(device) { mutableStateOf(AppPrefs.isFavorite(device)) }
    ElevatedCard(Modifier.fillMaxWidth().padding(top = 12.dp)) {
        Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(5.dp)) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                Text(device.optString("hostName", "Nieznana maszyna"), style = MaterialTheme.typography.titleLarge)
                IconButton(onClick = { AppPrefs.toggleFavorite(device); favorite = AppPrefs.isFavorite(device); onFavorite() }) { Icon(if (favorite) Icons.Default.Star else Icons.Default.StarBorder, "Ulubione") }
            }
            listOf("IP" to "ip", "Kategoria" to "category", "Lokalizacja" to "location", "Grupa" to "groupName",
                "Producent" to "manufacturer", "Model" to "model", "Nr seryjny" to "serialNumber",
                "Nr inwentarzowy" to "inventoryNumber", "Nr linii" to "lineNumber", "Numerator" to "numerator",
                "Opis" to "description").forEach { (label, key) ->
                val value = device.optString(key)
                if (value.isNotBlank()) Text("$label: $value", style = MaterialTheme.typography.bodyMedium)
            }
        }
    }
}

@Composable
private fun CameraScanner(modifier: Modifier, onCode: (String) -> Unit) {
    val context = LocalContext.current
    val owner = androidx.lifecycle.compose.LocalLifecycleOwner.current
    AndroidView(modifier = modifier, factory = { ctx ->
        val previewView = PreviewView(ctx)
        val providerFuture = ProcessCameraProvider.getInstance(ctx)
        val executor = Executors.newSingleThreadExecutor()
        val scanner = BarcodeScanning.getClient()
        providerFuture.addListener({
            val provider = providerFuture.get()
            val preview = Preview.Builder().build().also { it.surfaceProvider = previewView.surfaceProvider }
            val analysis = ImageAnalysis.Builder().setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST).build()
            var handled = false
            analysis.setAnalyzer(executor) { proxy ->
                val media = proxy.image
                if (media == null || handled) { proxy.close(); return@setAnalyzer }
                val image = InputImage.fromMediaImage(media, proxy.imageInfo.rotationDegrees)
                scanner.process(image).addOnSuccessListener { codes ->
                    val value = codes.firstOrNull()?.rawValue
                    if (!value.isNullOrBlank() && !handled) { handled = true; onCode(value) }
                }.addOnCompleteListener { proxy.close() }
            }
            try {
                provider.unbindAll()
                provider.bindToLifecycle(owner, CameraSelector.DEFAULT_BACK_CAMERA, preview, analysis)
            } catch (_: Exception) { }
        }, ContextCompat.getMainExecutor(ctx))
        previewView
    })
}

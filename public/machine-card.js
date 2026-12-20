(() => {
  const $ = id => document.getElementById(id);
  const statusLabels = { online: "Online", offline: "Brak odpowiedzi", unknown: "Status nieustalony", checking: "Sprawdzanie" };
  const MASTER_KEY_STORAGE = "lanwatch-android-master-key-v1";
  let currentQrText = "";
  let currentDevice = null;

  function toBase64(bytes) {
    let binary = "";
    for (const byte of bytes) binary += String.fromCharCode(byte);
    return btoa(binary);
  }
  function fromBase64(value) {
    return Uint8Array.from(atob(value), char => char.charCodeAt(0));
  }
  function getMasterKeyBytes() {
    let value = localStorage.getItem(MASTER_KEY_STORAGE);
    if (!value) {
      const bytes = crypto.getRandomValues(new Uint8Array(32));
      value = toBase64(bytes);
      localStorage.setItem(MASTER_KEY_STORAGE, value);
    }
    const bytes = fromBase64(value);
    if (bytes.length !== 32) throw new Error("Klucz LANWatch jest nieprawidłowy. Wygeneruj go ponownie.");
    return bytes;
  }
  async function encryptDevice(device) {
    const key = await crypto.subtle.importKey("raw", getMasterKeyBytes(), { name: "AES-GCM" }, false, ["encrypt"]);
    const nonce = crypto.getRandomValues(new Uint8Array(12));
    const safeDevice = {
      auditUid: device.auditUid || String(device.id),
      hostName: device.hostName || "",
      ip: device.ip || "",
      category: device.category || "",
      location: device.location || "",
      groupName: device.groupName || "",
      description: device.description || "",
      lineNumber: device.lineNumber || "",
      numerator: device.numerator || "",
      manufacturer: device.manufacturer || "",
      model: device.model || "",
      serialNumber: device.serialNumber || "",
      inventoryNumber: device.inventoryNumber || ""
    };
    const plaintext = new TextEncoder().encode(JSON.stringify({ version: 1, device: safeDevice }));
    const encrypted = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce, tagLength: 128 }, key, plaintext));
    const packed = new Uint8Array(nonce.length + encrypted.length);
    packed.set(nonce, 0);
    packed.set(encrypted, nonce.length);
    return "LANWATCH:1:" + toBase64(packed);
  }
  function renderPairingQr() {
    const target = $("machine-card-pairing-qr");
    if (!target) return;
    target.replaceChildren();
    const pairingText = "LANWATCH-KEY:1:" + toBase64(getMasterKeyBytes());
    try {
      new QRCode(target, { text: pairingText, width: 220, height: 220, colorDark: "#10202b", colorLight: "#ffffff", correctLevel: QRCode.CorrectLevel.M });
      $("machine-card-pairing-status").textContent = "Zeskanuj ten kod w LANWatch Android. Nie udostępniaj go innym osobom.";
    } catch {
      $("machine-card-pairing-status").textContent = "Nie udało się wygenerować kodu parowania.";
    }
  }
  async function render(device) {
    currentDevice = device;
    const photo = $("machine-card-photo");
    const placeholder = $("machine-card-photo-placeholder");
    const status = device.pingDisabled ? "Ping wyłączony" : (statusLabels[device.status] || "Status nieustalony");
    $("machine-card-name").textContent = device.hostName || "Nieznana maszyna";
    $("machine-card-category").textContent = device.category || "Bez kategorii";
    $("machine-card-location").textContent = [device.location, device.groupName].filter(Boolean).join(" · ") || "Brak lokalizacji";
    const statusNode = $("machine-card-status");
    statusNode.textContent = status;
    statusNode.dataset.status = device.pingDisabled ? "disabled" : (device.status || "unknown");
    if (device.devicePhotoData) {
      photo.src = device.devicePhotoData;
      photo.hidden = false;
      placeholder.hidden = true;
    } else {
      photo.removeAttribute("src");
      photo.hidden = true;
      placeholder.hidden = false;
      placeholder.textContent = String(device.category || "LAN").slice(0, 3).toLocaleUpperCase("pl");
    }
    const target = $("machine-card-qr-code");
    target.replaceChildren();
    target.textContent = "Szyfrowanie danych…";
    try {
      currentQrText = await encryptDevice(device);
      target.replaceChildren();
      new QRCode(target, { text: currentQrText, width: 180, height: 180, colorDark: "#10202b", colorLight: "#ffffff", correctLevel: QRCode.CorrectLevel.M });
    } catch (error) {
      currentQrText = "";
      target.textContent = error?.message?.includes("code length overflow")
        ? "Za dużo danych do jednego kodu QR. Skróć opis maszyny."
        : "Nie udało się zaszyfrować danych. Sprawdź obsługę Web Crypto.";
    }
  }
  $("machine-card-print").addEventListener("click", () => window.print());
  $("machine-card-download-qr").addEventListener("click", () => {
    const target = $("machine-card-qr-code");
    const canvas = target.querySelector("canvas");
    const image = target.querySelector("img");
    let url = "";
    if (canvas) url = canvas.toDataURL("image/png");
    else if (image?.src) url = image.src;
    if (!url) { $("machine-card-status").textContent = "Kod QR nie jest jeszcze gotowy"; return; }
    const link = document.createElement("a");
    link.href = url;
    link.download = "lanwatch-machine-encrypted-qr.png";
    document.body.append(link);
    link.click();
    link.remove();
  });
  $("machine-card-pairing-toggle")?.addEventListener("click", () => {
    const panel = $("machine-card-pairing-panel");
    panel.hidden = !panel.hidden;
    if (!panel.hidden) {
      try { renderPairingQr(); }
      catch (error) { $("machine-card-pairing-status").textContent = error.message || "Błąd klucza."; }
    }
  });
  window.renderMachineCard = render;

  $("device-photo").addEventListener("change", () => {
    const file = $("device-photo").files?.[0];
    const status = $("device-photo-status");
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 1536 * 1024) {
      $("device-photo").value = "";
      status.textContent = "Wybierz JPG, PNG lub WebP o rozmiarze do 1,5 MB.";
      status.dataset.state = "error";
      return;
    }
    const reader = new FileReader();
    reader.addEventListener("load", () => {
      $("device-photo-data").value = String(reader.result || "");
      status.textContent = "Zdjęcie gotowe do zapisania wraz z kartą maszyny.";
      status.dataset.state = "success";
    });
    reader.addEventListener("error", () => {
      status.textContent = "Nie udało się odczytać zdjęcia.";
      status.dataset.state = "error";
    });
    reader.readAsDataURL(file);
  });
})();

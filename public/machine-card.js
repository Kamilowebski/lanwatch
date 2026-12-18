(() => {
  const $ = id => document.getElementById(id);
  const statusLabels = { online: "Online", offline: "Brak odpowiedzi", unknown: "Status nieustalony", checking: "Sprawdzanie" };
  let currentQrText = "";
  function render(device) {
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
    const uid = device.auditUid || String(device.id);
    currentQrText = ["LANWATCH", "ID:" + uid, "HOST:" + (device.hostName || ""), "IP:" + (device.ip || "brak")].join("|");
    const target = $("machine-card-qr-code");
    target.replaceChildren();
    if (typeof QRCode === "function") {
      try { new QRCode(target, { text: currentQrText, width: 132, height: 132, colorDark: "#10202b", colorLight: "#ffffff", correctLevel: QRCode.CorrectLevel.M }); }
      catch { target.textContent = "Nie udało się wygenerować QR"; }
    } else target.textContent = "Generator QR niedostępny";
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
    link.download = "lanwatch-qr.png";
    document.body.append(link);
    link.click();
    link.remove();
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

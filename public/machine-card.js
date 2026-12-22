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
  function printRoot() {
    let root = document.getElementById("lanwatch-print-root");
    if (!root) { root = document.createElement("main"); root.id = "lanwatch-print-root"; document.body.append(root); }
    root.replaceChildren();
    return root;
  }
  function startLanwatchPrint() {
    document.body.classList.add("lanwatch-printing");
    const cleanup = () => {
      document.body.classList.remove("lanwatch-printing");
      window.removeEventListener("afterprint", cleanup);
    };
    window.addEventListener("afterprint", cleanup, { once: true });
    window.print();
    // Some embedded Chromium builds do not dispatch afterprint reliably.
    window.setTimeout(cleanup, 1500);
  }
  function addPrintField(parent, label, value) {
    if (value == null || String(value).trim() === "") return;
    const item = document.createElement("div"); item.className = "lw-print-field";
    const term = document.createElement("span"); term.textContent = label;
    const data = document.createElement("strong"); data.textContent = String(value);
    item.append(term, data); parent.append(item);
  }
  function printMachineCard(device) {
    const root = printRoot();
    const heading = document.createElement("header"); heading.className = "lw-print-heading";
    const brand = document.createElement("span"); brand.textContent = "LANWATCH · KARTA MASZYNY";
    const name = document.createElement("h1"); name.textContent = device.hostName || "Maszyna";
    heading.append(brand, name); root.append(heading);
    const fields = document.createElement("section"); fields.className = "lw-print-fields";
    const values = [["Adres IP",device.ip],["Typ",device.category],["Lokalizacja",device.location],["Grupa",device.groupName],["Nr linii",device.lineNumber],["Numerator",device.numerator],["Producent",device.manufacturer],["Model",device.model],["Numer seryjny",device.serialNumber],["Nr inwentarzowy",device.inventoryNumber],["Opis",device.description],["Tagi",(device.tags||[]).join(", ")]];
    values.forEach(([label,value])=>addPrintField(fields,label,value));
    root.append(fields);
    if (device.devicePhotoData) { const photo=document.createElement("img"); photo.className="lw-print-photo"; photo.src=device.devicePhotoData; photo.alt="Zdjęcie maszyny"; root.append(photo); }
    const qr = document.querySelector("#machine-card-qr-code canvas, #machine-card-qr-code img");
    if (qr) { const image=document.createElement("img"); image.className="lw-print-qr"; image.src=qr.tagName==="CANVAS"?qr.toDataURL("image/png"):qr.src; image.alt="Zaszyfrowany kod QR"; root.append(image); }
    startLanwatchPrint();
  }
  function printGroupCard(group) {
    const root = printRoot();
    const heading=document.createElement("header"); heading.className="lw-print-heading";
    const brand=document.createElement("span"); brand.textContent="LANWATCH · KARTA GRUPY";
    const name=document.createElement("h1"); name.textContent=group.relatedName || group.groupName || "Grupa";
    const count=document.createElement("p"); count.textContent=group.devices.length+" maszyn";
    heading.append(brand,name,count); root.append(heading);
    const table=document.createElement("table"); table.className="lw-print-group-table";
    const thead=document.createElement("thead"), hr=document.createElement("tr");
    ["Nazwa","Adres IP","Typ","Lokalizacja","Producent / model","Nr seryjny"].forEach(label=>{const th=document.createElement("th");th.textContent=label;hr.append(th);});
    thead.append(hr); table.append(thead);
    const tbody=document.createElement("tbody");
    group.devices.forEach(device=>{const tr=document.createElement("tr");[device.hostName,device.ip,device.category,device.location,[device.manufacturer,device.model].filter(Boolean).join(" / "),device.serialNumber].forEach(value=>{const td=document.createElement("td");td.textContent=value||"";tr.append(td);});tbody.append(tr);});
    table.append(tbody); root.append(table); startLanwatchPrint();
  }
  let currentGroupCard = null;
  function openGroupCard(group) {
    currentGroupCard = { ...group, devices: [...(group.devices || [])] };
    const title = group.relatedName || group.groupName || "Grupa";
    $("lanwatch-group-card-title").textContent = "Karta grupy";
    $("lanwatch-group-card-name").textContent = title;
    $("lanwatch-group-card-count").textContent = currentGroupCard.devices.length + " maszyn w grupie";
    $("lanwatch-group-card-total").textContent = currentGroupCard.devices.length + " urządzeń";
    const rows = $("lanwatch-group-card-rows");
    rows.replaceChildren();
    currentGroupCard.devices.forEach(device => {
      const row = document.createElement("tr");
      [device.hostName,device.ip,device.category,device.location,[device.manufacturer,device.model].filter(Boolean).join(" / "),device.serialNumber].forEach(value => {
        const cell = document.createElement("td");
        cell.textContent = value || "—";
        row.append(cell);
      });
      rows.append(row);
    });
    const dialog = $("lanwatch-group-card-dialog");
    // Keep the preview at document level. This prevents a malformed/embedded
    // parent view (for example the scanner panel) from affecting its layout.
    if (dialog.parentElement !== document.body) document.body.appendChild(dialog);
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
  }
  window.openLanwatchGroupCard = openGroupCard;
  $("lanwatch-group-card-print").addEventListener("click", () => {
    if (currentGroupCard) printGroupCard(currentGroupCard);
  });
  $("machine-card-print").addEventListener("click", () => { if (currentDevice) printMachineCard(currentDevice); });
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

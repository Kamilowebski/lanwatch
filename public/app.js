const elements = {
  categories: document.getElementById("device-category"),
  categoryForm: document.getElementById("category-form"),
  categoryList: document.getElementById("category-list"),
  categoryName: document.getElementById("category-name"),
  dependencyCount: document.getElementById("dependency-count"),
  dependencyCreateField: document.getElementById("dependency-create-field"),
  dependencyDialog: document.getElementById("dependency-dialog"),
  dependencyDialogTitle: document.getElementById("dependency-dialog-title"),
  dependencyOptions: document.getElementById("dependency-options"),
  dependencySearch: document.getElementById("dependency-search"),
  dependencyManagerSearch: document.getElementById("dependency-manager-search"),
  dependencyCurrentList: document.getElementById("dependency-current-list"),
  dependencyCandidateList: document.getElementById("dependency-candidate-list"),
  dependencyManagerCount: document.getElementById("dependency-manager-count"),
  saveDependencies: document.getElementById("save-dependencies"),
  deviceIp: document.getElementById("device-ip"),
  deviceHostName: document.getElementById("host-name"),
  deviceDialog: document.getElementById("device-dialog"),
  deviceForm: document.getElementById("device-form"),
  deviceList: document.getElementById("device-list"),
  deviceIpFeedback: document.getElementById("device-ip-feedback"),
  deviceDetailsDialog: document.getElementById("device-details-dialog"),
  deviceDetailsList: document.getElementById("device-details-list"),
  deviceDetailsTitle: document.getElementById("device-details-title"),
  editDeviceFromDetails: document.getElementById("edit-device-from-details"),
  manageDependenciesFromDetails: document.getElementById("manage-dependencies-from-details"),
  emptyState: document.getElementById("empty-state"),
  filterCategory: document.getElementById("filter-category"),
  filterLocation: document.getElementById("filter-location"),
  filterStatus: document.getElementById("filter-status"),
  locationForm: document.getElementById("location-form"),
  locationList: document.getElementById("location-list"),
  locationName: document.getElementById("location-name"),
  locations: document.getElementById("device-location"),
  monitorList: document.getElementById("monitor-list"),
  monitorCount: document.getElementById("monitor-count"),
  notifications: document.getElementById("notifications"),
  pingVisibleDevices: document.getElementById("ping-visible-devices"),
  pageIndicator: document.getElementById("page-indicator"),
  pageSize: document.getElementById("page-size-setting"),
  saveDevice: document.getElementById("save-device"),
  previousPage: document.getElementById("previous-page"),
  nextPage: document.getElementById("next-page"),
  search: document.getElementById("device-search"),
  sshUser: document.getElementById("ssh-user-setting"),
  sshSettingsForm: document.getElementById("ssh-settings-form"),
  hostNameFeedback: document.getElementById("host-name-feedback"),
};

const namedItemConfig = {
  category: {
    endpoint: "categories",
    form: elements.categoryForm,
    input: elements.categoryName,
    list: elements.categoryList,
    saveButton: document.getElementById("save-category"),
    cancelButton: document.getElementById("cancel-category-edit"),
    label: "kategorii",
    labelCapitalized: "Kategoria",
  },
  location: {
    endpoint: "locations",
    form: elements.locationForm,
    input: elements.locationName,
    list: elements.locationList,
    saveButton: document.getElementById("save-location"),
    cancelButton: document.getElementById("cancel-location-edit"),
    label: "lokalizacji",
    labelCapitalized: "Lokalizacja",
  },
};

let devices = [];
let categories = [];
let locations = [];

let sshUser = "";
let deviceActionSettings = { byCategory: {} };
const availableDeviceActions = [
  { id: "www", label: "WWW", description: "Otwiera panel urządzenia pod adresem IPv4." },
  { id: "tigervnc", label: "TigerVNC", description: "Uruchamia klienta VNC bezpośrednio." },
  { id: "tunnel-vnc", label: "TunelVNC", description: "Tworzy tunel SSH i uruchamia TigerVNC (terminale)." },
  { id: "ssh", label: "SSH", description: "Otwiera osobne okno PowerShell z połączeniem SSH." },
];
function defaultDeviceActions(category) {
  const name = String(category || "").toLocaleLowerCase("pl");
  if (name.includes("terminal")) return ["tunnel-vnc"];
  if (name.includes("drukark") || name.includes("printer")) return ["www"];
  return ["tigervnc"];
}
function configuredDeviceActions(device) {
  const configured = deviceActionSettings.byCategory?.[String(device.categoryId)];
  return Array.isArray(configured) ? configured : defaultDeviceActions(device.category);
}
async function saveCategorySshUser(category,username){
  const status=document.getElementById("device-actions-status"), next={...(deviceActionSettings.sshUsersByCategory||{})};
  const value=String(username||"").trim();
  if(value)next[String(category.id)]=value;else delete next[String(category.id)];
  status.textContent="Zapisywanie nazwy SSH…";
  try{
    deviceActionSettings=await api("/api/device-actions/settings",{method:"PUT",body:JSON.stringify({byCategory:deviceActionSettings.byCategory||{},sshUsersByCategory:next})});
    status.textContent=value?"Zapisano nazwę użytkownika SSH dla kategorii.":"Usunięto nadpisanie. Będzie używana globalna nazwa SSH.";
    renderDeviceActionSettings();
  }catch(error){status.textContent=error.message;}
}
function renderDeviceActionSettings() {
  const categorySelect=document.getElementById("device-actions-category"), currentList=document.getElementById("device-actions-current");
  const availableSelect=document.getElementById("device-actions-available"), addButton=document.getElementById("device-actions-add");
  const status=document.getElementById("device-actions-status");
  const sshUserInput=document.getElementById("device-actions-ssh-user"), sshUserSave=document.getElementById("device-actions-ssh-save");
  if(!categorySelect||!currentList||!availableSelect||!addButton)return;
  categorySelect.onchange=renderDeviceActionSettings;
  const previous=categorySelect.value;
  categorySelect.replaceChildren(...categories.map(category=>new Option(category.name,String(category.id))));
  if(categories.some(category=>String(category.id)===previous))categorySelect.value=previous;
  const category=categories.find(item=>String(item.id)===categorySelect.value)||categories[0];
  currentList.replaceChildren();availableSelect.replaceChildren();
  if(!category){currentList.textContent="Najpierw dodaj kategorię maszyn.";addButton.disabled=true;return;}
  if(sshUserInput){
    sshUserInput.value=deviceActionSettings.sshUsersByCategory?.[String(category.id)]||"";
    sshUserInput.placeholder=sshUser ? `Domyślnie: ${sshUser}` : "Brak globalnej nazwy użytkownika SSH";
    sshUserSave.onclick=()=>saveCategorySshUser(category,sshUserInput.value);
  }
  const assigned=configuredDeviceActions({categoryId:category.id,category:category.name});
  const unassigned=availableDeviceActions.filter(action=>!assigned.includes(action.id));
  for(const actionId of assigned){
    const action=availableDeviceActions.find(item=>item.id===actionId);if(!action)continue;
    const row=document.createElement("div");row.className="device-action-setting-row";
    const details=document.createElement("span"),name=document.createElement("strong"),description=document.createElement("small");
    name.textContent=action.label;description.textContent=action.description;details.append(name,description);
    const remove=document.createElement("button");remove.type="button";remove.className="btn btn-sm btn-outline-danger";remove.textContent="Usuń";
    remove.addEventListener("click",()=>changeCategoryActions(category,assigned.filter(id=>id!==action.id)));
    row.append(details,remove);currentList.append(row);
  }
  if(!assigned.length)currentList.textContent="Brak przycisków dla tej kategorii.";
  availableSelect.add(new Option(unassigned.length?"Wybierz przycisk…":"Wszystkie przyciski dodane",""));
  for(const action of unassigned)availableSelect.add(new Option(action.label,action.id));
  addButton.disabled=!unassigned.length;
  addButton.onclick=()=>{if(availableSelect.value)changeCategoryActions(category,[...assigned,availableSelect.value]);};
  if(status&&!status.textContent)status.textContent="Zmiany zapisują się automatycznie.";
}
async function changeCategoryActions(category,actions){
  const status=document.getElementById("device-actions-status"),next={};
  for(const item of categories){const id=String(item.id);next[id]=id===String(category.id)?actions:(Array.isArray(deviceActionSettings.byCategory?.[id])?deviceActionSettings.byCategory[id]:defaultDeviceActions(item.name));}
  status.textContent="Zapisywanie…";
  try{deviceActionSettings=await api("/api/device-actions/settings",{method:"PUT",body:JSON.stringify({byCategory:next,sshUsersByCategory:deviceActionSettings.sshUsersByCategory||{}})});status.textContent="Zapisano konfigurację przycisków.";renderDeviceActionSettings();renderDevices();}
  catch(error){status.textContent=error.message;}
}
let sshSettingsDirty = false;
let refreshVersion = 0;
let metadataRefreshedAt = 0;
let onlineTtlMs = 300000;
let lastSuccessfulRefresh = null;
function setConnectionState(state) {
  const indicator = document.getElementById("connection-indicator");
  if (!indicator) return;
  indicator.dataset.state = state;
  document.getElementById("connection-label").textContent = {
    connected: "Połączono", waiting: "Czekam na serwer", disconnected: "Utracono połączenie",
  }[state];
  document.getElementById("connection-time").textContent = lastSuccessfulRefresh
    ? `Odświeżono: ${lastSuccessfulRefresh.toLocaleTimeString("pl-PL")}` : "Brak udanego odświeżenia";
}
const editingIds = { category: null, location: null };
const allowedPageSizes = [10, 20, 50, 100];
function readPreference(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function savePreference(key, value) {
  try { localStorage.setItem(key, value); } catch { /* Preferences are optional. */ }
}
const savedPageSize = Number(readPreference("lanwatch-page-size"));
let pageSize = allowedPageSizes.includes(savedPageSize) ? savedPageSize : 20;
let savedInventoryView = {};
try { savedInventoryView = JSON.parse(readPreference("lanwatch-inventory-view") || "{}") || {}; } catch {}
let currentPage = Number.isSafeInteger(savedInventoryView.page) && savedInventoryView.page > 0 ? savedInventoryView.page : 1;
let categoryFilter = typeof savedInventoryView.category === "string" ? savedInventoryView.category : "";
let locationFilter = typeof savedInventoryView.location === "string" ? savedInventoryView.location : "";
let statusFilter = ["online","offline","unknown"].includes(savedInventoryView.status) ? savedInventoryView.status : "";
let quickFilter = ["offline","monitored","favorites"].includes(savedInventoryView.quick) ? savedInventoryView.quick : "all";
elements.search.value = typeof savedInventoryView.query === "string" ? savedInventoryView.query : "";
elements.filterStatus.value = statusFilter;
if(typeof savedInventoryView.tag==='string' && savedInventoryView.tag.length<=40 && savedInventoryView.tag){const select=document.getElementById('inventory-tag-filter');select.add(new Option(savedInventoryView.tag,savedInventoryView.tag));select.value=savedInventoryView.tag;}

let dependencyCurrentDeviceId = null;
let selectedDependencyIds = new Set();
let dependencyEditorDeviceId = null;
let stagedDependencyIds = new Set();
let statusExpiryTimer = null;
const pendingSingleRowPings = new Set();
const pendingGroupChecks = new Set();
const groupCheckSummaries = new Map();
const expandedGroups = new Set(Array.isArray(savedInventoryView.expanded) ? savedInventoryView.expanded.filter(value => typeof value === "string").slice(0,500) : []);
const knownMonitorStatuses = new Map();
const pendingMonitorUpdates = new Set();
const monitorNoteDrafts = new Map();
const monitorNoteEditing = new Set();
const pendingNoteSaves = new Set();
let offlineFirst = readPreference("lanwatch-monitor-offline-first") === "true";
let hasLoadedMonitorStatuses = false;
let visiblePageDeviceIds = [];

async function api(url, options = {}) {
  const { timeoutMs = 15000, ...fetchOptions } = options;
  const requestId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2,10)}`;
  const started = performance.now();
  let status;
  const report = (event, details, level) => window.lanwatchDiagnostics?.report(event,
    {requestId,url,method:options.method || "GET",durationMs:Math.round(performance.now()-started),...details},level);
  const slowTimer = window.setTimeout(()=>report("api.waiting",{},"warn"),8000);
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      ...fetchOptions,
      signal: controller.signal,
      headers: {
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...options.headers,
        "X-Request-ID": requestId,
      },
    });
    status = response.status;
    const result = response.status === 204 ? null : await response.json();
    if (!response.ok) { const error = new Error(result?.error || "Nie udało się wykonać operacji."); error.status = response.status; throw error; }
    return result;
  } catch (error) {
    const expectedTunnelPoll = status === 409 && url.endsWith("/tigervnc");
    if (!expectedTunnelPoll) {
      const level = Number.isInteger(status) && status >= 400 && status < 500 ? "warn" : "error";
      report(controller.signal.aborted ? "api.timeout" : "api.error",{status,message:error.message,stack:error.stack},level);
    }
    if (controller.signal.aborted) {
      throw new Error("Serwer nie odpowiedział w wyznaczonym czasie. Sprawdź, czy aplikacja działa w PowerShell. Przed ponownym zapisem odśwież listę — zapis mógł już dojść do skutku.");
    }
    throw error;
  } finally {
    window.clearTimeout(timer);
    window.clearTimeout(slowTimer);
  }
}

function notify(message, type = "success") {
  const alert = document.createElement("div");
  alert.className = `alert alert-${type} notification`;
  alert.setAttribute("role", "alert");
  alert.textContent = message;
  const dialog = [...document.querySelectorAll("dialog[open]")].pop();
  if (dialog) {
    let messages = dialog.querySelector(".dialog-notifications");
    if (!messages) {
      messages = document.createElement("div");
      messages.className = "dialog-notifications";
      messages.setAttribute("aria-live", "polite");
      dialog.querySelector(".dialog-header").after(messages);
    }
    messages.append(alert);
  } else elements.notifications.append(alert);
  window.setTimeout(() => alert.remove(), 4500);
}

function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  savePreference("lanwatch-theme", theme);
  const setting = document.getElementById("settings-theme");
  if (setting) setting.value = theme;
  document.getElementById("theme-label").textContent =
    theme === "dark" ? "Jasny motyw" : "Ciemny motyw";
}

function renderSelect(select, items, selectedValue, itemLabel) {
  select.replaceChildren();
  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.disabled = true;
  placeholder.textContent = items.length
    ? `Wybierz ${itemLabel}`
    : `Dodaj ${itemLabel} w Ustawieniach`;
  select.append(placeholder);

  for (const item of items) {
    const option = document.createElement("option");
    option.value = item.value;
    option.textContent = item.name;
    select.append(option);
  }
  select.value = selectedValue || "";
}

function renderFilterSelect(select, items, label, selectedValue) {
  select.replaceChildren();
  const allOption = document.createElement("option");
  allOption.value = "";
  allOption.textContent = `Wszystkie ${label}`;
  select.append(allOption);
  for (const item of items) {
    const option = document.createElement("option");
    option.value = item.value;
    option.textContent = item.name;
    select.append(option);
  }
  select.value = selectedValue || "";
}

function renderNamedItems(type, items) {
  const config = namedItemConfig[type];
  config.list.replaceChildren();
  if (!items.length) {
    const empty = document.createElement("p");
    empty.className = "settings-empty";
    empty.textContent = `Nie dodano jeszcze ${config.label}.`;
    config.list.append(empty);
    return;
  }

  for (const item of items) {
    const row = document.createElement("div");
    row.className = "category-row";
    const name = document.createElement("span");
    name.className = "category-name";
    const usage = devices.filter(device => type === "category" ? device.categoryId === item.id : device.location.toLocaleLowerCase("pl") === item.name.toLocaleLowerCase("pl")).length;
    name.textContent = item.name;
    const usageLabel = document.createElement("small");
    usageLabel.className = "named-item-usage";
    usageLabel.textContent = `Przypisane maszyny: ${usage}`;
    const info = document.createElement("div"); info.className = "named-item-info";
    info.append(name, usageLabel);
    const actions = document.createElement("div");
    actions.className = "category-actions";
    const edit = document.createElement("button");
    edit.className = "btn btn-sm btn-outline-secondary";
    edit.type = "button";
    edit.textContent = "Edytuj";
    edit.addEventListener("click", () => startNamedItemEdit(type, item));
    const remove = document.createElement("button");
    remove.className = "btn btn-sm btn-outline-danger";
    remove.type = "button";
    remove.textContent = "Usuń";
    remove.addEventListener("click", () => removeNamedItem(type, item));
    if (usage) {
      remove.disabled = true;
      remove.title = `Najpierw zmień przypisanie ${usage} maszyn.`;
      usageLabel.textContent += " · usunięcie wymaga zmiany przypisań";
    }
    actions.append(edit, remove);
    row.append(info, actions);
    config.list.append(row);
  }
}

function renderSettings() {
  const preserveFormSelection = elements.deviceDialog.open;
  renderSelect(
    elements.categories,
    categories.map((category) => ({ value: category.id, name: category.name })),
    preserveFormSelection ? elements.categories.value : "",
    "kategorię",
  );
  renderSelect(
    elements.locations,
    locations.map((location) => ({ value: location.name, name: location.name })),
    preserveFormSelection ? elements.locations.value : "",
    "lokalizację",
  );
  renderNamedItems("category", categories);
  renderNamedItems("location", locations);
  renderDeviceActionSettings();
  if (!categories.some((category) => String(category.id) === categoryFilter)) categoryFilter = "";
  if (!locations.some((location) => location.name === locationFilter)) locationFilter = "";
  renderFilterSelect(
    elements.filterCategory,
    categories.map((category) => ({ value: String(category.id), name: category.name })),
    "typy",
    categoryFilter,
  );
  renderFilterSelect(
    elements.filterLocation,
    locations.map((location) => ({ value: location.name, name: location.name })),
    "lokalizacje",
    locationFilter,
  );
  elements.pageSize.value = String(pageSize);
  if (!sshSettingsDirty && document.activeElement !== elements.sshUser) elements.sshUser.value = sshUser;
}

function renderDependencies(selectedIds = [], currentDeviceId = null) {
  selectedDependencyIds = new Set(selectedIds.map(Number));
  dependencyCurrentDeviceId = currentDeviceId;
  elements.dependencySearch.value = "";
  renderDependencyOptions();
}

function renderDependencyOptions() {
  const query = elements.dependencySearch.value.trim().toLocaleLowerCase("pl");
  const availableDevices = devices.filter((device) => device.id !== dependencyCurrentDeviceId);
  const matchingDevices = availableDevices.filter((device) => containsQuery(
    [device.hostName, device.groupName, device.ip,device.temporaryIp, device.location, device.category],
    query,
  ));
  elements.dependencyOptions.replaceChildren();

  if (!availableDevices.length) {
    const empty = document.createElement("p");
    empty.className = "dependency-empty";
    empty.textContent = "Najpierw dodaj inne maszyny.";
    elements.dependencyOptions.append(empty);
  } else if (!matchingDevices.length) {
    const empty = document.createElement("p");
    empty.className = "dependency-empty";
    empty.textContent = "Nie znaleziono pasujących maszyn.";
    elements.dependencyOptions.append(empty);
  } else {
    for (const device of matchingDevices) {
      const option = document.createElement("label");
      option.className = "dependency-option";
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.value = String(device.id);
      checkbox.checked = selectedDependencyIds.has(device.id);
      checkbox.addEventListener("change", () => {
        if (checkbox.checked) selectedDependencyIds.add(device.id);
        else selectedDependencyIds.delete(device.id);
        renderDependencyCount();
      });

      const details = document.createElement("span");
      details.className = "dependency-option-details";
      const host = document.createElement("span");
      host.className = "dependency-option-host";
      host.textContent = device.hostName;
      const meta = document.createElement("span");
      meta.className = "dependency-option-meta";
      meta.textContent = [
        device.groupName,
        device.ip || device.temporaryIp || "bez IP",
        device.location,
      ].filter(Boolean).join(" · ");
      details.append(host, meta);
      option.append(checkbox, details);
      elements.dependencyOptions.append(option);
    }
  }
  renderDependencyCount();
}

function renderDependencyCount() {
  elements.dependencyCount.textContent = `Wybrano ${selectedDependencyIds.size}`;
}

function renderDependencyManager() {
  const devicesById = new Map(devices.map((device) => [device.id, device]));
  elements.dependencyCurrentList.replaceChildren();
  elements.dependencyCandidateList.replaceChildren();

  const currentDependencies = [...stagedDependencyIds]
    .map((id) => devicesById.get(id))
    .filter(Boolean)
    .sort((left, right) => left.hostName.localeCompare(right.hostName, "pl"));
  if (!currentDependencies.length) {
    const empty = document.createElement("p");
    empty.className = "dependency-empty";
    empty.textContent = "Nie wybrano zależności.";
    elements.dependencyCurrentList.append(empty);
  } else {
    for (const device of currentDependencies) {
      const item = document.createElement("div");
      item.className = "dependency-manager-item";
      item.setAttribute("role", "listitem");
      const name = document.createElement("span");
      name.textContent = device.hostName;
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "dependency-remove-button";
      remove.textContent = "Usuń";
      remove.setAttribute("aria-label", `Usuń zależność ${device.hostName}`);
      remove.addEventListener("click", () => {
        stagedDependencyIds.delete(device.id);
        renderDependencyManager();
      });
      item.append(name, remove);
      elements.dependencyCurrentList.append(item);
    }
  }

  const query = elements.dependencyManagerSearch.value.trim().toLocaleLowerCase("pl");
  const candidates = devices
    .filter((device) =>
      device.id !== dependencyEditorDeviceId && !stagedDependencyIds.has(device.id))
    .filter((device) => containsQuery(
      [device.hostName, device.groupName, device.ip,device.temporaryIp, device.location, device.category],
      query,
    ))
    .sort((left, right) => left.hostName.localeCompare(right.hostName, "pl"));
  if (!candidates.length) {
    const empty = document.createElement("p");
    empty.className = "dependency-empty";
    empty.textContent = query
      ? "Nie znaleziono pasujących maszyn."
      : "Nie ma innych maszyn do dodania.";
    elements.dependencyCandidateList.append(empty);
  } else {
    for (const device of candidates) {
      const item = document.createElement("div");
      item.className = "dependency-manager-item";
      item.setAttribute("role", "listitem");
      const details = document.createElement("span");
      details.className = "dependency-manager-details";
      const name = document.createElement("strong");
      name.textContent = device.hostName;
      const meta = document.createElement("small");
      meta.textContent = [
        device.groupName,
        device.ip || device.temporaryIp || "bez IP",
        device.location,
      ].filter(Boolean).join(" · ");
      details.append(name, meta);
      const add = document.createElement("button");
      add.type = "button";
      add.className = "dependency-add-button";
      add.textContent = "Dodaj";
      add.setAttribute("aria-label", `Dodaj zależność ${device.hostName}`);
      add.addEventListener("click", () => {
        stagedDependencyIds.add(device.id);
        renderDependencyManager();
      });
      item.append(details, add);
      elements.dependencyCandidateList.append(item);
    }
  }

  elements.dependencyManagerCount.textContent = stagedDependencyIds.size === 1
    ? "1 zależność po zapisaniu"
    : `${stagedDependencyIds.size} zależności po zapisaniu`;
}

function openDependencyManager(device) {
  dependencyEditorDeviceId = device.id;
  stagedDependencyIds = new Set(device.dependencyIds.map(Number));
  elements.dependencyDialogTitle.textContent = device.hostName;
  elements.dependencyManagerSearch.value = "";
  renderDependencyManager();
  if (elements.deviceDetailsDialog.open) elements.deviceDetailsDialog.close();
  elements.dependencyDialog.showModal();
}

async function saveDeviceDependencies() {
  if (!dependencyEditorDeviceId || elements.saveDependencies.disabled) return;
  elements.saveDependencies.disabled = true;
  elements.saveDependencies.textContent = "Zapisywanie…";
  try {
    const updatedDevice = await api(
      `/api/devices/${dependencyEditorDeviceId}/dependencies`,
      {
        method: "PUT",
        body: JSON.stringify({ dependencyIds: [...stagedDependencyIds] }),
      },
    );
    devices = devices.map((device) =>
      device.id === updatedDevice.id
        ? { ...device, dependencyIds: updatedDevice.dependencyIds }
        : device,
    );
    renderDevices();
    elements.dependencyDialog.close();
    notify(`Zależności maszyny „${updatedDevice.hostName}” zostały zapisane.`);
  } catch (error) {
    notify(error.message, "danger");
  } finally {
    elements.saveDependencies.disabled = false;
    elements.saveDependencies.textContent = "Zapisz zależności";
  }
}

function containsQuery(values, query) {
  return !query || values.some((value) =>
    String(value || "").toLocaleLowerCase("pl").includes(query),
  );
}

function updateDeviceIdentifierValidation() {
  const currentId = Number(document.getElementById("device-id").value) || null;
  const hostName = elements.deviceHostName.value.trim().toLocaleLowerCase("pl");
  const ip = elements.deviceIp.value.trim().toLocaleLowerCase("pl");
  const duplicateHost = hostName && devices.some((device) =>
    device.id !== currentId &&
    device.hostName.trim().toLocaleLowerCase("pl") === hostName,
  );
  const duplicateIp = ip && devices.some((device) =>
    device.id !== currentId &&
    device.ip.trim().toLocaleLowerCase("pl") === ip,
  );
  const hostMessage = duplicateHost ? "Ta nazwa hosta jest już przypisana do innej maszyny." : "";
  const ipMessage = ip && !isValidIPv4(ip)
    ? "Podaj poprawny IPv4, np. 192.168.1.10, lub pozostaw pole puste. IPv6 nie jest obsługiwany."
    : duplicateIp ? "Ten adres IP jest już przypisany do innej maszyny." : "";
  elements.deviceHostName.setCustomValidity(hostMessage);
  elements.deviceIp.setCustomValidity(ipMessage);
  elements.deviceHostName.setAttribute("aria-invalid", String(Boolean(hostMessage)));
  elements.deviceIp.setAttribute("aria-invalid", String(Boolean(ipMessage)));
  elements.hostNameFeedback.textContent = hostMessage;
  elements.deviceIpFeedback.textContent = ipMessage;
}

function isTerminalDevice(device) {
  return device.category.toLocaleLowerCase("pl") === "terminal";
}

function scheduleStatusExpiry(ttlMs) {
  window.clearTimeout(statusExpiryTimer);
  const nextExpiry = devices
    .filter((device) => device.status === "online" && device.statusCheckedAt)
    .map((device) => Date.parse(device.statusCheckedAt) + ttlMs)
    .filter((expiry) => Number.isFinite(expiry))
    .sort((left, right) => left - right)[0];
  if (nextExpiry === undefined) return;
  statusExpiryTimer = window.setTimeout(() => {
    refresh().catch((error) => notify(error.message, "danger"));
  }, Math.max(5000, nextExpiry - Date.now() + 50));
}

function makeCell(text, className = "") {
  const cell = document.createElement("td");
  if (className) cell.className = className;
  cell.textContent = text || "—";
  return cell;
}

function groupDevices() {
  const grouped = new Map();
  for (const device of devices) {
    const groupName = (device.groupName || "").trim();
    const key = groupName
      ? `group:${groupName.toLocaleLowerCase("pl")}`
      : `device:${device.id}`;
    if (!grouped.has(key)) {
      grouped.set(key, { key, groupName, devices: [] });
    }
    grouped.get(key).devices.push(device);
  }
  return Array.from(grouped.values()).sort((left, right) =>
    (left.groupName || left.devices[0].hostName)
      .localeCompare(right.groupName || right.devices[0].hostName, "pl"),
  );
}

function matchesDeviceQuery(group, query) {
  const searchableValues = [
    group.groupName,
    ...group.devices.flatMap((device) => [
      device.hostName,
      device.groupName,
      device.ip,device.temporaryIp,
      device.location,
      device.category,
      device.lineNumber,
      ...(device.tags || []),
    ]),
  ];
  return containsQuery(searchableValues, query);
}

function searchRelatedGroups(query) {
  const groups = groupDevices();
  if (!query) return groups;

  const groupsByDeviceId = new Map();
  const groupsByKey = new Map(groups.map((group) => [group.key, group]));
  const neighbors = new Map(groups.map((group) => [group.key, new Set()]));
  for (const group of groups) {
    for (const device of group.devices) groupsByDeviceId.set(device.id, group);
  }
  for (const device of devices) {
    const source = groupsByDeviceId.get(device.id);
    for (const dependencyId of device.dependencyIds) {
      const target = groupsByDeviceId.get(dependencyId);
      if (source && target && source.key !== target.key) {
        neighbors.get(source.key).add(target.key);
        neighbors.get(target.key).add(source.key);
      }
    }
  }

  const matchingGroups = groups.filter((group) => matchesDeviceQuery(group, query));
  const matchedKeys = new Set(matchingGroups.map((group) => group.key));
  const visited = new Set();
  const results = [];
  for (const group of matchingGroups) {
    if (visited.has(group.key)) continue;
    const component = new Set();
    const pending = [group.key];
    while (pending.length) {
      const key = pending.pop();
      if (component.has(key)) continue;
      component.add(key);
      visited.add(key);
      pending.push(...neighbors.get(key));
    }
    if (component.size === 1) {
      results.push(groupsByKey.get(group.key));
      continue;
    }
    const componentGroups = groups.filter((candidate) => component.has(candidate.key));
    const names = componentGroups
      .filter((candidate) => matchedKeys.has(candidate.key))
      .map((candidate) => candidate.groupName || candidate.devices[0].hostName);
    results.push({
      key: `related:${[...component].sort().join("|")}`,
      related: true,
      relatedName: names.join(" · "),
      devices: componentGroups.flatMap((candidate) => candidate.devices),
    });
  }
  return results;
}

function quickFilterMatches(device,key) {
  return key === "all" || (key === "offline" ? !device.pingDisabled && device.status === "offline" : key === "favorites" ? device.favorite : device.monitorEnabled);
}

function matchesDeviceFilters(group) {
  return (!document.getElementById("inventory-tag-filter").value || group.devices.some(device=>(device.tags||[]).includes(document.getElementById("inventory-tag-filter").value)))
    && (!document.getElementById("inventory-problem-groups").checked || ((group.groupName || group.related) && inventoryGroupTargets(group).some(device=>!device.pingDisabled && device.status==="offline")))
    && (quickFilter !== "favorites" || group.devices.some(device=>device.favorite))
    && (quickFilter !== "offline" || group.devices.some(device => !device.pingDisabled && device.status === "offline"))
    && (quickFilter !== "monitored" || group.devices.some(device => device.monitorEnabled))
    && (!categoryFilter || group.devices.some((device) => String(device.categoryId) === categoryFilter))
    && (!locationFilter || group.devices.some((device) => device.location === locationFilter))
    && (!statusFilter || group.devices.some((device) => !device.pingDisabled && device.status === statusFilter));
}

function summaryValues(groupDevicesList, property, fallback = "—") {
  const values = [...new Set(groupDevicesList.map((device) => device[property]).filter(Boolean))];
  if (!values.length) return fallback;
  return values.length > 2 ? `${values.slice(0, 2).join(", ")} +${values.length - 2}` : values.join(", ");
}

function statusSummary(groupDevicesList) {
  const skipped = groupDevicesList.filter(device => device.pingDisabled).length;
  const activeDevices = groupDevicesList.filter(device => !device.pingDisabled);
  const total = activeDevices.length;
  if (!total) return { label: "Ping wyłączony", status: "disabled", online: 0, offline: 0, total: 0, skipped };
  const online = activeDevices.filter((device) => device.status === "online").length;
  const offline = activeDevices.filter((device) => device.status === "offline").length;
  const unchecked = activeDevices.filter((device) => !device.statusCheckedAt).length;
  let label;
  if (online === total) label = total === 1 ? "Online" : `Online · ${total}`;
  else if (offline === total) label = total === 1 ? "Brak odpowiedzi" : `Brak odpowiedzi · ${total}`;
  else if (online === 0 && offline === 0 && unchecked === total) label = "Nie sprawdzono";
  else if (online === 0 && offline === 0) label = "Nieustalony";
  else if (online && offline) label = `${online} online · ${offline} bez odp.`;
  else if (online) label = `${online}/${total} online`;
  else label = `${offline}/${total} bez odpowiedzi`;

  const status = online === total ? "online" : offline === total ? "offline" : "unknown";
  if (skipped) label += ` · ping wyłączony: ${skipped}`;
  return { label, status, online, offline, total, skipped };
}

function rowStatusColor(relatedDevices) {
  const activeDevices = relatedDevices.filter(device => !device.pingDisabled);
  if (!activeDevices.length) return "disabled";
  if (!activeDevices.some(device => device.statusCheckedAt)) return "unchecked";
  const statuses = new Set(activeDevices.map(device => device.status));
  if (activeDevices.length > 1 && statuses.size > 1) return "mixed";
  return statusSummary(activeDevices).status;
}

function appendStatusCell(row, relatedDevices, representative, subjectLabel) {
  const cell = document.createElement("td");
  const summary = statusSummary(relatedDevices);
  const status = document.createElement("button");
  status.type = "button";
  status.className = `status-badge status-trigger status-${summary.status}`;
  status.textContent = summary.label;
  status.title = relatedDevices.length > 1
    ? `Kliknij, aby sprawdzić ping dla ${subjectLabel} i jego zależności.`
    : representative.statusMessage || "Kliknij, aby sprawdzić ping i zależności.";
  status.setAttribute(
    "aria-label",
    `Status ${subjectLabel}: ${summary.label}. Kliknij, aby sprawdzić.`,
  );
  status.disabled = relatedDevices.every(device => device.pingDisabled);
  if (status.disabled) status.title = "Ping wyłączony dla wszystkich maszyn w tej pozycji.";
  const pingTarget = relatedDevices.find(device => !device.pingDisabled) || representative;
  status.addEventListener("click", () => pingDevice(pingTarget, status));
  cell.append(status);

  const latestCheck = relatedDevices
    .filter(device => !device.pingDisabled)
    .map((device) => device.statusCheckedAt)
    .filter(Boolean)
    .sort()
    .pop();
  row.dataset.status = rowStatusColor(relatedDevices);
  cell.classList.add("device-status-cell");
  const checkedAt = document.createElement("small");
  checkedAt.className = "status-time";
  checkedAt.textContent = latestCheck ? new Date(latestCheck).toLocaleString("pl-PL") : "\u00a0";
  cell.append(checkedAt);
  row.append(cell);
}

function dependencyNames(relatedDevices) {
  const devicesById = new Map(devices.map((device) => [device.id, device]));
  const names = [...new Set(relatedDevices.flatMap((device) => device.dependencyIds)
    .map((dependencyId) => devicesById.get(dependencyId)?.hostName)
    .filter(Boolean))];
  if (names.length > 2) return `${names.slice(0, 2).join(", ")} +${names.length - 2}`;
  return names.join(", ") || "—";
}

function appendDependencyCell(row, relatedDevices) {
  if (relatedDevices.length !== 1) {
    row.append(makeCell(dependencyNames(relatedDevices), "dependency-cell"));
    return;
  }
  const cell = document.createElement("td");
  cell.className = "dependency-cell";
  const byId = new Map(devices.map(device => [device.id, device]));
  for (const id of relatedDevices[0].dependencyIds) {
    const target = byId.get(id);
    if (target) cell.append(makeDependencyLink(target));
  }
  if (!cell.childElementCount) cell.textContent = "—";
  row.append(cell);
}

function makeDependencyLink(device) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "dependency-link";
  button.dataset.dependencyId = String(device.id);
  const highlight = () => {
    const active = button.matches(":hover") || document.activeElement === button;
    document.querySelectorAll("#device-list tr[data-device-ids]").forEach(row => {
      row.classList.toggle("dependency-highlight", active && row.dataset.deviceIds.split(",").includes(String(device.id)));
    });
  };
  button.addEventListener("mouseenter", highlight);
  button.addEventListener("mouseleave", highlight);
  button.addEventListener("focus", highlight);
  button.addEventListener("blur", highlight);
  button.textContent = device.hostName;
  button.setAttribute("aria-label", `Szczegóły zależności: ${device.hostName}`);
  button.addEventListener("click", () => openDeviceDetails(device));
  return button;
}

let historyRequestVersion = 0;
function openDeviceHistory(device) {
  const version = ++historyRequestVersion;
  const list = document.getElementById("history-list");
  const message = document.getElementById("history-message");
  const more = document.getElementById("history-more");
  const panel = document.getElementById("history-table-wrap");
  const count = document.getElementById("history-count");
  list.replaceChildren();
  panel.hidden = true;
  count.textContent = "0 wpisów";
  more.hidden = true;
  async function load(before) {
    more.disabled = true;
    panel.setAttribute("aria-busy", "true");
    message.dataset.state = "loading";
    message.hidden = false;
    message.textContent = "Wczytywanie historii…";
    try {
      const page = await api(`/api/devices/${device.id}/history${before ? `?before=${before}` : ""}`);
      if (version !== historyRequestVersion) return;
      const labels = {online: "Online", offline: "Brak odpowiedzi", unknown: "Nieustalony"};
      for (const entry of page.items) {
        const row = document.createElement("tr");
        const date = new Date(entry.checkedAt);
        const timeCell = document.createElement("td");
        const time = document.createElement("time");
        time.dateTime = entry.checkedAt;
        time.textContent = date.toLocaleTimeString("pl-PL");
        const day = document.createElement("small");
        day.textContent = date.toLocaleDateString("pl-PL", {day:"numeric", month:"short", year:"numeric"});
        timeCell.append(time, day);
        const statusCell = document.createElement("td");
        const badge = document.createElement("span");
        badge.className = `history-status status-${entry.status}`;
        badge.textContent = labels[entry.status] || "Nieustalony";
        statusCell.append(badge);
        const targetCell = document.createElement("td");
        const target = document.createElement("span");
        target.className = "history-target";
        target.textContent = entry.target || "—";
        const detail = document.createElement("small");
        detail.textContent = entry.message || `Odpowiedzi ICMP: ${entry.replies}`;
        targetCell.append(target, detail);
        const latency = document.createElement("td");
        latency.className = "history-latency";
        latency.textContent = entry.latencyMs == null ? "—" : new Intl.NumberFormat("pl-PL", {maximumFractionDigits:2}).format(entry.latencyMs);
        if (entry.latencyMs != null) {
          const unit = document.createElement("span");
          unit.textContent = " ms";
          latency.append(unit);
        }
        row.append(timeCell, statusCell, targetCell, latency);
        list.append(row);
      }
      panel.hidden = list.children.length === 0;
      count.textContent = `Wyświetlono: ${list.children.length}`;
      message.dataset.state = "empty";
      message.hidden = list.children.length > 0;
      message.textContent = "Jeszcze bez sprawdzeń. Wykonaj ping lub włącz monitoring — tutaj pojawią się wyniki.";
      more.textContent = "Pokaż starsze wpisy";
      more.hidden = page.nextBefore === null;
      more.onclick = () => load(page.nextBefore);
    } catch (error) {
      if (version !== historyRequestVersion) return;
      message.dataset.state = "error";
      message.textContent = error.message;
      more.textContent = "Spróbuj ponownie";
      more.hidden = false;
      more.onclick = () => load(before);
    } finally {
      if (version === historyRequestVersion) {
        more.disabled = false;
        panel.setAttribute("aria-busy", "false");
      }
    }
  }
  load();
}

async function openDeviceDetails(device) {
  try { device = await api(`/api/devices/${device.id}`); }
  catch (error) { notify(`Nie udało się wczytać karty maszyny: ${error.message}`, "danger"); return; }
  openDeviceHistory(device);
  document.getElementById("device-hidden-hint").hidden = !device.hidden;
  const visibilityButton = document.getElementById("toggle-device-visibility-from-details");
  visibilityButton.textContent = device.hidden ? "Przywróć do tabeli" : "Ukryj maszynę";
  visibilityButton.setAttribute("aria-label", device.hidden ? `Przywróć maszynę ${device.hostName} do tabeli` : `Ukryj maszynę ${device.hostName}`);
  const pingButton = document.getElementById("toggle-device-ping-from-details");
  pingButton.textContent = device.pingDisabled ? "Włącz ping" : "Wyłącz ping";
  pingButton.onclick = async () => {
    pingButton.disabled = true;
    try {
      const updated = await api(`/api/devices/${device.id}/ping-disabled`, { method: "PUT", body: JSON.stringify({ pingDisabled: !device.pingDisabled }) });
      devices = devices.map(item => item.id === updated.id ? { ...item, pingDisabled: updated.pingDisabled } : item);
      elements.deviceDetailsDialog.close();
      renderDevices(); renderMonitor();
      notify(updated.pingDisabled ? `Ping wyłączony dla „${updated.hostName}”. Maszyna nie wpływa już na kolor grupy.` : `Ping ponownie włączony dla „${updated.hostName}”.`);
    } catch (error) { notify(error.message, "danger"); }
    finally { pingButton.disabled = false; }
  };
  visibilityButton.onclick = async () => {
    visibilityButton.disabled = true;
    try {
      const updated = await api(`/api/devices/${device.id}/visibility`, { method: "PUT", body: JSON.stringify({ hidden: !device.hidden }) });
      devices = devices.map(item => item.id === updated.id ? { ...item, hidden: updated.hidden } : item);
      elements.deviceDetailsDialog.close();
      renderDevices();
      notify(updated.hidden ? `Maszyna „${updated.hostName}” została ukryta. Nadal znajdziesz ją przez wyszukiwarkę.` : `Maszyna „${updated.hostName}” ponownie jest widoczna w tabeli.`);
    } catch (error) { notify(error.message, "danger"); }
    finally { visibilityButton.disabled = false; }
  };
  elements.deviceDetailsTitle.textContent = "Karta maszyny";
  elements.deviceDetailsList.replaceChildren();
  const devicesById = new Map(devices.map((item) => [item.id, item]));
  const detailValues = [
    ["Nazwa hosta", device.hostName],
    ["Adres IP", device.ip],...(device.temporaryIp?[["Tymczasowy IPv4 z DNS",device.temporaryIp]]:[]),
    ["Grupa", device.groupName],
    ["Lokalizacja", device.location],
    ["Typ", device.category],
    ["Ping", device.pingDisabled ? "Wyłączony — pomijana przy sprawdzaniu" : "Włączony"],
    ["Nr linii", device.lineNumber],
    ["Numerator", device.numerator],
    ["Producent", device.manufacturer],
    ["Model", device.model],
    ["Numer seryjny", device.serialNumber],
    ["Numer inwentarzowy", device.inventoryNumber],
    ["Zależności", device.dependencyIds
      .map((dependencyId) => devicesById.get(dependencyId)?.hostName)
      .filter(Boolean)
      .join(", ")],
    ["Opis", device.description],
  ];
  for (const [label, value] of detailValues) {
    const term = document.createElement("dt");
    term.textContent = label;
    const description = document.createElement("dd");
    description.textContent = value || "—";
    if (["Nazwa hosta","Adres IP","Tymczasowy IPv4 z DNS"].includes(label)) {
      description.classList.add("device-copy-value");
      const text=document.createElement("span");text.textContent=value || "—";
      description.replaceChildren(text,makeCopyButton(value,`Kopiuj ${label === "Nazwa hosta" ? "host" : "IP"}: ${device.hostName}`));
    }
    elements.deviceDetailsList.append(term, description);
  }
  elements.editDeviceFromDetails.onclick = () => {
    elements.deviceDetailsDialog.close();
    openDeviceForm(device);
  };
  elements.manageDependenciesFromDetails.onclick = () => openDependencyManager(device);
  document.getElementById("graph-from-details").onclick=()=>{elements.deviceDetailsDialog.close();window.openDependencyGraph(device.id);};
  document.getElementById("changes-from-details").onclick=()=>{elements.deviceDetailsDialog.close();window.showDeviceChanges(device.id,device.hostName);};
  document.getElementById("journal-from-details").onclick=()=>{elements.deviceDetailsDialog.close();window.openDeviceJournal(device);};
  document.getElementById("checklists-from-details").onclick=()=>{elements.deviceDetailsDialog.close();window.openChecklistsForDevice?.(device);};
  document.getElementById("template-from-details").onclick=()=>{elements.deviceDetailsDialog.close();window.templateFromDevice(device);};
  document.getElementById("events-from-details").onclick=()=>{elements.deviceDetailsDialog.close();window.openMachineEvents(device);};
  window.renderMachineCard?.(device);
  elements.deviceDetailsDialog.showModal();
}

function categoryIcon(category) {
  const icons = {
    terminal: "M4 5h16v14H4z M7 9l3 3-3 3 M12 15h4",
    komputer: "M3 4h18v13H3z M8 21h8 M12 17v4",
    server: "M4 3h16v7H4z M4 14h16v7H4z M7 6h.01 M7 17h.01 M11 6h6 M11 17h6",
    drukarka: "M6 8V3h12v5 M6 17H3V8h18v9h-3 M6 14h12v7H6z M17 11h.01",
    "raspberry pi": "M6 6h12v12H6z M9 9h6v6H9z M9 3v3 M15 3v3 M9 18v3 M15 18v3 M3 9h3 M3 15h3 M18 9h3 M18 15h3",
    kamera: "M3 7h12v11H3z M15 10l6-3v11l-6-3z",
    detektor: "M12 11a1 1 0 1 0 0 2 1 1 0 1 0 0-2 M8 8a6 6 0 0 0 0 8 M16 8a6 6 0 0 1 0 8 M5 5a10 10 0 0 0 0 14 M19 5a10 10 0 0 1 0 14",
    waga: "M12 3v17 M5 20h14 M4 7h16 M6 7l-4 8h8z M18 7l-4 8h8z",
    bizerba: "M4 10h16v10H4z M7 3h10v7H7z M8 14h3 M8 17h8 M16 14h.01",
    minebea: "M3 8h18v12H3z M7 3h10v5 M7 12h10 M7 16h4 M17 16h.01",
  };
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  svg.classList.add("category-icon");
  const path = document.createElementNS(svg.namespaceURI, "path");
  path.setAttribute("d", icons[String(category || "").toLocaleLowerCase("pl").trim()] || "M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M14 14h6v6h-6z");
  svg.append(path);
  return svg;
}

function deviceTagChips(device) {
  const tags = [...new Set((device.tags || []).filter(tag => typeof tag === "string" && tag.trim()))];
  const line = document.createElement("div");
  line.className = "device-tag-chips";
  if (!tags.length) return line;

  line.title = tags.join(" · ");
  line.setAttribute("aria-label", `Tagi: ${tags.join(", ")}`);
  for (const tag of tags.slice(0, 2)) {
    const chip = document.createElement("span");
    chip.textContent = tag;
    line.append(chip);
  }
  if (tags.length > 2) {
    const more = document.createElement("span");
    more.className = "device-tag-more";
    more.textContent = `+${tags.length - 2}`;
    more.title = tags.slice(2).join(" · ");
    line.append(more);
  }
  return line;
}
function syncTagFilter() {
 const select=document.getElementById('inventory-tag-filter'),current=select.value;
 const tags=[...new Set(devices.flatMap(device=>device.tags||[]))].sort((a,b)=>a.localeCompare(b,'pl'));
 if(current&&!tags.includes(current))tags.push(current);
 const values=['',...tags];if(JSON.stringify([...select.options].map(v=>v.value))!==JSON.stringify(values)){
 select.replaceChildren(new Option('Wszystkie tagi',''));for(const tag of tags)select.add(new Option(tag,tag));select.value=current;}
}

function attachSingleRowPing(row, device) {
  row.classList.add("pingable-device-row");
  if (pendingSingleRowPings.has(device.id)) {row.dataset.status="checking";row.setAttribute("aria-busy","true");}
  row.addEventListener("click",async event=>{
    if(event.button!==0 || event.target.closest("button,a,input,label,select,textarea,[role=button],.monitor-note-text,[contenteditable=true]"))return;
    if(window.getSelection()?.toString() || pendingSingleRowPings.has(device.id))return;
    pendingSingleRowPings.add(device.id);
    document.querySelectorAll('.pingable-device-row').forEach(item=>{
      if(item.dataset.deviceIds===String(device.id)||item.dataset.deviceId===String(device.id)){item.dataset.status="checking";item.setAttribute("aria-busy","true");}
    });
    try {await api('/api/ping',{method:'POST',body:JSON.stringify({deviceIds:[device.id]}),timeoutMs:pingRequestTimeout()});await refresh({preserveInventory:true});}
    catch(error){notify(error.message,'danger');}
    finally{pendingSingleRowPings.delete(device.id);renderDevices();renderMonitor();}
  });
}

function fixInventoryRowHeight(row) {
  for(const cell of row.cells){const content=document.createElement('div');content.className='inventory-cell-content';content.append(...cell.childNodes);if(!cell.classList.contains('actions-cell'))content.title=content.textContent.trim();cell.append(content);}
}

function renderDeviceRow(device, isGroupMember = false) {
  const row = document.createElement("tr");
  row.dataset.deviceIds = String(device.id);
  row.dataset.subjectLabel = device.hostName;
  if (isGroupMember) row.className = "group-member-row";
  row.append(window.createInventorySelectionCell([device.id],device.hostName));
  const hostCell = document.createElement("td");
  hostCell.className = "host-cell";
  const hostName = document.createElement("button");
  hostName.type = "button";
  hostName.className = "host-detail-trigger";
  hostName.textContent = device.hostName;
  hostName.prepend(categoryIcon(device.category));
  hostName.addEventListener("click", () => openDeviceDetails(device));
  const titleLine=document.createElement("div");titleLine.className="device-title-line";
  const favorite=document.createElement("button");favorite.type="button";favorite.className="device-favorite";
  favorite.textContent=device.favorite?"★":"☆";favorite.setAttribute("aria-label",`Ulubiona maszyna: ${device.hostName}`);favorite.setAttribute("aria-pressed",String(device.favorite));
  favorite.disabled=window.isDeviceFavoritePending?.(device.id) || false;
  favorite.addEventListener("click",()=>window.toggleDeviceFavorite(device.id,!device.favorite,favorite));
  titleLine.append(favorite,hostName);
  if (device.lineNumber) {
    const lineNumber = document.createElement("span");
    lineNumber.className = "line-number-inline";
    lineNumber.textContent = `Linia ${device.lineNumber}`;
    titleLine.append(lineNumber);
  }
  titleLine.append(deviceTagChips(device));
  if (device.hidden) {
    const hiddenBadge = document.createElement("span");
    hiddenBadge.className = "device-hidden-badge";
    hiddenBadge.textContent = "Ukryta";
    hiddenBadge.title = "Maszyna ukryta w tabeli — widoczna w wynikach wyszukiwania.";
    titleLine.append(hiddenBadge);
  }
  hostCell.append(titleLine,makeDeviceAddress(device));
  if (device.groupName && !isGroupMember) {
    const groupName = document.createElement("small");
    groupName.className = "group-name-cell";
    groupName.textContent = device.groupName;
    hostCell.append(groupName);
  }
  row.append(hostCell, makeCell(device.location));

  const categoryCell = document.createElement("td");
  const badge = document.createElement("span");
  badge.className = "category-badge";
  badge.textContent = device.category;
  categoryCell.append(badge);
  row.append(categoryCell);
  appendDependencyCell(row, [device]);
  appendStatusCell(row, [device], device, device.hostName);

  const actionsCell = document.createElement("td");
  actionsCell.className = "actions-cell";
  const monitor = document.createElement("button");
  monitor.className = "row-action";
  monitor.type = "button";
  monitor.textContent = device.monitorEnabled ? "Wyłącz monitor" : "Monitor";
  monitor.setAttribute(
    "aria-label",
    `${device.monitorEnabled ? "Wyłącz monitor" : "Włącz monitor"}: ${device.hostName}`,
  );
  monitor.addEventListener("click", () => saveMonitorSettings(device, {
    enabled: !device.monitorEnabled,
    notifyOnline: Boolean(device.notifyOnline),
    notifyOffline: Boolean(device.notifyOffline),
  }));
  actionsCell.append(monitor);
  const edit = document.createElement("button");
  edit.className = "row-action";
  edit.type = "button";
  edit.textContent = "Edytuj";
  edit.addEventListener("click", () => openDeviceForm(device));
  const manageDependencies = document.createElement("button");
  manageDependencies.className = "row-action";
  manageDependencies.type = "button";
  manageDependencies.textContent = "Zależności";
  manageDependencies.addEventListener("click", () => openDependencyManager(device));
  const remove = document.createElement("button");
  remove.className = "row-action row-action-danger";
  remove.type = "button";
  remove.textContent = "Usuń";
  remove.addEventListener("click", () => removeDevice(device));
  for (const actionId of configuredDeviceActions(device)) {
    const action=availableDeviceActions.find(item=>item.id===actionId);if(!action)continue;
    const button=document.createElement("button");button.type="button";button.className="row-action";button.textContent=action.label;
    if(actionId==="www"){
      button.title=device.ip?`Otwórz http://${device.ip} w przeglądarce`:"Brak przypisanego adresu IPv4";button.disabled=!device.ip;
      button.addEventListener("click",()=>{if(device.ip)window.open(`http://${device.ip}`,"_blank","noopener,noreferrer");});
    }else if(actionId==="tigervnc"){
      button.title="Otwórz TigerVNC bezpośrednio dla tej maszyny";button.addEventListener("click",()=>window.launchTigerVnc(device,button));
    }else if(actionId==="tunnel-vnc"){
      button.title="Zaloguj się przez SSH w PowerShell i automatycznie otwórz TigerVNC przez tunel";button.addEventListener("click",()=>window.launchTunnelVnc(device,button));
   
    }else if(actionId==="ssh"){
      button.title="Otwórz osobne okno PowerShell z połączeniem SSH";button.addEventListener("click",()=>window.launchSsh(device,button));
    }
    actionsCell.append(button);
  }
  actionsCell.append(manageDependencies, edit, remove);
  const menu = document.createElement("div");
  menu.className = "device-action-menu";
  menu.setAttribute("popover", "auto");
  menu.id = `device-actions-${device.id}`;
  menu.setAttribute("aria-label", `Akcje maszyny ${device.hostName}`);
  menu.append(...actionsCell.children);
  const more = document.createElement("button");
  more.type = "button"; more.className = "inventory-more"; more.textContent = "⋯";
  more.setAttribute("aria-label", `Więcej akcji: ${device.hostName}`);
  more.setAttribute("aria-expanded", "false");
  more.setAttribute("aria-controls", menu.id);
  const close = () => {
    if (menu.matches(":popover-open")) menu.hidePopover();
    more.setAttribute("aria-expanded", "false");
  };
  more.addEventListener("click", () => {
    if (menu.matches(":popover-open")) { close(); return; }
    const rect = more.getBoundingClientRect();
    menu.style.left = `${Math.max(8,Math.min(rect.right - 180, window.innerWidth - 188))}px`;
    menu.style.top = `${Math.max(8, Math.min(rect.bottom + 6, window.innerHeight - 260))}px`;
    menu.showPopover(); more.setAttribute("aria-expanded", "true");
  });
  menu.addEventListener("toggle", () => more.setAttribute("aria-expanded",String(menu.matches(":popover-open"))));
  menu.addEventListener("click", event => { if (event.target.closest("button")) close(); });
  const details = document.createElement("button");
  details.type = "button"; details.className = "inventory-details"; details.textContent = "Karta maszyny";
  details.addEventListener("click", () => openDeviceDetails(device));
  menu.prepend(details);
  details.className = "row-action";
  edit.className = "inventory-details";
  actionsCell.append(edit, more, menu);
  row.append(actionsCell);
  attachSingleRowPing(row,device);
  fixInventoryRowHeight(row);
  return row;
}

function groupHealthData(members) {
  const ownIds = new Set(members.map(device => device.id));
  const reachable = new Set(ownIds);
  const byId = new Map(devices.map(device => [device.id, device]));
  const queue = [...members];
  for (let i = 0; i < queue.length; i++) for (const id of queue[i].dependencyIds) {
    if (!reachable.has(id) && byId.has(id)) { reachable.add(id); queue.push(byId.get(id)); }
  }
  const external = queue.filter(device => !ownIds.has(device.id));
  return [{label:"Grupa", devices:members}, {label:"Zależności", devices:external}];
}

function updateGroupHealth(container, members) {
  container.replaceChildren();
  for (const item of groupHealthData(members)) {
    const active = item.devices.filter(device => !device.pingDisabled);
    const skipped = item.devices.length - active.length;
    const offline = active.filter(device => device.status === "offline").length;
    const unknown = active.filter(device => device.status === "unknown").length;
    const badge = document.createElement("span");
    badge.className = `group-health-chip ${offline ? "has-failure" : unknown ? "has-unknown" : "is-healthy"}`;
    badge.textContent = `${item.label} ${offline}/${active.length}${unknown ? ` · ? ${unknown}` : ""}${skipped ? ` · wył. ping: ${skipped}` : ""}`;
    badge.title = `${item.label}: ${offline} bez odpowiedzi z ${active.length}; nieustalony status: ${unknown}; ping wyłączony: ${skipped}`;
    badge.setAttribute("aria-label", badge.title);
    container.append(badge);
  }
}

function groupSummaryKey(group) { return group.devices.map(device=>device.auditUid).sort().join("|"); }

function inventoryGroupTargets(group) {
  const byId = new Map(devices.map(device => [device.id, device]));
  const targets = new Set(group.devices.map(device => device.id));
  const queue = [...targets];
  for(let i=0;i<queue.length;i++)for(const id of byId.get(queue[i])?.dependencyIds || []) {
    if(byId.has(id)&&!targets.has(id)){targets.add(id);queue.push(id);}
  }
  return [...targets].map(id=>byId.get(id)).filter(Boolean);
}

async function checkExpandedGroup(group) {
  if (pendingGroupChecks.has(group.key)) return;
  const targets = new Set(inventoryGroupTargets(group).filter(device=>!device.pingDisabled).map(device=>device.id));
  if (!targets.size) { notify("W tej grupie wszystkie maszyny mają wyłączone pingowanie.", "info"); return; }
  if(window.confirmPingSeries && !window.confirmPingSeries([...targets])) return;
  pendingGroupChecks.add(group.key);
  renderDevices();
  try {
    const result=await api("/api/ping", {method:"POST",body:JSON.stringify({deviceIds:[...targets],groupMemberIds:group.devices.map(device=>device.id)}),timeoutMs:pingRequestTimeout()});
    const summary=result.summary;
    const message=`${summary.online} online · ${summary.offline} bez odpowiedzi · ${summary.unknown} nieustalonych${result.skipped ? ` · ${result.skipped} pominiętych (ping wyłączony)` : ""}`;
    groupCheckSummaries.set(groupSummaryKey(group),{message,finishedAt:result.finishedAt});
    notify(`${group.relatedName || group.groupName}: ${message}.`,summary.offline || summary.unknown ? 'warning' : 'success');
    await refresh({preserveInventory:true});
  } catch(error) { notify(`Sprawdzanie grupy: ${error.message}`, "danger"); }
  finally { pendingGroupChecks.delete(group.key); renderDevices(); }
}

function renderGroupSummaryRow(group) {
  const row = document.createElement("tr");
  row.dataset.deviceIds = group.devices.map((device) => device.id).join(",");
  row.dataset.subjectLabel = group.relatedName || group.groupName;
  row.append(window.createInventorySelectionCell(group.devices.map(device=>device.id),`grupa ${group.relatedName || group.groupName}`));
  const hostCell = document.createElement("td");
  hostCell.className = "host-cell group-summary-cell";
  const name = document.createElement("span");
  name.textContent = group.relatedName || group.groupName;
  name.className = "group-title-with-icon";
  const categories = new Set(group.devices.map(device => device.category));
  name.prepend(categoryIcon(categories.size === 1 ? group.devices[0].category : ""));
  const count = document.createElement("small");
  count.className = "group-name-cell";
  count.textContent = group.related
    ? `Połączone zależności: ${group.devices.length} maszyn`
    : `${group.devices.length} maszyn`;
  const counts = document.createElement("small");
  counts.className = "group-health-counts";
  updateGroupHealth(counts, group.devices);
  hostCell.append(name, count);
  const lastCheck=groupCheckSummaries.get(groupSummaryKey(group));
  if(lastCheck){
    const summary=document.createElement("small");summary.className="group-check-summary";
    summary.textContent=`Ping ${new Date(lastCheck.finishedAt).toLocaleTimeString("pl-PL")}`;
    summary.title=lastCheck.message;
    summary.title+= " · Ostatnia ręczna seria pingowania grupy i jej zależności.";
    hostCell.append(summary);
  }
  row.append(hostCell);
  row.append(makeCell(summaryValues(group.devices, "location")));

  const categoryCell = document.createElement("td");
  const badge = document.createElement("span");
  badge.className = "category-badge";
  badge.textContent = summaryValues(group.devices, "category");
  categoryCell.append(badge);
  row.append(categoryCell);
  appendDependencyCell(row, group.devices);
  appendStatusCell(
    row,
    group.devices,
    group.devices[0],
    group.relatedName || group.groupName,
  );

  const actionsCell = document.createElement("td");
  actionsCell.className = "actions-cell";
  const toggle = document.createElement("button");
  toggle.className = "row-action";
  toggle.type = "button";
  toggle.textContent = expandedGroups.has(group.key) ? "Zwiń" : "Rozwiń";
  toggle.setAttribute("aria-expanded", String(expandedGroups.has(group.key)));
  const toggleGroup = () => {
    const opening = !expandedGroups.has(group.key);
    if (opening) expandedGroups.add(group.key);
    else expandedGroups.delete(group.key);
    renderDevices();
    if (opening) checkExpandedGroup(group);
  };
  toggle.addEventListener("click", toggleGroup);
  row.classList.add("expandable-group-row");
  row.dataset.groupKey = group.key;
  row.addEventListener("click", event => {
    if (event.target.closest("button,a,input,label,select,textarea,[role=button]")) return;
    if (window.getSelection()?.toString()) return;
    toggleGroup();
  });
  if (pendingGroupChecks.has(group.key)) {
    row.setAttribute("aria-busy", "true");
    row.dataset.status = "checking";
    const checking = document.createElement("small");
    checking.className = "group-checking";
    checking.setAttribute("role", "status");
    checking.textContent = "Pingowanie…";
    hostCell.append(checking);
  }
  const groupCard = document.createElement("button");
  groupCard.className = "row-action group-card-action";
  groupCard.type = "button";
  groupCard.textContent = "Karta grupy";
  groupCard.setAttribute("aria-label", `Drukuj kartę grupy ${group.relatedName || group.groupName}`);
  groupCard.addEventListener("click", () => window.printLanwatchGroupCard?.({ groupName: group.groupName, relatedName: group.relatedName, devices: group.devices }));
  actionsCell.append(groupCard, toggle);
  row.append(actionsCell);
  fixInventoryRowHeight(row);
  return row;
}

function renderExpandedGroup(group) {
  const byId = new Map(devices.map(device => [device.id, device]));
  const members = new Map(group.devices.map(device => [device.id, device]));
  const parents = new Map();
  const queue = [...group.devices];
  for (let index = 0; index < queue.length; index++) {
    const source = queue[index];
    for (const id of source.dependencyIds) {
      const target = byId.get(id);
      if (!target) continue;
      if (!parents.has(id)) parents.set(id, new Set());
      parents.get(id).add(source.hostName);
      if (!members.has(id)) { members.set(id, target); queue.push(target); }
    }
  }
  const ownIds = new Set(group.devices.map(device => device.id));
  const external = [...members.values()].filter(device => !ownIds.has(device.id) && !device.hidden);
  function heading(label, count, hint) {
    const row = document.createElement("tr");
    row.className = "group-section-row";
    const cell = document.createElement("td");
    cell.colSpan = 7;
    const title = document.createElement("span");
    title.className = "group-section-title";
    title.textContent = `${label} · ${count}`;
    const description = document.createElement("small");
    description.textContent = hint;
    cell.append(title, description);
    row.append(cell);
    elements.deviceList.append(row);
  }
  function append(device, isExternal) {
    const row = renderDeviceRow(device, true);
    if (isExternal) {
      row.classList.add("group-external-dependency");
      const relation = document.createElement("div");
      relation.className = "group-dependency-relation";
      const label = document.createElement("span");
      label.textContent = "Wymagana przez: ";
      relation.append(label);
      for (const name of parents.get(device.id) || []) {
        const source = [...members.values()].find(item => item.hostName === name);
        if (source) relation.append(makeDependencyLink(source));
      }
      row.querySelector(".host-cell .inventory-cell-content").append(relation);
    }
    elements.deviceList.append(row);
  }
  heading("Maszyny grupy", group.devices.length, "Powiązania wskazano w kolumnie Zależności.");
  group.devices.forEach(device => append(device, false));
  if (external.length) {
    heading("Zależności spoza grupy", external.length, "Dołączane automatycznie podczas włączania monitora.");
    external.forEach(device => append(device, true));
  }
  elements.deviceList.lastElementChild?.classList.add("group-end-row");

}

function renderDevices() {
  syncTagFilter();
  for (const button of document.querySelectorAll("[data-quick-filter]")) {
    const key = button.dataset.quickFilter;
    button.setAttribute("aria-pressed", String(key === quickFilter));
    button.querySelector("span").textContent = devices.filter(device => quickFilterMatches(device,key)).length;
  }
  const query = elements.search.value.trim().toLocaleLowerCase("pl");
  const filteredGroups = searchRelatedGroups(query)
    .map(group => ({ ...group, devices: query ? group.devices : group.devices.filter(device => !device.hidden) }))
    .filter(group => group.devices.length > 0 && matchesDeviceFilters(group));
  const pageCount = Math.max(1, Math.ceil(filteredGroups.length / pageSize));
  currentPage = Math.min(currentPage, pageCount);
  const start = (currentPage - 1) * pageSize;
  const pageGroups = filteredGroups.slice(start, start + pageSize);
  visiblePageDeviceIds = [...new Set(pageGroups.flatMap((group) => group.devices.map(device => device.id)))];
  const pingableVisibleCount = devices.filter(device => visiblePageDeviceIds.includes(device.id) && !device.pingDisabled).length;
  elements.pingVisibleDevices.disabled = pingableVisibleCount === 0;
  elements.pingVisibleDevices.textContent = pingableVisibleCount ? `Pinguj widoczne (${pingableVisibleCount})` : "Brak maszyn do pingowania";

  elements.deviceList.replaceChildren();
  for (const group of pageGroups) {
    if (group.devices.length > 1 && !query && (group.groupName || group.related)) {
      elements.deviceList.append(renderGroupSummaryRow(group));
      if (expandedGroups.has(group.key)) {
        renderExpandedGroup(group);
      }
    } else if (group.devices.length > 1 && query) {
      for (const device of group.devices) {
        elements.deviceList.append(renderDeviceRow(device, true));
      }
    } else {
      elements.deviceList.append(renderDeviceRow(group.devices[0]));
    }
  }

  window.syncInventorySelection();
  const hasFilters = Boolean(query || categoryFilter || locationFilter || statusFilter || quickFilter !== "all" || document.getElementById("inventory-problem-groups").checked || document.getElementById("inventory-tag-filter").value);
  document.getElementById("result-count").textContent =
    hasFilters ? `${filteredGroups.length} wyników` : "";
  const firstPosition = filteredGroups.length ? start + 1 : 0;
  const lastPosition = Math.min(start + pageGroups.length, filteredGroups.length);
  document.getElementById("inventory-count").textContent =
    `Wyświetlono ${firstPosition}–${lastPosition} z ${filteredGroups.length} pozycji · ${devices.length} maszyn`;
  elements.pageIndicator.textContent = `Strona ${currentPage} z ${pageCount}`;
  elements.previousPage.disabled = currentPage === 1;
  elements.nextPage.disabled = currentPage === pageCount;
  elements.emptyState.classList.toggle("d-none", filteredGroups.length > 0);
  document.querySelector(".inventory-table").classList.toggle("d-none", filteredGroups.length === 0);
  document.getElementById("empty-title").textContent = devices.length ? "Brak wyników" : "Brak maszyn";
  document.getElementById("empty-description").textContent = devices.length
    ? "Zmień wyszukiwanie lub filtry i spróbuj ponownie."
    : "Dodaj pierwszą maszynę, aby rozpocząć tworzenie ewidencji.";
  document.getElementById("empty-add-device").classList.toggle("d-none", devices.length > 0);
  savePreference("lanwatch-inventory-view", JSON.stringify({query:elements.search.value,category:categoryFilter,
    location:locationFilter,status:statusFilter,quick:quickFilter,tag:document.getElementById('inventory-tag-filter').value,page:currentPage,expanded:[...expandedGroups]}));
}

function updateVisibleDeviceStatuses() {
  for (const button of document.querySelectorAll("[data-quick-filter]")) {
    const key=button.dataset.quickFilter;
    button.querySelector("span").textContent=devices.filter(device=>quickFilterMatches(device,key)).length;
  }
  const devicesById = new Map(devices.map((device) => [device.id, device]));
  for (const row of elements.deviceList.rows) {
    if (!row.dataset.deviceIds) continue;
    const relatedDevices = row.dataset.deviceIds
      .split(",")
      .map(Number)
      .map((id) => devicesById.get(id))
      .filter(Boolean);
    if (!relatedDevices.length) continue;

    const health = row.querySelector(".group-health-counts");
    if (health) updateGroupHealth(health, relatedDevices);
    const representative = relatedDevices[0];
    if(relatedDevices.length===1)refreshDeviceAddress(row.querySelector(".device-address-line"),representative);
    const subjectLabel = row.dataset.subjectLabel;
    const summary = statusSummary(relatedDevices);
    row.dataset.status = relatedDevices.length===1&&pendingSingleRowPings.has(relatedDevices[0].id)?"checking":rowStatusColor(relatedDevices);
    if (row.dataset.groupKey && pendingGroupChecks.has(row.dataset.groupKey)) row.dataset.status = "checking";
    const status = row.querySelector(".status-trigger");
    status.classList.remove("status-online", "status-offline", "status-unknown", "status-disabled");
    status.classList.add(`status-${summary.status}`);
    status.textContent = summary.label;
    status.title = summary.status === "disabled" ? "Ping wyłączony dla wszystkich maszyn w tej pozycji." : relatedDevices.length > 1
      ? `Kliknij, aby sprawdzić ping dla ${subjectLabel} i jego zależności.`
      : representative.statusMessage || "Kliknij, aby sprawdzić ping i zależności.";
    status.setAttribute(
      "aria-label",
      `Status ${subjectLabel}: ${summary.label}${summary.status === "disabled" ? ". Ping wyłączony." : ". Kliknij, aby sprawdzić."}`,
    );
    status.disabled = summary.status === "disabled";

    const latestCheck = relatedDevices
      .filter(device => !device.pingDisabled)
      .map((device) => device.statusCheckedAt)
      .filter(Boolean)
      .sort()
      .pop();
    let checkedAt = row.querySelector(".status-time");
    if (latestCheck) {
      if (!checkedAt) {
        checkedAt = document.createElement("small");
        checkedAt.className = "status-time";
        status.parentElement.append(checkedAt);
      }
      checkedAt.textContent = new Date(latestCheck).toLocaleString("pl-PL");
    } else {
      if (checkedAt) checkedAt.textContent = "\u00a0";
    }
  }

  const query = elements.search.value.trim().toLocaleLowerCase("pl");
  const filteredGroups = searchRelatedGroups(query).filter(matchesDeviceFilters);
  window.syncInventorySelection();
  const hasFilters = Boolean(query || categoryFilter || locationFilter || statusFilter || quickFilter !== "all" || document.getElementById("inventory-problem-groups").checked || document.getElementById("inventory-tag-filter").value);
}

function monitorToggle(device, property, label, disabled = false) {
  const wrapper = document.createElement("label");
  wrapper.className = "monitor-toggle";
  const input = document.createElement("input");
  input.type = "checkbox";
  input.checked = Boolean(device[property]);
  input.disabled = disabled || pendingMonitorUpdates.has(device.id);
  input.setAttribute("aria-label", `${label}: ${device.hostName}`);
  input.addEventListener("change", () => {
    saveMonitorSettings(device, {
      enabled: Boolean(device.monitorEnabled),
      notifyOnline: Boolean(device.notifyOnline),
      notifyOffline: Boolean(device.notifyOffline),
      [property]: input.checked,
    });
  });
  const text = document.createElement("span");
  text.textContent = label;
  wrapper.append(input, text);
  return wrapper;
}

function relativeCheckTime(checkedAt, now = Date.now()) {
  const timestamp = Date.parse(checkedAt);
  if (!Number.isFinite(timestamp)) return "Nie sprawdzono";
  const seconds = Math.max(0, Math.floor((now - timestamp) / 1000));
  if (seconds < 60) return `${seconds} s temu`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)} min temu`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} godz. temu`;
  return `${Math.floor(seconds / 86400)} dni temu`;
}

function updateMonitorTime(element, checkedAt) {
  const text = relativeCheckTime(checkedAt);
  if (element.textContent !== text) element.textContent = text;
  element.dataset.checkedAt = checkedAt || "";
  element.title = Number.isFinite(Date.parse(checkedAt)) ? new Date(checkedAt).toLocaleString("pl-PL") : "Brak zapisanego sprawdzenia";
}

function updateMonitorNoteView(cell, device) {
  const editing = monitorNoteEditing.has(device.id);
  cell.querySelector(".monitor-note-preview").hidden = editing;
  cell.querySelector(".monitor-note-editor").hidden = !editing;
  const preview = cell.querySelector(".monitor-note-text");
  preview.textContent = device.monitorNote || "Brak notatki";
  preview.classList.toggle("is-empty", !device.monitorNote);
  cell.querySelector(".monitor-note-edit").textContent = device.monitorNote ? "Edytuj" : "Dodaj notatkę";
  const input = cell.querySelector(".monitor-note-input");
  if (!monitorNoteDrafts.has(device.id)) input.value = device.monitorNote || "";
  const saving = pendingNoteSaves.has(device.id);
  input.disabled = saving;
  cell.querySelectorAll(".monitor-note-save, .monitor-note-cancel").forEach(button => button.disabled = saving);
  cell.querySelector(".monitor-note-save").textContent = saving ? "Zapisywanie…" : "Zapisz";
}

function createMonitorNoteCell(device) {
  const cell = document.createElement("td");
  cell.className = "monitor-note-cell";
  const preview = document.createElement("div"); preview.className = "monitor-note-preview";
  const text = document.createElement("span"); text.className = "monitor-note-text";
  const edit = document.createElement("button"); edit.type = "button"; edit.className = "monitor-note-edit monitor-text-action";
  edit.setAttribute("aria-label", `Edytuj notatkę: ${device.hostName}`);
  preview.append(text, edit);
  const editor = document.createElement("div"); editor.className = "monitor-note-editor";
  const input = document.createElement("textarea"); input.className = "monitor-note-input";
  input.rows = 2; input.maxLength = 1000;
  input.setAttribute("aria-label", `Notatka monitora: ${device.hostName}`);
  input.placeholder = "Notatka na czas monitorowania…";
  input.value = monitorNoteDrafts.get(device.id) ?? device.monitorNote ?? "";
  input.addEventListener("input", () => monitorNoteDrafts.set(device.id, input.value));
  const actions = document.createElement("div"); actions.className = "monitor-note-editor-actions";
  const save = document.createElement("button"); save.type = "button"; save.className = "monitor-action monitor-note-save";
  const cancel = document.createElement("button"); cancel.type = "button"; cancel.className = "monitor-text-action monitor-note-cancel"; cancel.textContent = "Anuluj";
  const current = () => devices.find(item => item.id === device.id) || device;
  edit.addEventListener("click", () => {
    monitorNoteEditing.add(device.id);
    updateMonitorNoteView(cell, current()); input.focus();
  });
  cancel.addEventListener("click", () => {
    monitorNoteEditing.delete(device.id); monitorNoteDrafts.delete(device.id);
    updateMonitorNoteView(cell, current()); edit.focus();
  });
  save.addEventListener("click", async () => {
    if (pendingNoteSaves.has(device.id)) return;
    const value = input.value;
    pendingNoteSaves.add(device.id); updateMonitorNoteView(cell, current());
    try {
      const result = await api(`/api/devices/${device.id}/monitor/note`, {method:"PUT",body:JSON.stringify({note:value})});
      current().monitorNote = result.note;
      monitorNoteDrafts.delete(device.id); monitorNoteEditing.delete(device.id);
    } catch (error) { notify(error.message, "danger"); }
    finally { pendingNoteSaves.delete(device.id); renderMonitor(); }
  });
  actions.append(save, cancel); editor.append(input, actions); cell.append(preview, editor);
  updateMonitorNoteView(cell, current());
  return cell;
}

function updateMonitorStatus(row, device) {
  refreshDeviceAddress(row.querySelector(".device-address-line"),device);
  if(pendingSingleRowPings.has(device.id))row.setAttribute("aria-busy","true");else row.removeAttribute("aria-busy");
  row.dataset.status = device.pingDisabled ? "disabled" : pendingSingleRowPings.has(device.id)?"checking":device.statusCheckedAt ? device.status : "unchecked";
  const status = row.querySelector(".monitor-status");
  const label = device.pingDisabled ? "Ping wyłączony" : ({online: "Online", offline: "Brak odpowiedzi", unknown: "Nieustalony"}[device.status] || "Nieustalony");
  const className = `status-badge monitor-status status-${device.pingDisabled ? "disabled" : device.status}`;
  if (status.className !== className) status.className = className;
  if (status.textContent !== label) status.textContent = label;
  const time = row.querySelector(".status-time");
  updateMonitorTime(time, device.statusCheckedAt);
  row.classList.toggle("monitor-row-offline", !device.pingDisabled && device.status === "offline");
  const latency = row.querySelector(".monitor-latency-value");
  const latencyText = device.status === "online" && Number.isFinite(device.pingLatencyMs)
    ? `${device.pingLatencyMs < 1 ? "<1" : Number(device.pingLatencyMs.toFixed(1))} ms` : "—";
  if (latency.textContent !== latencyText) latency.textContent = latencyText;
  const latencyClass = device.status === "online" ? "monitor-latency-value monitor-latency-online" : "monitor-latency-value";
  if (latency.className !== latencyClass) latency.className = latencyClass;
}

function monitorDependencyReasons() {
  const byId = new Map(devices.map(device => [device.id, device]));
  const reasons = new Map();
  for (const root of devices.filter(device => device.monitorEnabled && !device.monitorAutomatic)) {
    const visited = new Set([root.id]), queue = [root];
    for (let index = 0; index < queue.length; index++) for (const id of queue[index].dependencyIds) {
      if (visited.has(id)) continue;
      visited.add(id);
      const target = byId.get(id);
      if (!target?.monitorEnabled) continue;
      if (!reasons.has(id)) reasons.set(id, []);
      reasons.get(id).push(root.hostName);
      queue.push(target);
    }
  }
  return reasons;
}

function renderMonitor() {
  const dependencyReasons = monitorDependencyReasons();
  const monitoredDevices = devices.filter((device) => device.monitorEnabled && (!window.matchesMonitorFilter || window.matchesMonitorFilter(device)));
  if (offlineFirst) monitoredDevices.sort((a, b) => Number(!b.pingDisabled && b.status === "offline") - Number(!a.pingDisabled && a.status === "offline"));
  const onlineCount = monitoredDevices.filter((device) => !device.pingDisabled && device.status === "online").length;
  const offlineCount = monitoredDevices.filter((device) => !device.pingDisabled && device.status === "offline").length;
  elements.monitorCount.textContent =
    `Wyświetlono ${monitoredDevices.length} z ${devices.filter(device=>device.monitorEnabled).length} · ${onlineCount} online · ${offlineCount} bez odpowiedzi`;
  for (const set of [monitorNoteDrafts, monitorNoteEditing]) {
    for (const id of set.keys()) if (!monitoredDevices.some(device => device.id === id)) set.delete(id);
  }
  const previousRows = new Map([...elements.monitorList.rows].map(row => [row.dataset.deviceId, row]));
  const desiredRows = [];

  if (!monitoredDevices.length) {
    if (elements.monitorList.querySelector(".monitor-empty-cell")) return;
    elements.monitorList.replaceChildren();
    const row = document.createElement("tr");
    const empty = makeCell(
      "Brak maszyn w tym widoku. Zmień filtry lub włącz monitorowanie w zakładce Maszyny.",
      "monitor-empty-cell",
    );
    empty.colSpan = 6;
    row.append(empty);
    elements.monitorList.append(row);
    return;
  }

  const statusLabels = {
    online: "Online",
    offline: "Brak odpowiedzi",
    unknown: "Nieustalony",
  };
  for (const device of monitoredDevices) {
    const metadata = JSON.stringify([device.id, device.hostName, device.ip, device.category,
      device.groupName, device.location,device.tags, device.notifyOnline, device.notifyOffline, device.monitorAutomatic, dependencyReasons.get(device.id),
      pendingMonitorUpdates.has(device.id)]);
    const existing = previousRows.get(String(device.id));
    if (existing && existing.dataset.metadata === metadata) {
      updateMonitorStatus(existing, device);
      updateMonitorNoteView(existing.querySelector(".monitor-note-cell"), device);
      desiredRows.push(existing);
      continue;
    }
    const row = document.createElement("tr");
    row.dataset.deviceId = String(device.id);
    row.dataset.status = device.pingDisabled ? "disabled" : pendingSingleRowPings.has(device.id)?"checking":device.statusCheckedAt ? device.status : "unchecked";
    row.dataset.metadata = metadata;
    const host = document.createElement("td");
    host.className = "host-cell";
    const hostName = document.createElement("button");
    hostName.type = "button";
    hostName.className = "monitor-host-name host-detail-trigger";
    hostName.textContent = device.hostName;
    hostName.prepend(categoryIcon(device.category));
    hostName.addEventListener("click", () => window.openMonitorReport(devices.find(item => item.id === device.id) || device));
    const details = document.createElement("small");
    details.className = "monitor-device-meta";
    details.textContent = [device.groupName || device.category, device.location]
      .filter(Boolean)
      .join(" · ");
    hostName.title = `${device.hostName} — otwórz raport dostępności`;
    hostName.setAttribute("aria-label", `Raport dostępności: ${device.hostName}`);
    details.title = details.textContent;
    host.append(hostName, makeDeviceAddress(device), details,deviceTagChips(device));
    if (device.monitorAutomatic) {
      const origin = document.createElement("small");
      origin.className = "monitor-automatic-origin";
      const sources = dependencyReasons.get(device.id) || [];
      origin.textContent = sources.length ? `Automatycznie · zależność dla: ${sources.join(", ")}` : "Automatycznie · brak aktywnej maszyny nadrzędnej";
      origin.title = origin.textContent + ". Wyłączenie maszyny nadrzędnej nie wyłącza tej maszyny.";
      origin.textContent = "Dodano automatycznie";
      host.append(origin);
    }
    row.append(host);

    const statusCell = document.createElement("td");
    const status = document.createElement("span");
    status.className = `status-badge monitor-status status-${device.pingDisabled ? "disabled" : device.status}`;
    status.textContent = device.pingDisabled ? "Ping wyłączony" : statusLabels[device.status] || statusLabels.unknown;
    statusCell.append(status);
    const checkedAt = document.createElement("small");
    checkedAt.className = "status-time";
    updateMonitorTime(checkedAt, device.statusCheckedAt);
    statusCell.append(checkedAt);
    row.append(statusCell);

    const latency = device.status === "online" && Number.isFinite(device.pingLatencyMs)
      ? `${device.pingLatencyMs < 1 ? "<1" : Number(device.pingLatencyMs.toFixed(1))} ms`
      : "—";
    const latencyCell = document.createElement("td");
    latencyCell.className = "monitor-latency";
    const latencyValue = document.createElement("span");
    latencyValue.className = device.status === "online"
      ? "monitor-latency-value monitor-latency-online"
      : "monitor-latency-value";
    latencyValue.textContent = latency;
    latencyCell.append(latencyValue);
    row.append(latencyCell);
    const monitorCell = document.createElement("td");
    const disableMonitor = document.createElement("button");
    disableMonitor.className = "monitor-action monitor-remove";
    disableMonitor.type = "button";
    disableMonitor.disabled = pendingMonitorUpdates.has(device.id);
    disableMonitor.textContent = "Wyłącz";
    disableMonitor.setAttribute("aria-label", `Wyłącz monitor: ${device.hostName}`);
    disableMonitor.addEventListener("click", () => saveMonitorSettings(device, {
      enabled: false,
      notifyOnline: Boolean(device.notifyOnline),
      notifyOffline: Boolean(device.notifyOffline),
    }));
    monitorCell.className = "monitor-actions";
    disableMonitor.textContent = "Wyłącz";
    disableMonitor.className = "monitor-text-action monitor-remove";
    monitorCell.append(disableMonitor);

    const notifications = document.createElement("td");
    notifications.className = "monitor-notifications";
    notifications.append(
      monitorToggle(device, "notifyOnline", "Powrót online", !device.monitorEnabled),
      monitorToggle(device, "notifyOffline", "Brak odpowiedzi", !device.monitorEnabled),
    );
    row.append(notifications);
    row.append(createMonitorNoteCell(device), monitorCell);
    row.classList.add("reportable-device-row");
    row.addEventListener("click",event=>{
      if(event.button!==0 || event.target.closest("button,a,input,label,select,textarea,[role=button],.monitor-note-text,[contenteditable=true]"))return;
      if(window.getSelection()?.toString())return;
      window.openMonitorReport(devices.find(item=>item.id===device.id)||device);
    });
    row.classList.toggle("monitor-row-offline", !device.pingDisabled && device.status === "offline");
    desiredRows.push(row);
  }
  const keep = new Set(desiredRows);
  for (const row of [...elements.monitorList.rows]) if (!keep.has(row)) row.remove();
  const focused = elements.monitorList.contains(document.activeElement) ? document.activeElement : null;
  const selection = focused && typeof focused.selectionStart === "number" ? [focused.selectionStart, focused.selectionEnd] : null;
  desiredRows.forEach((row, index) => {
    if (elements.monitorList.rows[index] !== row) elements.monitorList.insertBefore(row, elements.monitorList.rows[index] || null);
  });
  window.refreshMonitorExtras?.();
  if (focused?.isConnected && document.activeElement !== focused) {
    focused.focus({preventScroll:true});
    if (selection) focused.setSelectionRange(...selection);
  }
}

function notifyMonitorTransition(device, status) {
  const label = status === "online" ? "online" : "brak odpowiedzi";
  const message = `${device.hostName}: maszyna jest teraz ${label}.`;
  notify(message, status === "online" ? "success" : "danger");
  if ("Notification" in window && Notification.permission === "granted") {
    try {
      new Notification("Lanwatch — zmiana statusu", { body: message });
    } catch (error) {
      console.error("Nie udało się wyświetlić powiadomienia systemowego:", error);
    }
  }
}

function trackMonitorStatusChanges(nextDevices) {
  for (const device of nextDevices) {
    const status = device.notificationStatus || device.status;
    const previousStatus = knownMonitorStatuses.get(device.id);
    if (
      hasLoadedMonitorStatuses &&
      device.monitorEnabled &&
      previousStatus !== status &&
      (status === "online" || status === "offline") &&
      (status === "online" ? device.notifyOnline : device.notifyOffline)
    ) {
      notifyMonitorTransition(device, status);
    }
    if (status === "online" || status === "offline" || previousStatus === undefined) {
      knownMonitorStatuses.set(device.id, status);
    }
  }
  const deviceIds = new Set(nextDevices.map((device) => device.id));
  for (const deviceId of knownMonitorStatuses.keys()) {
    if (!deviceIds.has(deviceId)) knownMonitorStatuses.delete(deviceId);
  }
  hasLoadedMonitorStatuses = true;
}

function inventoryMetadataChanged(nextDevices) {
  if (nextDevices.length !== devices.length) return true;
  const currentDevices = new Map(devices.map((device) => [device.id, device]));
  const metadata = (item) => JSON.stringify([
    item.hostName,
    item.favorite,
    item.ip,item.temporaryIp,
    item.groupName,
    item.location,
    item.categoryId,
    item.category,
    item.lineNumber,
    item.numerator,
    item.description,item.tags,
    item.dependencyIds,
    item.monitorEnabled,
    item.notifyOnline,
    item.notifyOffline,
  ]);
  return nextDevices.some((device) => {
    const current = currentDevices.get(device.id);
    if (!current) return true;
    return metadata(device) !== metadata(current);
  });
}

async function refresh({ preserveInventory = false } = {}) {
  const version = ++refreshVersion;
  const loadMetadata = !preserveInventory || Date.now() - metadataRefreshedAt >= 60000;
  const waitingTimer = window.setTimeout(() => {
    if (version === refreshVersion) setConnectionState("waiting");
  }, 2000);
  try {
    const [nextDevices, nextCategories, nextLocations, summary, settings, actionSettings] = await Promise.all([
      api("/api/devices"),
      loadMetadata ? api("/api/categories") : categories,
      loadMetadata ? api("/api/locations") : locations,
      loadMetadata ? api("/api/summary") : {onlineTtlMs},
      loadMetadata ? api("/api/settings") : {sshUser},
      loadMetadata ? api("/api/device-actions/settings") : deviceActionSettings,
    ]);
    if (version !== refreshVersion) return;
    const canPreserveInventory = preserveInventory && !statusFilter && quickFilter !== "offline" && !inventoryMetadataChanged(nextDevices);
    trackMonitorStatusChanges(nextDevices);
    devices = nextDevices;
    if (loadMetadata) {
      categories = nextCategories;
      locations = nextLocations;
      sshUser = settings.sshUser;
      deviceActionSettings = actionSettings;
      onlineTtlMs = summary.onlineTtlMs;
      metadataRefreshedAt = Date.now();
      renderSettings();
      window.refreshMachineFeatureOptions?.();
      if (!document.getElementById("settings-view").classList.contains("d-none")) refreshBackupStatus();
    } else if (!canPreserveInventory) {
      renderNamedItems("category",categories); renderNamedItems("location",locations);
    }
    if (canPreserveInventory && !(typeof document !== "undefined" && document.getElementById("inventory-problem-groups")?.checked)) updateVisibleDeviceStatuses();
    else renderDevices();
    renderMonitor();
    scheduleStatusExpiry(onlineTtlMs);
    if (elements.deviceDialog.open) {
      updateDeviceIdentifierValidation();
      updateHostCategoryHint();
    }
    lastSuccessfulRefresh = new Date();
    setConnectionState("connected");
  } catch (error) {
    if (version === refreshVersion) setConnectionState("disconnected");
    throw error;
  } finally { window.clearTimeout(waitingTimer); }
}

async function saveMonitorSettings(device, settings) {
  if (pendingMonitorUpdates.has(device.id)) return;
  pendingMonitorUpdates.add(device.id);
  renderMonitor();
  try {
    if (
      (settings.notifyOnline || settings.notifyOffline) &&
      "Notification" in window &&
      Notification.permission === "default"
    ) {
      try {
        // A browser permission prompt can remain unanswered indefinitely.
        // Saving monitor settings must not wait for that prompt.
        Promise.resolve(Notification.requestPermission()).catch((error) => {
          console.error("Nie udało się poprosić o uprawnienie do powiadomień:", error);
        });
      } catch (error) {
        console.error("Nie udało się poprosić o uprawnienie do powiadomień:", error);
      }
    }
    await api(`/api/devices/${device.id}/monitor`, {
      method: "PUT",
      body: JSON.stringify(settings),
    });
    await refresh();
    notify("Ustawienia monitorowania zostały zapisane.");
  } catch (error) {
    notify(error.message, "danger");
    try {
      await refresh();
    } catch (refreshError) {
      notify(`Nie udało się odświeżyć ustawień: ${refreshError.message}`, "danger");
    }
  } finally {
    pendingMonitorUpdates.delete(device.id);
    renderMonitor();
  }
}

function scheduleLiveRefresh() {
  window.setTimeout(async () => {
    try {
      await refresh({ preserveInventory: true });
    } catch (error) {
      notify(error.message, "danger");
    } finally {
      scheduleLiveRefresh();
    }
  }, 5000);
}

let categorySelectionManual = false;
let initialCategoryValue = "";
let automaticCategoryValue = null;

function suggestedHostCategory(hostName) {
  const prefix = String(hostName || "").trim().charAt(0).toUpperCase();
  return {T:"Terminal",D:"Komputer",N:"Komputer",P:"drukarka",Z:"drukarka"}[prefix] || null;
}

function updateHostCategoryHint(apply = false) {
  const name = suggestedHostCategory(elements.deviceHostName.value);
  const hint = document.getElementById("host-category-hint");
  const button = document.getElementById("apply-host-category");
  button.hidden = true;
  if (!name) {
    if (apply && !categorySelectionManual && automaticCategoryValue !== null) {
      elements.categories.value = initialCategoryValue;
      automaticCategoryValue = null;
    }
    hint.textContent = "Podpowiedź kategorii: T — terminal, D/N — komputer, P/Z — drukarka.";
    return;
  }
  const category = categories.find(item => item.name.trim().toLocaleLowerCase("pl") === name.toLocaleLowerCase("pl"));
  if (!category) {
    if (apply && !categorySelectionManual && automaticCategoryValue !== null) {
      elements.categories.value = initialCategoryValue;
      automaticCategoryValue = null;
    }
    hint.textContent = `Podpowiedź: ${name}. Dodaj tę kategorię w Konfiguracji lub wybierz inną ręcznie.`;
    return;
  }
  if (apply && !categorySelectionManual) {
    elements.categories.value = String(category.id);
    automaticCategoryValue = String(category.id);
  }
  const selected = elements.categories.value === String(category.id);
  hint.textContent = selected ? `Kategoria zgodna z nazwą hosta: ${category.name}.` : `Sugerowana kategoria: ${category.name}. Zachowano Twój wybór.`;
  button.hidden = selected;
}

function openDeviceForm(device = null) {
  if (elements.saveDevice.disabled) return;
  elements.deviceForm.reset();
  document.getElementById("device-save-error").hidden = true;
  document.getElementById("save-and-add-next").classList.toggle("d-none", Boolean(device));
  document.getElementById("device-id").value = device?.id || "";
  document.getElementById("device-dialog-title").textContent =
    device ? "Edytuj maszynę" : "Dodaj maszynę";
  elements.dependencyCreateField.classList.toggle("d-none", Boolean(device));
  elements.deviceHostName.value = device?.hostName || "";
  elements.deviceIp.value = device?.ip || "";
  document.getElementById("group-name").value = device?.groupName || "";
  elements.locations.value = device?.location || (locations.length === 1 ? locations[0].name : "");
  document.getElementById("line-number").value = device?.lineNumber || "";
  document.getElementById("numerator").value = device?.numerator || "";
  document.getElementById("device-manufacturer").value = device?.manufacturer || "";
  document.getElementById("device-model").value = device?.model || "";
  document.getElementById("device-serial").value = device?.serialNumber || "";
  document.getElementById("device-inventory").value = device?.inventoryNumber || "";
  document.getElementById("device-photo-data").value = device?.devicePhotoData || "";
  document.getElementById("device-photo").value = "";
  document.getElementById("device-photo-status").textContent = device?.devicePhotoData ? "Zapisane zdjęcie zostanie zachowane, jeśli nie wybierzesz nowego." : "Zdjęcie jest opcjonalne i zostanie zapisane lokalnie w bazie LANWatch.";
  document.getElementById("device-description").value = device?.description || "";
  document.getElementById("device-tags").value=(device?.tags||[]).join(", ");
  window.prepareDeviceTemplate?.(device);
  elements.categories.value = device?.categoryId || categories[0]?.id || "";
  categorySelectionManual = Boolean(device);
  initialCategoryValue = elements.categories.value;
  automaticCategoryValue = null;
  updateHostCategoryHint();
  updateDeviceIdentifierValidation();
  renderDependencies(device?.dependencyIds || [], device?.id || null);
  elements.deviceDialog.showModal();
  elements.deviceHostName.focus();
}

function startNamedItemEdit(type, item) {
  const config = namedItemConfig[type];
  editingIds[type] = item.id;
  config.input.value = item.name;
  config.saveButton.textContent = "Zapisz";
  config.cancelButton.classList.remove("d-none");
  config.input.focus();
}

function resetNamedItemEdit(type) {
  const config = namedItemConfig[type];
  editingIds[type] = null;
  config.form.reset();
  config.saveButton.textContent = "Dodaj";
  config.cancelButton.classList.add("d-none");
}

async function saveNamedItem(type, event) {
  event.preventDefault();
  const config = namedItemConfig[type];
  const id = editingIds[type];
  const isEditing = id !== null;
  if (config.saveButton.disabled) return;
  config.saveButton.disabled = true;
  try {
    await api(
      isEditing ? `/api/${config.endpoint}/${id}` : `/api/${config.endpoint}`,
      {
        method: isEditing ? "PUT" : "POST",
        body: JSON.stringify({ name: config.input.value.trim() }),
      },
    );
    resetNamedItemEdit(type);
    await refresh();
    notify(isEditing
      ? `${config.labelCapitalized} została zaktualizowana.`
      : `${config.labelCapitalized} została dodana.`);
  } catch (error) {
    notify(error.message, "danger");
  } finally {
    config.saveButton.disabled = false;
  }
}

async function removeNamedItem(type, item) {
  const config = namedItemConfig[type];
  if (!window.confirm(`Czy na pewno usunąć ${config.label} „${item.name}”?`)) return;
  try {
    await api(`/api/${config.endpoint}/${item.id}`, { method: "DELETE" });
    if (editingIds[type] === item.id) resetNamedItemEdit(type);
    await refresh();
    notify(`${config.labelCapitalized} została usunięta.`);
  } catch (error) {
    notify(error.message, "danger");
  }
}

async function removeDevice(device) {
  if (!window.confirm(`Przenieść maszynę „${device.hostName}” do kosza? Jej dane będzie można przywrócić.`)) return;
  try {
    await api(`/api/devices/${device.id}`, { method: "DELETE" });
    await refresh();
    notify("Maszyna została przeniesiona do kosza.");
  } catch (error) {
    notify(error.message, "danger");
  }
}

async function refreshBackupStatus() {
  const label = document.getElementById("backup-state");
  label.textContent = "Sprawdzanie kopii…";
  try {
    const status = await api("/api/backups/status");
    label.dataset.state = status.error ? "error" : "saved";
    label.textContent = status.error ? `Ostatnia próba nieudana: ${status.error}` : status.active ? "Trwa wykonywanie kopii…" : status.lastSuccessAt ? "Kopia zapasowa jest dostępna" : "Nie ma jeszcze ukończonej kopii";
    document.getElementById("backup-last").textContent = status.lastSuccessAt ? new Date(status.lastSuccessAt).toLocaleString("pl-PL") : "—";
    document.getElementById("backup-path").textContent = status.latestFile || status.directory;
    document.getElementById("backup-count").textContent = `${status.count} łącznie (do 7 dziennych + 7 ręcznych)`;
  } catch (error) { label.dataset.state = "error"; label.textContent = error.message; }
}

async function saveSshSettings(event) {
  event.preventDefault();
  const button = elements.sshSettingsForm.querySelector("button[type=submit]");
  if (button.disabled) return;
  const status = document.getElementById("ssh-save-state");
  const draft = elements.sshUser.value;
  button.disabled = true; status.textContent = "Zapisywanie…"; status.dataset.state = "saving";
  try {
    const settings = await api("/api/settings", {method:"PUT",body:JSON.stringify({sshUser:draft.trim()})});
    sshUser = settings.sshUser;
    if (elements.sshUser.value === draft) {
      elements.sshUser.value = sshUser; sshSettingsDirty = false;
      status.textContent = "Zapisano";status.dataset.state = "saved";
    } else { status.textContent = "Niezapisane zmiany";status.dataset.state = "dirty"; }
  } catch (error) {
    status.textContent = error.message;status.dataset.state = "error";
  } finally { button.disabled = false; }
}

function pingRequestTimeout() {
  // Include queued monitoring and all potential group members/dependencies.
  return 30000 + Math.ceil(devices.length / (window.monitorRuntime?.settings.concurrency || 1)) * 17000;
}

async function pingDevice(device, button) {
  if (device.pingDisabled) { notify("Ping jest wyłączony dla tej maszyny.", "info"); return; }
  if(window.confirmPingSeries && !window.confirmPingSeries(device)) return;
  button.disabled = true;
  try {
    await api(`/api/devices/${device.id}/ping`, { method: "POST", timeoutMs: pingRequestTimeout() });
    await refresh({ preserveInventory: true });
  } catch (error) {
    notify(error.message, "danger");
  } finally {
    if (button.isConnected) button.disabled = false;
  }
}

async function pingVisibleDevices(button) {
  const deviceIds = devices.filter(device => visiblePageDeviceIds.includes(device.id) && !device.pingDisabled).map(device => device.id);
  if (!deviceIds.length) { notify("Brak maszyn z włączonym pingowaniem w tym widoku.", "info"); return; }
  if(window.confirmPingSeries && !window.confirmPingSeries(deviceIds)) return;
  button.disabled = true;
  try {
    await api("/api/ping", {
      method: "POST",
      body: JSON.stringify({ deviceIds }),
      timeoutMs: pingRequestTimeout(),
    });
    await refresh({ preserveInventory: true });
  } catch (error) {
    notify(error.message, "danger");
  } finally {
    if (button.isConnected) button.disabled = false;
  }
}

document.getElementById('inventory-tag-filter').addEventListener('change',()=>{currentPage=1;renderDevices();});
const problemGroupsInput=document.getElementById("inventory-problem-groups");
problemGroupsInput.checked=readPreference("lanwatch-problem-groups")==="true";
problemGroupsInput.addEventListener("change",()=>{
  savePreference("lanwatch-problem-groups",String(problemGroupsInput.checked));currentPage=1;renderDevices();
});
document.getElementById("collapse-all-groups").addEventListener("click",()=>{
  expandedGroups.clear();renderDevices();
});

document.getElementById("theme-toggle").addEventListener("click", () => {
  setTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
});

document.querySelectorAll(".main-nav-button").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".main-nav-button").forEach((tab) => {
      tab.classList.toggle("active", tab === button);
    });
    document.querySelectorAll(".view-panel").forEach((view) => {
      view.classList.toggle("d-none", view.id !== button.dataset.view);
    });
    if (button.dataset.view === "settings-view") {
      renderNamedItems("category",categories);renderNamedItems("location",locations);
      refreshBackupStatus();
    }
  });
});

document.getElementById("add-device").addEventListener("click", () => openDeviceForm());
document.getElementById("empty-add-device").addEventListener("click", () => openDeviceForm());
elements.deviceHostName.addEventListener("input", () => {
  updateDeviceIdentifierValidation();
  updateHostCategoryHint(true);
});
elements.categories.addEventListener("change", () => {
  categorySelectionManual = true;
  automaticCategoryValue = null;
  updateHostCategoryHint();
});
document.getElementById("apply-host-category").addEventListener("click", () => {
  categorySelectionManual = false;
  updateHostCategoryHint(true);
});
elements.deviceIp.addEventListener("input", updateDeviceIdentifierValidation);
const monitorSort = document.getElementById("monitor-offline-first");
monitorSort.checked = offlineFirst;
monitorSort.addEventListener("change", () => {
  offlineFirst = monitorSort.checked;
  savePreference("lanwatch-monitor-offline-first", String(offlineFirst));
  renderMonitor();
});
window.setInterval(() => {
  if (document.getElementById("monitor-view").classList.contains("d-none") || document.hidden) return;
  elements.monitorList.querySelectorAll(".status-time").forEach(element => updateMonitorTime(element, element.dataset.checkedAt));
}, 1000);
elements.sshSettingsForm.addEventListener("submit", saveSshSettings);
elements.sshUser.addEventListener("input", () => {
  sshSettingsDirty = true;
  const status=document.getElementById("ssh-save-state");status.textContent="Niezapisane zmiany";status.dataset.state="dirty";
});
document.getElementById("settings-theme").addEventListener("change",event => setTheme(event.target.value));
document.getElementById("backup-status-refresh").addEventListener("click",refreshBackupStatus);
document.querySelectorAll("[data-quick-filter]").forEach(button => button.addEventListener("click",()=>{
  quickFilter=button.dataset.quickFilter;statusFilter="";elements.filterStatus.value="";currentPage=1;renderDevices();
}));
elements.search.addEventListener("input", () => {
  currentPage = 1;
  renderDevices();
});
elements.pingVisibleDevices.addEventListener("click", () => {
  pingVisibleDevices(elements.pingVisibleDevices);
});
elements.filterCategory.addEventListener("change", () => {
  categoryFilter = elements.filterCategory.value;
  currentPage = 1;
  renderDevices();
});
elements.filterLocation.addEventListener("change", () => {
  locationFilter = elements.filterLocation.value;
  currentPage = 1;
  renderDevices();
});
elements.filterStatus.addEventListener("change", () => {
  statusFilter = elements.filterStatus.value;
  if (quickFilter === "offline") quickFilter = "all";
  currentPage = 1;
  renderDevices();
});
elements.previousPage.addEventListener("click", () => {
  currentPage = Math.max(1, currentPage - 1);
  renderDevices();
});
elements.nextPage.addEventListener("click", () => {
  currentPage += 1;
  renderDevices();
});
elements.pageSize.addEventListener("change", () => {
  const selectedSize = Number(elements.pageSize.value);
  if (!allowedPageSizes.includes(selectedSize)) {
    notify("Nieprawidłowa liczba pozycji na stronie.", "danger");
    elements.pageSize.value = String(pageSize);
    return;
  }
  pageSize = selectedSize;
  currentPage = 1;
  savePreference("lanwatch-page-size", String(pageSize));
  renderDevices();
});
elements.dependencySearch.addEventListener("input", renderDependencyOptions);
elements.dependencyManagerSearch.addEventListener("input", renderDependencyManager);
elements.saveDependencies.addEventListener("click", saveDeviceDependencies);
elements.categoryForm.addEventListener("submit", (event) => saveNamedItem("category", event));
elements.locationForm.addEventListener("submit", (event) => saveNamedItem("location", event));
namedItemConfig.category.cancelButton.addEventListener("click", () => resetNamedItemEdit("category"));
namedItemConfig.location.cancelButton.addEventListener("click", () => resetNamedItemEdit("location"));

async function saveDevice(event) {
  event.preventDefault();
  if (elements.saveDevice.disabled) return;
  updateDeviceIdentifierValidation();
  if (!elements.deviceForm.reportValidity()) {
    notify("Sprawdź wymagane pola i popraw wskazane wartości.", "warning");
    return;
  }
  const id = document.getElementById("device-id").value;
  const addNext = event.type === "submit" &&
    event.submitter?.id === "save-and-add-next" &&
    !id;
  const formData = new FormData(elements.deviceForm);
  const device = Object.fromEntries(formData.entries());
  device.tags=document.getElementById("device-tags").value.split(",").map(v=>v.trim()).filter(Boolean);
  device.devicePhotoData=document.getElementById("device-photo-data").value;
  if (!id) device.dependencyIds = Array.from(selectedDependencyIds);
  const nextDefaults = {
    groupName: device.groupName,
    location: device.location,
    categoryId: device.categoryId,
  };
  const errorMessage = document.getElementById("device-save-error");
  errorMessage.hidden = true;
  elements.saveDevice.disabled = true;
  elements.saveDevice.textContent = "Zapisywanie…";
  document.getElementById("save-and-add-next").disabled = true;
  try {
    await api(id ? `/api/devices/${id}` : "/api/devices", {
      method: id ? "PUT" : "POST",
      body: JSON.stringify(device),
    });
    // The write has completed; a failed list refresh must not look like a failed write.
    if (!addNext) elements.deviceDialog.close();
    try {
      await refresh();
    } catch (error) {
      const warning = `Maszyna została zapisana, ale nie udało się odświeżyć listy. ${error.message}`;
      if (addNext) {
        elements.deviceDialog.close();
      }
      notify(warning, "warning");
      return;
    }
    if (addNext) {
      elements.deviceForm.reset();
      document.getElementById("group-name").value = nextDefaults.groupName;
      elements.locations.value = nextDefaults.location;
      elements.categories.value = nextDefaults.categoryId;
      categorySelectionManual = false;
      initialCategoryValue = elements.categories.value;
      automaticCategoryValue = null;
      updateHostCategoryHint();
      updateDeviceIdentifierValidation();
      renderDependencies();
      elements.deviceHostName.focus();
      notify("Maszyna została dodana. Możesz wprowadzić następny element.");
    } else {
      elements.deviceDialog.close();
      notify(id ? "Zmiany maszyny zostały zapisane." : "Maszyna została dodana.");
    }
  } catch (error) {
    errorMessage.textContent = error.message;
    errorMessage.hidden = false;
    errorMessage.scrollIntoView({ block: "nearest" });
  } finally {
    elements.saveDevice.disabled = false;
    elements.saveDevice.textContent = "Zapisz maszynę";
    document.getElementById("save-and-add-next").disabled = false;
  }
}

elements.deviceForm.addEventListener("submit", saveDevice);

document.querySelectorAll("[data-close]").forEach((button) => {
  button.addEventListener("click", () => {
    document.getElementById(button.dataset.close).close();
  });
});

setTheme(readPreference("lanwatch-theme") || "light");
refresh()
  .then(scheduleLiveRefresh)
  .catch((error) => {
    notify(error.message, "danger");
    scheduleLiveRefresh();
  });


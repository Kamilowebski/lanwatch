const fs = require("node:fs");
const http = require("node:http");
const net = require("node:net");
const {validateLocalRequest,setSecurityHeaders,parseBoundedJson}=require("./security");
const { isValidIPv4 } = require("./public/ipv4");
const path = require("node:path");
const { version: appVersion } = require("./package.json");
const { randomUUID } = require("node:crypto");
const { monitorEventLoopDelay } = require("node:perf_hooks");
const databaseFile = process.env.DB_PATH ? path.resolve(process.env.DB_PATH) : path.join(__dirname,"data","lanwatch.sqlite");
const logDirectory = path.join(path.dirname(databaseFile),"logs");
const diagnostics = require("./diagnostics").createLogger(logDirectory);
const {
  getTigerVncSettings, updateTigerVncSettings, getDeviceActionSettings, updateDeviceActionSettings,
  updateDeviceTags,eraseTrashDevice,machineTools,trashDevice,restoreDevice,compareDeviceReports,workspaceStore,backupDatabase, getMonitorSettings,setMonitorSettings,
  getHistorySettings,setHistorySettings,pruneDeviceHistory,getDeviceReportData,getDeviceChanges,updateDeviceFavorite,
  importDeviceRows, bulkUpdateDevices, importDeviceIps, createImportedDevices,
  snippetStore,
  checklistStore,
  updateMonitorNote, getDeviceReport,
  createCategory,
  createDevice,
  createLocation,
  deleteCategory,
  deleteDevice,
  deleteLocation,
  getCategories,
  getDevice,
  getDeviceHistory,
  getDevices,
  getLocations,
  getAppSettings,
  getSummary,
  saveDeviceStatus,
  updateCategory,
  updateDevice,
  updateDeviceDependencies,
  updateDeviceVisibility,
  updateDevicePingDisabled,
  updateDeviceMonitor,
  updateLocation,
  updateSshUser,
} = require("./database");
const { pingLocalTarget } = require("./ping");
const { parseDeviceCsv, exportDeviceCsv } = require("./device-csv");
const { startVncTunnel, startSshSession } = require("./terminal");
const { validateViewerPath, startTigerVnc } = require("./vnc");
const lanScanner = require("./lan-scanner");

const port = Number(process.env.PORT) || 3000;
const host = "127.0.0.1";
const {isPaused: isMonitorPaused} = require("./monitoring");
const publicDirectory = path.join(__dirname, "public");
const staticFiles = {
  "/favicon.svg": { file: "favicon.svg", type: "image/svg+xml; charset=utf-8" },
  "/": { file: "index.html", type: "text/html; charset=utf-8" },
  "/vendor/bootstrap-5.3.8.min.css": {file:"vendor/bootstrap-5.3.8.min.css",type:"text/css; charset=utf-8"},
  "/clipboard.js": {file:"clipboard.js",type:"text/javascript; charset=utf-8"},
  "/machine-features.js": {file:"machine-features.js",type:"text/javascript; charset=utf-8"},
  "/machine-card.js": {file:"machine-card.js",type:"text/javascript; charset=utf-8"},
  "/machine-card.css": {file:"machine-card.css",type:"text/css; charset=utf-8"},
  "/vendor/qrcode.min.js": {file:"vendor/qrcode.min.js",type:"text/javascript; charset=utf-8"},
  "/workspace-tools.js": {file:"workspace-tools.js",type:"text/javascript; charset=utf-8"},
  "/layout.js": {file:"layout.js",type:"text/javascript; charset=utf-8"},
  "/monitoring-controls.js": {file:"monitoring-controls.js",type:"text/javascript; charset=utf-8"},
  "/insights.js": {file:"insights.js",type:"text/javascript; charset=utf-8"},
  "/ip-import.js": {file:"ip-import.js",type:"text/javascript; charset=utf-8"},
  "/inventory-tools.js": {file:"inventory-tools.js",type:"text/javascript; charset=utf-8"},
  "/ipv4.js": {file:"ipv4.js",type:"text/javascript; charset=utf-8"},
  "/snippets.js": {file:"snippets.js",type:"text/javascript; charset=utf-8"},
  "/checklists.js": {file:"checklists.js",type:"text/javascript; charset=utf-8"},
  "/lan-scanner.js": {file:"lan-scanner.js",type:"text/javascript; charset=utf-8"},
  "/lan-scanner.css": {file:"lan-scanner.css",type:"text/css; charset=utf-8"},
  "/report.js": {file:"report.js",type:"text/javascript; charset=utf-8"},
  "/diagnostics.js": { file: "diagnostics.js", type: "text/javascript; charset=utf-8" },
  "/tigervnc.js": { file: "tigervnc.js", type: "text/javascript; charset=utf-8" },
  "/app.js": { file: "app.js", type: "text/javascript; charset=utf-8" },
  "/modern.css": { file: "modern.css", type: "text/css; charset=utf-8" },
  "/styles.css": { file: "styles.css", type: "text/css; charset=utf-8" },
};
const activePings = new Map();
let runningPings = 0;
const pingWaiters = [];
let monitorPollActive = false;
let lastCycleStarted = null, lastCycleFinished = null, lastCycleDurationMs = null;
let cycleTotal = 0, cycleCompleted = 0, lastCycleScheduled = Date.now();
function pingSettings() { return typeof getMonitorSettings === "function" ? getMonitorSettings() : {concurrency:8,attempts:3}; }
function drainPingQueue() {
  while (pingWaiters.length && runningPings < pingSettings().concurrency) { runningPings++; pingWaiters.shift().resolve(); }
}
let monitorTimer;
let backupTimer;
let historyTimer;
function cleanHistory() {
  pruneDeviceHistory().catch(error=>diagnostics.log("error","history.cleanup_error",{message:error.message}));
}

let backupActive = false;
let lastBackupError = null;
async function runBackup(manual=false) {
  if (backupActive) {if(manual)throw new HttpError(409,"Kopia jest już wykonywana.");return;}
  backupActive = true;
  const started = Date.now();
  diagnostics.log("info","backup.started");
  try {
    const file=await backupDatabase(manual);
    lastBackupError = null;
    diagnostics.log("info","backup.finished",{durationMs:Date.now()-started});
    return {file};
  }
  catch (error) { lastBackupError = error.message; diagnostics.log("error","backup.error",{message:error.message,stack:error.stack});if(manual)throw error; }
  finally { backupActive = false; }
}

async function checkDevice(device, priority = false) {
  if (device.pingDisabled) return { deviceId: device.id, hostName: device.hostName, status: "disabled", skipped: true, pingDisabled: true };
  const key = `${device.auditUid || device.id}:${device.id}:${device.hostName}:${device.ip}`;
  if (activePings.has(key)) {
    if (priority) {
      const index = pingWaiters.findIndex(item => item.key === key);
      if (index >= 0 && !pingWaiters[index].priority) {
        const [item] = pingWaiters.splice(index, 1);
        item.priority = true;
        const firstAutomatic = pingWaiters.findIndex(entry => !entry.priority);
        pingWaiters.splice(firstAutomatic < 0 ? pingWaiters.length : firstAutomatic, 0, item);
      }
    }
    return activePings.get(key);
  }
  const job = (async () => {
    let queued;
    if (runningPings >= pingSettings().concurrency) {
      await new Promise((resolve) => {
        const item = queued = {key, resolve, priority};
        const firstAutomatic = priority ? pingWaiters.findIndex(entry => !entry.priority) : -1;
        pingWaiters.splice(firstAutomatic < 0 ? pingWaiters.length : firstAutomatic, 0, item);
      });
    } else {
      runningPings += 1;
    }
    try {
      if (!priority && !queued?.priority && typeof isMonitorPaused === "function") {
        const current = getDevice(device.id);
        if (!current?.monitorEnabled || isMonitorPaused(current,getMonitorSettings())) return {deviceId:device.id,skipped:true};
      }
      const result = await pingLocalTarget(device.ip || device.hostName, pingSettings().attempts);
      const checkedResult = {
        ...result, deviceId: device.id, hostName: device.hostName,
        checkedAt: new Date().toISOString(),
      };
      const current = getDevice(device.id);
      if (current && current.auditUid === device.auditUid && current.hostName === device.hostName && current.ip === device.ip) {
        if (current.status !== checkedResult.status) {
          diagnostics.log(checkedResult.status === "unknown" ? "warn" : "info", "ping.status_changed", {
            deviceId: device.id, hostName: device.hostName, target: checkedResult.target,
            previousStatus: current.status || "unknown", status: checkedResult.status,
            message: checkedResult.message || undefined, latencyMs: checkedResult.latencyMs,
          });
        }
        if (checkedResult.status === "unknown") diagnostics.log("warn", "ping.check_warning", {
          deviceId: device.id, hostName: device.hostName, target: checkedResult.target,
          message: checkedResult.message,
        });
        saveDeviceStatus(device.id, checkedResult);
      }
      return checkedResult;
    } finally {
      runningPings -= 1;
      drainPingQueue();
    }
  })();
  activePings.set(key, job);
  try { return await job; }
  finally { activePings.delete(key); }
}

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function sendJson(response, status, data) {
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  response.end(JSON.stringify(data));
}

function readJson(request) {
  return new Promise((resolve,reject)=>{
    const pathname=String(request.url).split('?')[0];
    const limit=pathname.startsWith('/api/checklists')?16*1024*1024:pathname==='/api/snippets/import'?900000:pathname.startsWith('/api/devices/import')?2*1024*1024:(pathname==='/api/devices'||/^\/api\/devices\/\d+$/.test(pathname))?3*1024*1024:1024*1024;
    let bytes=0,done=false,chunks=[];
    const tooLarge=()=>{done=true;chunks=[];request.resume();reject(new HttpError(413,'Przesłane dane są zbyt duże.'));};
    request.on('error',error=>{if(!done){done=true;chunks=[];reject(error);}});
    if(Number(request.headers['content-length'])>limit){tooLarge();return;}
    request.on('data',chunk=>{if(done)return;bytes+=chunk.length;if(bytes>limit){tooLarge();return;}chunks.push(chunk);});
    request.on('end',()=>{if(done)return;done=true;try{resolve(parseBoundedJson(Buffer.concat(chunks).toString('utf8')));}catch(error){reject(error);}finally{chunks=[];}});
  });
}

function validateDevice(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new HttpError(400, "Nieprawidłowe dane maszyny.");
  }

  const requiredTextFields = ["hostName", "location"];
  for (const field of requiredTextFields) {
    if (typeof input[field] !== "string" || !input[field].trim()) {
      throw new HttpError(400, "Uzupełnij nazwę hosta i lokalizację.");
    }
  }

  const textFields = [
    "hostName",
    "ip",
    "groupName",
    "location",
    "description",
    "lineNumber",
    "numerator",
    "manufacturer",
    "model",
    "serialNumber",
    "inventoryNumber",
  ];
  const device = {};
  for (const field of textFields) {
    const value = input[field] === undefined ? "" : input[field];
    if (typeof value !== "string" || value.length > (field === "description" ? 5000 : 255)) {
      throw new HttpError(400, "Nieprawidłowa wartość jednego z pól maszyny.");
    }
    device[field] = value.trim();
  }

  const photo = input.devicePhotoData === undefined ? "" : input.devicePhotoData;
  if (typeof photo !== "string" || photo.length > 2200000 || (photo && !/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(photo))) {
    throw new HttpError(400, "Zdjęcie musi być plikiem JPG, PNG lub WebP o rozmiarze do 1,5 MB.");
  }
  device.devicePhotoData = photo;

  if (device.ip && !isValidIPv4(device.ip)) {
    throw new HttpError(400, "Podaj poprawny adres IPv4, np. 192.168.1.10, albo pozostaw pole puste. IPv6 nie jest obsługiwany.");
  }
  const categoryId = Number(input.categoryId);
  if (!Number.isSafeInteger(categoryId) || categoryId < 1) {
    throw new HttpError(400, "Wybierz prawidłową kategorię.");
  }
  device.categoryId = categoryId;

  if (input.dependencyIds !== undefined) {
    device.dependencyIds = validateDependencyIds(input.dependencyIds);
  }
  if(input.tags!==undefined)device.tags=machineTools.validateTags(input.tags);
  return device;
}

function validateDependencyIds(dependencyIds) {
  if (
    !Array.isArray(dependencyIds) ||
    dependencyIds.some((id) => !Number.isSafeInteger(Number(id)) || Number(id) < 1)
  ) {
    throw new HttpError(400, "Nieprawidłowa lista zależności.");
  }
  return [...new Set(dependencyIds.map(Number))];
}

function validateDependencyUpdate(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new HttpError(400, "Nieprawidłowa lista zależności.");
  }
  return validateDependencyIds(input.dependencyIds);
}

function validateNamedItem(input, label) {
  if (
    !input ||
    typeof input !== "object" ||
    Array.isArray(input) ||
    typeof input.name !== "string" ||
    !input.name.trim() ||
    input.name.length > 100
  ) {
    throw new HttpError(400, `Podaj nazwę ${label} (maksymalnie 100 znaków).`);
  }
  return input.name.trim();
}

function validateSshUsername(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new HttpError(400, "Nieprawidłowe ustawienia SSH.");
  }
  const username = input.sshUser;
  if (
    typeof username !== "string" ||
    username.length > 64 ||
    (username.trim() && !/^[A-Za-z0-9_.][A-Za-z0-9_.-]{0,63}$/.test(username.trim()))
  ) {
    throw new HttpError(400, "Nazwa użytkownika SSH może zawierać litery, cyfry, kropki, myślniki i podkreślenia, ale nie może zaczynać się od myślnika.");
  }
  return username.trim();
}

function validateMonitorSettings(input) {
  if (
    !input ||
    typeof input !== "object" ||
    Array.isArray(input) ||
    ["enabled", "notifyOnline", "notifyOffline"].some((key) => typeof input[key] !== "boolean")
  ) {
    throw new HttpError(400, "Nieprawidłowe ustawienia monitorowania.");
  }
  return {
    enabled: input.enabled,
    notifyOnline: input.notifyOnline,
    notifyOffline: input.notifyOffline,
  };
}

function isLoopbackAddress(address) {
  if (!address) return false;
  const normalized = address.toLowerCase().replace(/^::ffff:/, "");
  if (normalized === "::1") return true;
  return normalized.startsWith("127.") && net.isIP(normalized) === 4;
}

function isLocalOrigin(request) {
  if (!request.headers.origin || !request.headers.host) return false;
  try {
    const origin = new URL(request.headers.origin);
    const originHost = origin.hostname.replace(/^\[|\]$/g, "").toLowerCase();
    return origin.protocol === "http:"
      && origin.host.toLowerCase() === request.headers.host.toLowerCase()
      && (originHost === "localhost" || isLoopbackAddress(originHost));
  } catch {
    return false;
  }
}

function assertLocalTerminalRequest(request, feature = "Funkcje SSH") {
  if (
    !isLoopbackAddress(request.socket.remoteAddress) ||
    !isLocalOrigin(request)
  ) {
    throw new HttpError(403, `${feature} są dostępne wyłącznie lokalnie z aplikacji Lanwatch.`);
  }
}

function getTerminalDevice(id) {
  const device = getDevice(id);
  if (!device) throw new HttpError(404, "Nie znaleziono maszyny.");
  if (device.category.toLocaleLowerCase("pl") !== "terminal") {
    throw new HttpError(400, "Funkcje SSH są dostępne tylko dla kategorii Terminal.");
  }
  return device;
}

async function pingDeviceAndDependencies(deviceId) {
  const devices = getDevices();
  const devicesById = new Map(devices.map((device) => [device.id, device]));
  const device = devicesById.get(deviceId);
  if (!device) throw new HttpError(404, "Nie znaleziono maszyny.");

  const groupName = device.groupName.trim().toLocaleLowerCase("pl");
  const groupMembers = groupName
    ? devices.filter((item) => item.groupName.trim().toLocaleLowerCase("pl") === groupName)
    : [device];
  const targetIds = [
    device.id,
    ...groupMembers.filter((item) => item.id !== device.id).map((item) => item.id),
    ...groupMembers.flatMap((item) => item.dependencyIds),
  ];
  const targets = [...new Set(targetIds)].map((id) => devicesById.get(id)).filter(target => target && !target.pingDisabled);
  return Promise.all(targets.map(target => checkDevice(target, true)));
}

async function pingSelectedDevices(deviceIds,groupMemberIds=null) {
  const devices = getDevices();
  const devicesById = new Map(devices.map((device) => [device.id, device]));
  if (deviceIds.some((id) => !devicesById.has(id))) {
    throw new HttpError(404, "Nie znaleziono jednej z wybranych maszyn.");
  }

  const targets = deviceIds.map(id => devicesById.get(id)).filter(device => !device.pingDisabled);
  const results=await Promise.all(targets.map(device => checkDevice(device, true)));
  const summary={online:0,offline:0,unknown:0};
  for(const result of results)summary[result.status in summary?result.status:'unknown']++;
  const finishedAt=new Date().toISOString();
  if(groupMemberIds)workspaceStore.saveSummary(groupMemberIds.map(id=>devicesById.get(id)),summary,finishedAt);
  return {checked:targets.length,skipped:deviceIds.length-targets.length,summary,finishedAt};
}

async function pollMonitoredDevices() {
  if (monitorPollActive) return;
  monitorPollActive = true;
  const started = Date.now();
  lastCycleStarted = new Date(started).toISOString();
  cycleCompleted = 0;
  try {
    const settings=getMonitorSettings();
    const monitored = getDevices().filter((device) => device.monitorEnabled && !device.pingDisabled && !isMonitorPaused(device,settings));
    cycleTotal=monitored.length;
    if(monitored.length) diagnostics.log("info","monitor.started",{devices:monitored.length});
    const results = await Promise.allSettled(monitored.map(async device => {const result=await checkDevice(device);if(!result.skipped)cycleCompleted++;return result;}));
    const failures = results.filter(result=>result.status === "rejected");
    for(const failure of failures) diagnostics.log("error","monitor.device_error",{
      message:failure.reason?.message,stack:failure.reason?.stack});
    if(monitored.length) diagnostics.log("info","monitor.finished",{
      devices:monitored.length,errors:failures.length,durationMs:Date.now()-started});
  } catch (error) {
    diagnostics.log("error","monitor.error",{message:error.message,stack:error.stack});
  } finally {
    monitorPollActive = false;
    lastCycleFinished = new Date().toISOString();
    lastCycleDurationMs = Date.now()-started;
  }
}

function monitoringRuntime() {
  const settings=getMonitorSettings();
  return {settings, running:monitorPollActive, active:runningPings, queued:pingWaiters.length,
    cycleTotal,cycleCompleted,lastCycleStarted,lastCycleFinished,lastCycleDurationMs,
    nextCycleAt:settings.paused?null:new Date(Math.max(Date.now(),lastCycleScheduled+settings.intervalSeconds*1000)).toISOString()};
}

async function handleApi(request, response, pathname) {
  const historyMatch = pathname.match(/^\/api\/devices\/(\d+)\/history$/);
  if (historyMatch && request.method === "GET") {
    const url = new URL(request.url, "http://localhost");
    const before = url.searchParams.has("before") ? Number(url.searchParams.get("before")) : Number.MAX_SAFE_INTEGER;
    if (!Number.isSafeInteger(before) || before < 1) {
      throw new HttpError(400, "Nieprawidłowa strona historii.");
    }
    sendJson(response, 200, getDeviceHistory(Number(historyMatch[1]), before));
    return;
  }

  if (!["GET", "HEAD"].includes(request.method)) {
    if (["PUT", "POST"].includes(request.method) &&
        (Number(request.headers["content-length"]) > 0 || request.headers["transfer-encoding"]) &&
        request.headers["content-type"]?.split(";")[0].trim().toLowerCase() !== "application/json") {
      throw new HttpError(415, "Wymagany format application/json.");
    }
  }

  if (pathname === "/api/lan-scanner/config" && request.method === "GET") {
    sendJson(response, 200, { config: lanScanner.getConfig(), history: lanScanner.getHistory() }); return;
  }
  if (pathname === "/api/lan-scanner/config" && request.method === "PUT") {
    assertLocalTerminalRequest(request, "Konfiguracja LAN Scanner");
    const body = await readJson(request);
    sendJson(response, 200, lanScanner.updateConfig(body)); return;
  }
  if (pathname === "/api/lan-scanner/network" && request.method === "POST") {
    assertLocalTerminalRequest(request, "LAN Scanner");
    const body = await readJson(request);
    sendJson(response, 202, await lanScanner.startNetworkScan(body)); return;
  }
  if (pathname === "/api/lan-scanner/ports" && request.method === "POST") {
    assertLocalTerminalRequest(request, "LAN Scanner");
    const body = await readJson(request);
    sendJson(response, 202, await lanScanner.startPortScan(body)); return;
  }
  const scannerJobMatch = pathname.match(/^\/api\/lan-scanner\/jobs\/([a-f0-9-]+)(\/stop)?$/);
  if (scannerJobMatch && request.method === "GET" && !scannerJobMatch[2]) {
    sendJson(response, 200, lanScanner.getJobStatus(scannerJobMatch[1])); return;
  }
  if (scannerJobMatch && request.method === "POST" && scannerJobMatch[2]) {
    assertLocalTerminalRequest(request, "LAN Scanner");
    await readJson(request);
    sendJson(response, 200, lanScanner.stopJob(scannerJobMatch[1])); return;
  }
  if (pathname === "/api/lan-scanner/import" && request.method === "POST") {
    assertLocalTerminalRequest(request, "Dodawanie urządzenia ze skanera");
    const body = await readJson(request);
    if (!body || typeof body !== "object" || Array.isArray(body) || typeof body.hostName !== "string" ||
        typeof body.ip !== "string" || typeof body.location !== "string") {
      throw new HttpError(400, "Uzupełnij nazwę, IPv4, kategorię i lokalizację.");
    }
    lanScanner.assertAllowed(body.ip.trim(), lanScanner.getConfig());
    const device = validateDevice({
      hostName: body.hostName, ip: body.ip, groupName: "", location: body.location,
      description: "", lineNumber: "", numerator: "", categoryId: Number(body.categoryId), dependencyIds: [],
    });
    const created = createDevice(device);
    sendJson(response, 201, { id: created.id, hostName: created.hostName, ip: created.ip }); return;
  }
  if(pathname==='/api/templates'&&request.method==='GET'){sendJson(response,200,{items:machineTools.templates()});return;}
  if(pathname==='/api/templates'&&request.method==='POST'){sendJson(response,201,machineTools.saveTemplate(await readJson(request)));return;}
  const templateMatch=pathname.match(/^\/api\/templates\/([a-f0-9-]+)$/);
  if(templateMatch&&request.method==='DELETE'){machineTools.deleteTemplate(templateMatch[1]);sendJson(response,200,{ok:true});return;}
  if(pathname==='/api/trash'&&request.method==='GET'){sendJson(response,200,{items:machineTools.trash()});return;}
  const trashMatch=pathname.match(/^\/api\/trash\/([a-f0-9-]+)(\/restore)?$/);
  if(trashMatch&&trashMatch[2]&&request.method==='POST'){sendJson(response,200,restoreDevice(trashMatch[1]));return;}
  if(trashMatch&&!trashMatch[2]&&request.method==='DELETE'){eraseTrashDevice(trashMatch[1]);sendJson(response,200,{ok:true});return;}
  const tagsMatch=pathname.match(/^\/api\/devices\/(\d+)\/tags$/);
  if(tagsMatch&&request.method==='PUT'){sendJson(response,200,updateDeviceTags(Number(tagsMatch[1]),(await readJson(request))?.tags));return;}
  const journalMatch=pathname.match(/^\/api\/devices\/(\d+)\/journal(?:\/(\d+))?$/);
  if(journalMatch){const id=Number(journalMatch[1]);if(!getDevice(id))throw new HttpError(404,'Nie znaleziono maszyny.');
   if(request.method==='GET'){const before=Number(new URL(request.url,'http://localhost').searchParams.get('before')||Number.MAX_SAFE_INTEGER);if(!Number.isSafeInteger(before)||before<1)throw new HttpError(400,'Nieprawidłowa strona.');sendJson(response,200,machineTools.journal(id,before));return;}
   if(request.method==='POST'&&!journalMatch[2]){sendJson(response,201,machineTools.addNote(id,(await readJson(request))?.body));return;}
   if(request.method==='DELETE'&&journalMatch[2]){machineTools.deleteNote(id,Number(journalMatch[2]));sendJson(response,200,{ok:true});return;}
  }
  const compareMatch=pathname.match(/^\/api\/devices\/(\d+)\/compare$/);
  if(compareMatch&&request.method==='GET'){const p=new URL(request.url,'http://localhost').searchParams;sendJson(response,200,{items:compareDeviceReports(Number(compareMatch[1]),[{from:p.get('fromA'),to:p.get('toA')},{from:p.get('fromB'),to:p.get('toB')}])});return;}

  if(pathname==="/api/saved-views" && request.method==="GET"){sendJson(response,200,{items:workspaceStore.listViews()});return;}
  if(pathname==="/api/saved-views" && request.method==="POST"){sendJson(response,201,workspaceStore.saveView(await readJson(request)));return;}
  const viewMatch=pathname.match(/^\/api\/saved-views\/([a-f0-9-]+)$/);
  if(viewMatch&&request.method==="DELETE"){workspaceStore.deleteView(viewMatch[1]);sendJson(response,200,{ok:true});return;}
  if(pathname==="/api/group-summaries"&&request.method==="GET"){sendJson(response,200,{items:workspaceStore.summaries()});return;}
  if(pathname==="/api/checklists/categories"&&request.method==="GET"){sendJson(response,200,{items:checklistStore.listCategories()});return;}
  if(pathname==="/api/checklists/categories"&&request.method==="POST"){sendJson(response,201,{items:checklistStore.saveCategory(await readJson(request))});return;}
  const checklistCategoryMatch=pathname.match(/^\/api\/checklists\/categories\/([^/]+)$/);
  if(checklistCategoryMatch&&request.method==="PUT"){const body=await readJson(request);body.oldName=decodeURIComponent(checklistCategoryMatch[1]);sendJson(response,200,{items:checklistStore.saveCategory(body)});return;}
  if(checklistCategoryMatch&&request.method==="DELETE"){const p=new URL(request.url,"http://localhost").searchParams;sendJson(response,200,{items:checklistStore.deleteCategory(decodeURIComponent(checklistCategoryMatch[1]),p.get("replacement")||"Ogólne")});return;}
  if(pathname==="/api/checklists/devices"&&request.method==="GET"){sendJson(response,200,{items:checklistStore.getDevices()});return;}
  if(pathname==="/api/checklists/runs"&&request.method==="GET"){const filter=new URL(request.url,"http://localhost").searchParams.get("filter")||"all";sendJson(response,200,{items:checklistStore.listRuns(filter)});return;}
  if(pathname==="/api/checklists/runs"&&request.method==="POST"){const body=await readJson(request);if(typeof body.checklistId!=="string")throw new HttpError(400,"Wybierz checklistę.");sendJson(response,201,checklistStore.startRun(body.checklistId,body));return;}
  const checklistRunMatch=pathname.match(/^\/api\/checklists\/runs\/([a-f0-9-]+)$/);
  if(checklistRunMatch&&request.method==="GET"){sendJson(response,200,checklistStore.getRun(checklistRunMatch[1]));return;}
  if(checklistRunMatch&&request.method==="PUT"){sendJson(response,200,checklistStore.updateRun(checklistRunMatch[1],await readJson(request)));return;}
  const checklistDuplicateMatch=pathname.match(/^\/api\/checklists\/([a-f0-9-]+)\/duplicate$/);
  if(checklistDuplicateMatch&&request.method==="POST"){await readJson(request);sendJson(response,201,checklistStore.duplicate(checklistDuplicateMatch[1]));return;}
  const checklistVersionsMatch=pathname.match(/^\/api\/checklists\/([a-f0-9-]+)\/versions$/);
  if(checklistVersionsMatch&&request.method==="GET"){sendJson(response,200,{items:checklistStore.versions(checklistVersionsMatch[1])});return;}
  if(pathname==="/api/checklists"&&request.method==="GET"){sendJson(response,200,{items:checklistStore.list()});return;}
  if(pathname==="/api/checklists"&&request.method==="POST"){sendJson(response,201,checklistStore.create(await readJson(request)));return;}
  const checklistMatch=pathname.match(/^\/api\/checklists\/([a-f0-9-]+)$/);
  if(checklistMatch&&request.method==="PUT"){sendJson(response,200,checklistStore.update(checklistMatch[1],await readJson(request)));return;}
  if(checklistMatch&&request.method==="DELETE"){checklistStore.delete(checklistMatch[1]);sendJson(response,200,{ok:true});return;}
  const eventMatch=pathname.match(/^\/api\/devices\/(\d+)\/events$/);
  if(eventMatch&&request.method==="GET"){
    const id=Number(eventMatch[1]);if(!getDevice(id))throw new HttpError(404,"Nie znaleziono maszyny.");
    const params=new URL(request.url,'http://localhost').searchParams;
    const before=params.has('before')?Number(params.get('before')):Number.MAX_SAFE_INTEGER;
    if(!Number.isSafeInteger(before)||before<1)throw new HttpError(400,"Nieprawidłowa strona zdarzeń.");
    sendJson(response,200,workspaceStore.events(id,before));return;
  }
  if(pathname==="/api/backups/create"&&request.method==="POST"){sendJson(response,200,await runBackup(true));return;}

  if (pathname === "/api/monitor/runtime" && request.method === "GET") {
    sendJson(response,200,monitoringRuntime());return;
  }
  if (pathname === "/api/monitor/settings" && request.method === "PUT") {
    const body=await readJson(request);
    if (!body || typeof body!=="object" || Array.isArray(body)) throw new HttpError(400,"Nieprawidłowe ustawienia monitora.");
    const saved=setMonitorSettings({...getMonitorSettings(),...body});
    drainPingQueue();sendJson(response,200,saved);return;
  }
  if (pathname === "/api/monitor/pause" && request.method === "PUT") {
    const body=await readJson(request);
    if(!body || typeof body.paused!=="boolean" || Object.keys(body).some(key=>!["paused","groupName"].includes(key)) || (body.groupName!==undefined && (typeof body.groupName!=="string"||body.groupName.length>100))) throw new HttpError(400,"Nieprawidłowe ustawienia pauzy.");
    const settings=getMonitorSettings();
    if(body.groupName===undefined) settings.paused=body.paused;
    else {
      const name=body.groupName.trim().toLocaleLowerCase("pl");
      settings.pausedGroups=settings.pausedGroups.filter(group=>group!==name);
      if(body.paused)settings.pausedGroups.push(name);
    }
    sendJson(response,200,setMonitorSettings(settings));return;
  }

  if (pathname === "/api/client-errors" && request.method === "POST") {
    assertLocalTerminalRequest(request);
    const entry = await readJson(request);
    if (!entry || typeof entry.event !== "string") throw new HttpError(400,"Nieprawidłowy wpis diagnostyczny.");
    const fields = {};
    for (const key of ["event","message","stack","file","line","requestId","url","method","status","durationMs","gapMs"]) {
      if (["string","number"].includes(typeof entry[key])) fields[key] = String(entry[key]).slice(0,key === "stack" ? 6000 : 1000);
    }
    fields.clientEvent = fields.event;
    delete fields.event;
    diagnostics.log(entry.level === "warn" ? "warn" : "error", "client.report", fields);
    sendJson(response,200,{ok:true});
    return;
  }
  const reportMatch = pathname.match(/^\/api\/devices\/(\d+)\/report$/);
  if (reportMatch && request.method === "GET") {
    const range = new URL(request.url,"http://localhost").searchParams.get("hours") || "all";
    if (!["1","24","168","720","all"].includes(range)) throw new HttpError(400,"Nieprawidłowy zakres raportu.");
    sendJson(response,200,getDeviceReportData(Number(reportMatch[1]),range === "all" ? null : Number(range)));
    return;
  }
  const noteMatch = pathname.match(/^\/api\/devices\/(\d+)\/monitor\/note$/);
  if (noteMatch && request.method === "PUT") {
    const body = await readJson(request);
    if (!body || typeof body.note !== "string" || body.note.length > 1000) throw new HttpError(400,"Notatka może mieć do 1000 znaków.");
    sendJson(response,200,updateMonitorNote(Number(noteMatch[1]),body.note.trim()));
    return;
  }
  if (pathname === "/api/snippets" && request.method === "GET") { sendJson(response,200,snippetStore.list());return; }
  if (pathname === "/api/snippets" && request.method === "POST") { sendJson(response,201,snippetStore.create(await readJson(request)));return; }
  if (pathname === "/api/snippets/import" && request.method === "POST") { sendJson(response,200,snippetStore.import(await readJson(request)));return; }
  const snippetMatch = pathname.match(/^\/api\/snippets\/(\d+)(\/favorite)?$/);
  if (snippetMatch && request.method === "PUT") {
    const body=await readJson(request);
    sendJson(response,200,snippetMatch[2] ? snippetStore.favorite(Number(snippetMatch[1]),body?.favorite) : snippetStore.update(Number(snippetMatch[1]),body));return;
  }
  if (snippetMatch && !snippetMatch[2] && request.method === "DELETE") {snippetStore.remove(Number(snippetMatch[1]));sendJson(response,200,{ok:true});return;}
  if (pathname === "/api/history/settings" && request.method === "GET") { sendJson(response,200,getHistorySettings());return; }
  if (pathname === "/api/history/settings" && request.method === "PUT") {
    const body=await readJson(request);const result=setHistorySettings(body?.retentionDays);cleanHistory();sendJson(response,200,result);return;
  }
  const favoriteMatch=pathname.match(/^\/api\/devices\/(\d+)\/favorite$/);
  if(favoriteMatch && request.method === "PUT") {
    const body=await readJson(request);sendJson(response,200,updateDeviceFavorite(Number(favoriteMatch[1]),body?.favorite));return;
  }
  if(pathname === "/api/device-changes" && request.method === "GET") {
    const params=new URL(request.url,"http://localhost").searchParams;
    const before=params.has("before")?Number(params.get("before")):Number.MAX_SAFE_INTEGER;
    const deviceId=params.has("deviceId")?Number(params.get("deviceId")):undefined;
    const query=params.get("q") || "";
    if(!Number.isSafeInteger(before)||before<1||(deviceId!==undefined&&(!Number.isSafeInteger(deviceId)||deviceId<1))||query.length>100)throw new HttpError(400,"Nieprawidłowy filtr dziennika zmian.");
    sendJson(response,200,getDeviceChanges({before,deviceId,query}));return;
  }
  if (pathname === "/api/backups/status" && request.method === "GET") {
    const directory = path.join(path.dirname(databaseFile),"backups");
    let names;
    try { names = await fs.promises.readdir(directory); }
    catch (error) { if (error.code !== "ENOENT") throw error; names = []; }
    names = names.filter(name => /^lanwatch-(?:\d{4}-\d{2}-\d{2}|manual-[A-Za-z0-9_-]+)\.sqlite$/.test(name));
    const details=await Promise.all(names.map(async name=>({name,stat:await fs.promises.stat(path.join(directory,name))})));
    details.sort((a,b)=>b.stat.mtimeMs-a.stat.mtimeMs);names=details.map(item=>item.name);
    const latest = names[0] ? path.join(directory,names[0]) : null;
    const stat = latest ? await fs.promises.stat(latest) : null;
    sendJson(response,200,{active:backupActive,error:lastBackupError,count:names.length,directory,
      latestFile:latest,lastSuccessAt:stat?.mtime.toISOString() || null});
    return;
  }
  if (pathname === "/api/device-actions/settings" && request.method === "GET") {
    sendJson(response, 200, getDeviceActionSettings()); return;
  }
  if (pathname === "/api/device-actions/settings" && request.method === "PUT") {
    assertLocalTerminalRequest(request, "Konfiguracja przycisków maszyn");
    const body = await readJson(request);
    const byCategory = body?.byCategory;
    const validIds = new Set(getCategories().map(category => String(category.id)));
    const allowedActions = new Set(["www", "tigervnc", "tunnel-vnc", "ssh"]);
    const sshUsersByCategory = body?.sshUsersByCategory ?? {};
    if (!sshUsersByCategory || typeof sshUsersByCategory !== "object" || Array.isArray(sshUsersByCategory) ||
        Object.keys(sshUsersByCategory).length > 500 ||
        Object.entries(sshUsersByCategory).some(([id, username]) =>
          !/^\d+$/.test(id) || !validIds.has(id) || typeof username !== "string" || username.length > 64 ||
          (username.trim() && !/^[A-Za-z0-9_.][A-Za-z0-9_.-]{0,63}$/.test(username.trim())))) {
      throw new HttpError(400, "Nieprawidłowe nazwy użytkowników SSH dla kategorii.");
    }
    if (!byCategory || typeof byCategory !== "object" || Array.isArray(byCategory) ||
        Object.keys(byCategory).length > 500 ||
        Object.entries(byCategory).some(([id, actions]) =>
          !/^\d+$/.test(id) || !validIds.has(id) || !Array.isArray(actions) ||
          actions.length > allowedActions.size || actions.some(action => typeof action !== "string" || !allowedActions.has(action)) ||
          new Set(actions).size !== actions.length)) {
      throw new HttpError(400, "Nieprawidłowa konfiguracja przycisków. Odśwież ustawienia i spróbuj ponownie.");
    }
    sendJson(response, 200, updateDeviceActionSettings({ byCategory, sshUsersByCategory: Object.fromEntries(Object.entries(sshUsersByCategory).map(([id, username]) => [id, username.trim()])) })); return;
  }
  if (pathname === "/api/tigervnc/settings" && request.method === "GET") {
    sendJson(response, 200, getTigerVncSettings()); return;
  }
  if (pathname === "/api/tigervnc/settings" && request.method === "PUT") {
    assertLocalTerminalRequest(request, "Ustawienia TigerVNC");
    const body = await readJson(request);
    const executablePath = validateViewerPath(body?.executablePath);
    sendJson(response, 200, updateTigerVncSettings(executablePath)); return;
  }
  const tigerVncMatch = pathname.match(/^\/api\/devices\/(\d+)\/tigervnc$/);
  if (tigerVncMatch && request.method === "POST") {
    assertLocalTerminalRequest(request, "Funkcje TigerVNC");
    const device = getDevice(Number(tigerVncMatch[1]));
    if (!device) throw new HttpError(404, "Nie znaleziono maszyny.");
    const body = await readJson(request);
     sendJson(response, 200, await startTigerVnc(device, getTigerVncSettings().executablePath, body?.localPort ?? 5900)); return;
  }
  if (pathname === "/api/settings" && request.method === "GET") {
    sendJson(response, 200, getAppSettings());
    return;
  }
  if (pathname === "/api/settings" && request.method === "PUT") {
    assertLocalTerminalRequest(request);
    const username = validateSshUsername(await readJson(request));
    sendJson(response, 200, updateSshUser(username));
    return;
  }
  if (pathname === "/api/summary" && request.method === "GET") {
    sendJson(response, 200, getSummary());
    return;
  }
  if (pathname === "/api/categories" && request.method === "GET") {
    sendJson(response, 200, getCategories());
    return;
  }
  if (pathname === "/api/locations" && request.method === "GET") {
    sendJson(response, 200, getLocations());
    return;
  }
  if (pathname === "/api/devices/export.csv" && request.method === "GET") {
    response.writeHead(200,{"Content-Type":"text/csv; charset=utf-8","Content-Disposition":"attachment; filename=lanwatch-maszyny.csv","Cache-Control":"no-store"});
    response.end(exportDeviceCsv(getDevices()));return;
  }
  if (["/api/devices/import/preview","/api/devices/import"].includes(pathname) && request.method === "POST") {
    const body = await readJson(request);
    const rows = parseDeviceCsv(body?.csv).map(row => {
      try {
        const data = validateDevice({...row,categoryId:1});
        const category = validateNamedItem({name:row.category},"kategorii");
        data.location = validateNamedItem({name:row.location},"lokalizacji");
        return {...data,category,dependencyHosts:row.dependencyHosts,csvRow:row.csvRow};
      } catch(error){error.message=`Wiersz ${row.csvRow}: ${error.message}`;throw error;}
    });
    sendJson(response,200,importDeviceRows(rows,pathname.endsWith("/preview")));return;
  }
  if(pathname==="/api/devices/import-ip/create"&&request.method==="POST"){
    const body=await readJson(request);
    const preview=importDeviceIps(body?.rows,true);
    if(JSON.stringify(preview.newDevices)!==JSON.stringify(body?.expectedNew))throw new HttpError(409,"Dane zmieniły się od podglądu. Wykonaj nowy podgląd.");
    if(preview.newDevices.length)await backupDatabase(true);
    sendJson(response,201,createImportedDevices(body.rows,body.expectedNew,body.categoryId,body.location));return;
  }
  if (["/api/devices/import-ip/preview","/api/devices/import-ip"].includes(pathname)&&request.method==="POST"){
    const body=await readJson(request);
    if(pathname.endsWith("/preview")){sendJson(response,200,importDeviceIps(body?.rows,true));return;}
    const preview=importDeviceIps(body?.rows,true);
    if(JSON.stringify(preview.changes)!==JSON.stringify(body?.expected))throw new HttpError(409,"Dane zmieniły się od podglądu.");
    if(preview.changes.length)await backupDatabase(true);
    sendJson(response,200,importDeviceIps(body.rows,false,body.expected));return;
  }
  if (pathname === "/api/devices/bulk" && request.method === "PUT") {
    const body = await readJson(request);
    if (!body || !Array.isArray(body.deviceIds) || !body.deviceIds.length || body.deviceIds.length>500 || body.deviceIds.some(id=>!Number.isSafeInteger(id)||id<1)) throw new HttpError(400,"Zaznacz od 1 do 500 maszyn.");
    const changes = body.changes;
    if (!changes || typeof changes!=="object" || Array.isArray(changes) || !Object.keys(changes).length || Object.keys(changes).some(key=>!["location","categoryId","monitorEnabled"].includes(key))) throw new HttpError(400,"Wybierz prawidłową operację zbiorczą.");
    if (changes.location!==undefined) changes.location=validateNamedItem({name:changes.location},"lokalizacji");
    if (changes.categoryId!==undefined && (!Number.isSafeInteger(changes.categoryId)||changes.categoryId<1)) throw new HttpError(400,"Wybierz prawidłową kategorię.");
    if (changes.monitorEnabled!==undefined && typeof changes.monitorEnabled!=="boolean") throw new HttpError(400,"Nieprawidłowy stan monitorowania.");
    sendJson(response,200,bulkUpdateDevices([...new Set(body.deviceIds)],changes));return;
  }
  if (pathname === "/api/devices" && request.method === "GET") {
    sendJson(response, 200, getDevices());
    return;
  }
  if (pathname === "/api/ping" && request.method === "POST") {
    const body = await readJson(request);
    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body) ||
      !Array.isArray(body.deviceIds) ||
      body.deviceIds.length === 0 ||
      body.deviceIds.some((id) => !Number.isSafeInteger(id) || id < 1)
    ) {
      throw new HttpError(400, "Wybierz prawidłowe maszyny do sprawdzenia.");
    }
    const deviceIds = [...new Set(body.deviceIds)];
    const members=body.groupMemberIds;
    if(members!==undefined&&(!Array.isArray(members)||!members.length||members.length>500||members.some(id=>!Number.isSafeInteger(id)||id<1)||new Set(members).size!==members.length||members.some(id=>!getDevice(id))))throw new HttpError(400,"Nieprawidłowy skład grupy.");
    sendJson(response, 200, await pingSelectedDevices(deviceIds,members?[...new Set(members)]:null));
    return;
  }

  if (pathname === "/api/categories" && request.method === "POST") {
    const body = await readJson(request);
    sendJson(response, 201, createCategory(validateNamedItem(body, "kategorii")));
    return;
  }
  if (pathname === "/api/locations" && request.method === "POST") {
    const body = await readJson(request);
    sendJson(response, 201, createLocation(validateNamedItem(body, "lokalizacji")));
    return;
  }

  const categoryMatch = pathname.match(/^\/api\/categories\/(\d+)$/);
  if (categoryMatch && request.method === "PUT") {
    const body = await readJson(request);
    sendJson(response, 200, updateCategory(
      Number(categoryMatch[1]),
      validateNamedItem(body, "kategorii"),
    ));
    return;
  }
  const locationMatch = pathname.match(/^\/api\/locations\/(\d+)$/);
  if (locationMatch && request.method === "PUT") {
    const body = await readJson(request);
    sendJson(response, 200, updateLocation(
      Number(locationMatch[1]),
      validateNamedItem(body, "lokalizacji"),
    ));
    return;
  }
  if (categoryMatch && request.method === "DELETE") {
    deleteCategory(Number(categoryMatch[1]));
    sendJson(response, 200, { ok: true });
    return;
  }
  if (locationMatch && request.method === "DELETE") {
    deleteLocation(Number(locationMatch[1]));
    sendJson(response, 200, { ok: true });
    return;
  }

  if (pathname === "/api/devices" && request.method === "POST") {
    const device = createDevice(validateDevice(await readJson(request)));
    sendJson(response, 201, device);
    return;
  }

  const sshMatch = pathname.match(/^\/api\/devices\/(\d+)\/ssh$/);
  if (sshMatch && request.method === "POST") {
    assertLocalTerminalRequest(request, "Połączenie SSH");
    const device = getDevice(Number(sshMatch[1]));
    if (!device) throw new HttpError(404, "Nie znaleziono maszyny.");
    const actionSettings = getDeviceActionSettings();
    const categoryUser = actionSettings.sshUsersByCategory?.[String(device.categoryId)] || "";
    const sshUser = categoryUser || getAppSettings().sshUser;
    sendJson(response, 200, await startSshSession(device, sshUser));
    return;
  }

  const terminalMatch = pathname.match(/^\/api\/devices\/(\d+)\/terminal\/tunnel$/);
  if (terminalMatch) {
    const deviceId = Number(terminalMatch[1]);
    if (request.method === "POST") {
      assertLocalTerminalRequest(request);
      const device = getTerminalDevice(deviceId);
      const body = await readJson(request);
       const categoryUser = getDeviceActionSettings().sshUsersByCategory?.[String(device.categoryId)] || "";
       sendJson(response, 200, await startVncTunnel(device, categoryUser || getAppSettings().sshUser, body?.preferredPort));
      return;
    }
  }

  const pingMatch = pathname.match(/^\/api\/devices\/(\d+)\/ping$/);
  if (pingMatch && request.method === "POST") {
    const results = await pingDeviceAndDependencies(Number(pingMatch[1]));
    sendJson(response, 200, { results });
    return;
  }

  const monitorMatch = pathname.match(/^\/api\/devices\/(\d+)\/monitor$/);
  if (monitorMatch && request.method === "PUT") {
    const settings = validateMonitorSettings(await readJson(request));
    sendJson(response, 200, updateDeviceMonitor(Number(monitorMatch[1]), settings));
    return;
  }

  const dependenciesMatch = pathname.match(/^\/api\/devices\/(\d+)\/dependencies$/);
  if (dependenciesMatch && request.method === "PUT") {
    const dependencyIds = validateDependencyUpdate(await readJson(request));
    sendJson(
      response,
      200,
      updateDeviceDependencies(Number(dependenciesMatch[1]), dependencyIds),
    );
    return;
  }

  const pingDisabledMatch = pathname.match(/^\/api\/devices\/(\d+)\/ping-disabled$/);
  if (pingDisabledMatch && request.method === "PUT") {
    const body = await readJson(request);
    if (!body || typeof body.pingDisabled !== "boolean") throw new HttpError(400, "Nieprawidłowa wartość ustawienia pingowania.");
    sendJson(response, 200, updateDevicePingDisabled(Number(pingDisabledMatch[1]), body.pingDisabled));
    return;
  }

  const visibilityMatch = pathname.match(/^\/api\/devices\/(\d+)\/visibility$/);
  if (visibilityMatch && request.method === "PUT") {
    const body = await readJson(request);
    if (!body || typeof body.hidden !== "boolean") throw new HttpError(400, "Nieprawidłowa wartość widoczności maszyny.");
    sendJson(response, 200, updateDeviceVisibility(Number(visibilityMatch[1]), body.hidden));
    return;
  }

  const deviceMatch = pathname.match(/^\/api\/devices\/(\d+)$/);
  if (deviceMatch && request.method === "GET") {
    const device = getDevice(Number(deviceMatch[1]));
    if (!device) throw new HttpError(404, "Nie znaleziono maszyny.");
    sendJson(response, 200, device);
    return;
  }
  if (deviceMatch && request.method === "PUT") {
    const deviceId = Number(deviceMatch[1]);
    const device = updateDevice(deviceId, validateDevice(await readJson(request)));
    sendJson(response, 200, device);
    return;
  }
  if (deviceMatch && request.method === "DELETE") {
    const deviceId = Number(deviceMatch[1]);
    trashDevice(deviceId);
    sendJson(response, 200, { ok: true });
    return;
  }

  throw new HttpError(404, "Nie znaleziono żądanego zasobu.");
}

const server = http.createServer(async (request, response) => {
  const requestId = /^[A-Za-z0-9-]{1,80}$/.test(request.headers["x-request-id"] || "")
    ? request.headers["x-request-id"] : randomUUID();
  setSecurityHeaders(response);
  response.setHeader("X-Request-ID",requestId);
  response.setHeader("X-Lanwatch-Version",appVersion);
  const start = performance.now();
  const requestPath = String(request.url || "").split("?")[0].slice(0,300);
  const info = {requestId, method:request.method, url:requestPath};
  const isApi = requestPath.startsWith("/api/") && requestPath !== "/api/client-errors";
  if(isApi) diagnostics.log("info","request.start",info);
  const slowTimer = setTimeout(()=>{
    diagnostics.log("warn","request.waiting",{...info,durationMs:Math.round(performance.now()-start),
      activePings:activePings.size,queuedPings:pingWaiters.length,backupActive});
  },8000);
  response.once("finish",()=>{
    clearTimeout(slowTimer);
    if(isApi) diagnostics.log(response.statusCode>=500?"error":response.statusCode>=400?"warn":"info",
      "request.finish",{...info,status:response.statusCode,durationMs:Math.round(performance.now()-start)});
  });
  response.once("close",()=>{
    clearTimeout(slowTimer);
    if(!response.writableFinished && isApi) diagnostics.log("warn","request.disconnected",info);
  });
  try {
    validateLocalRequest(request,server.address().port);
    const url = new URL(request.url, `http://${request.headers.host}`);
    if (url.pathname.startsWith("/api/")) {
      await handleApi(request, response, url.pathname);
      return;
    }

    const asset = staticFiles[url.pathname];
    if (request.method !== "GET" || !asset) {
      throw new HttpError(404, "Nie znaleziono żądanego zasobu.");
    }
    let content = fs.readFileSync(path.join(publicDirectory, asset.file));
    if (asset.file === "index.html") content = content.toString("utf8").replaceAll("{{APP_VERSION}}", appVersion);
    response.writeHead(200, {
      "Content-Type": asset.type,
      "Cache-Control": "no-cache",
    });
    response.end(content);
  } catch (error) {
    diagnostics.log(Number.isInteger(error.status) && error.status < 500 ? "warn" : "error",
      "request.error",{...info,message:error.message,stack:error.stack});
    if (response.headersSent || response.destroyed) return;
    if (error instanceof HttpError || Number.isInteger(error.status)) {
      if(error.status===413)response.setHeader("Connection","close");
      sendJson(response, error.status, { error: error.message });
      return;
    }
    console.error("Błąd obsługi żądania:", error);
    sendJson(response, 500, { error: "Wystąpił błąd serwera." });
  }
});

server.headersTimeout=10000;
server.requestTimeout=30000;
server.listen(port, host, () => {
  console.log(`Lanwatch v${appVersion} działa pod adresem http://localhost:${port}`);
  console.log(`Nasłuchuje na interfejsie ${host}.`);
  diagnostics.log("info","server.started",{version:appVersion,port,host,node:process.version,pid:process.pid,logDirectory});
  console.log(`Logi diagnostyczne: ${logDirectory}`);
  runBackup();
  backupTimer = setInterval(runBackup, 60 * 60 * 1000);
  monitorTimer = setInterval(()=>{
    const settings=getMonitorSettings();
    if(!settings.paused && !monitorPollActive && Date.now()-lastCycleScheduled>=settings.intervalSeconds*1000) {
      lastCycleScheduled=Date.now();pollMonitoredDevices();
    }
  },1000);
  cleanHistory();
  historyTimer = setInterval(cleanHistory,60*60*1000);
});

const loopDelay = monitorEventLoopDelay({resolution:100});
loopDelay.enable();
const lagTimer = setInterval(()=>{
  const maxMs = loopDelay.max / 1e6;
  if(maxMs>2000) diagnostics.log("warn","server.event_loop_delayed",{maxMs:Math.round(maxMs),
    activePings:activePings.size,queuedPings:pingWaiters.length,backupActive});
  loopDelay.reset();
},5000);
lagTimer.unref();
process.on("unhandledRejection",error=>{
  diagnostics.log("error","server.unhandled_rejection",{message:String(error?.message || error),stack:error?.stack});
});
process.on("uncaughtExceptionMonitor",error=>{
  diagnostics.log("error","server.uncaught_exception",{message:error.message,stack:error.stack});
});

function shutdown() {
  clearInterval(lagTimer);
  loopDelay.disable();
  clearInterval(monitorTimer);
  clearInterval(backupTimer);
  clearInterval(historyTimer);
  server.close(async () => { await diagnostics.flush(); process.exit(0); });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);


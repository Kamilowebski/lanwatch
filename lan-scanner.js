const fs = require("node:fs");
const path = require("node:path");
const net = require("node:net");
const dns = require("node:dns").promises;
const { spawn } = require("node:child_process");
const { randomUUID } = require("node:crypto");

const DEFAULT_PORTS = [22, 23, 53, 80, 135, 139, 443, 445, 515, 631, 3389, 5900, 8080, 9100];
const MAX_HOSTS = 4096;
const MAX_PORTS = 65535;
const jobs = new Map();
const PRIVATE_BLOCKS = [
  { first: 0x0a000000, last: 0x0affffff },
  { first: 0xac100000, last: 0xac1fffff },
  { first: 0xc0a80000, last: 0xc0a8ffff },
];

function ipToNumber(ip) {
  if (net.isIP(ip) !== 4) throw Object.assign(new Error("Podaj poprawny adres IPv4."), { status: 400 });
  return ip.split(".").reduce((value, part) => value * 256 + Number(part), 0);
}
function numberToIp(value) {
  return [24, 16, 8, 0].map(shift => (value >>> shift) & 255).join(".");
}
function isPrivateIPv4(ip) {
  if (net.isIP(ip) !== 4) return false;
  const n = ipToNumber(ip);
  return PRIVATE_BLOCKS.some(block => n >= block.first && n <= block.last);
}
function parseCidr(value) {
  if (typeof value !== "string" || !/^(\d{1,3}\.){3}\d{1,3}\/\d{1,2}$/.test(value.trim())) {
    throw Object.assign(new Error("Podaj poprawną podsieć IPv4 w formacie CIDR, np. 192.168.10.0/24."), { status: 400 });
  }
  const [ip, prefixText] = value.trim().split("/");
  const prefix = Number(prefixText);
  const number = ipToNumber(ip);
  if (prefix < 8 || prefix > 32) throw Object.assign(new Error("CIDR musi mieć prefiks od /8 do /32."), { status: 400 });
  const mask = (0xffffffff << (32 - prefix)) >>> 0;
  const network = (number & mask) >>> 0;
  const size = 2 ** (32 - prefix);
  const last = network + size - 1;
  if (!PRIVATE_BLOCKS.some(block => network >= block.first && last <= block.last)) {
    throw Object.assign(new Error("Cała podsieć musi należeć do prywatnego zakresu RFC1918."), { status: 400 });
  }
  return { cidr: numberToIp(network) + "/" + prefix, network, last, prefix, size };
}
function isInCidr(ip, cidr) {
  const number = ipToNumber(ip);
  const range = parseCidr(cidr);
  return number >= range.network && number <= range.last;
}
function normalizeConfig(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw Object.assign(new Error("Nieprawidłowa konfiguracja skanera."), { status: 400 });
  if ((input.allowedCidrs !== undefined && !Array.isArray(input.allowedCidrs)) || (input.exclusions !== undefined && !Array.isArray(input.exclusions))) throw Object.assign(new Error("Zakresy i wykluczenia muszą być listami."), { status: 400 });
  const allowedCidrs = [...new Set((input.allowedCidrs || []).map(value => parseCidr(value).cidr))];
  const exclusions = [...new Set((input.exclusions || []).map(value => {
    const item = String(value).trim();
    if (item.includes("/")) return parseCidr(item).cidr;
    if (!isPrivateIPv4(item)) throw Object.assign(new Error("Wykluczenie " + item + " nie jest prywatnym adresem IPv4."), { status: 400 });
    return item;
  }))];
  if (allowedCidrs.length > 100 || exclusions.length > 1000) throw Object.assign(new Error("Przekroczono limit wpisów konfiguracji."), { status: 400 });
  return { allowedCidrs, exclusions };
}
function configPath() {
  const databaseFile = process.env.DB_PATH ? path.resolve(process.env.DB_PATH) : path.join(__dirname, "data", "lanwatch.sqlite");
  return path.join(path.dirname(databaseFile), "lan-scanner.json");
}
function readStore() {
  try {
    const value = JSON.parse(fs.readFileSync(configPath(), "utf8"));
    return { config: normalizeConfig(value.config || {}), history: Array.isArray(value.history) ? value.history.slice(0, 20) : [] };
  } catch (error) {
    if (error.code !== "ENOENT" && !(error instanceof SyntaxError)) throw error;
    return { config: { allowedCidrs: [], exclusions: [] }, history: [] };
  }
}
function writeStore(store) {
  const file = configPath();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const temp = file + "." + process.pid + ".tmp";
  fs.writeFileSync(temp, JSON.stringify(store, null, 2), { mode: 0o600 });
  fs.renameSync(temp, file);
}
function getConfig() { return readStore().config; }
function updateConfig(input) {
  if ([...jobs.values()].some(job => job.state === "running")) throw Object.assign(new Error("Zatrzymaj skanowanie przed zmianą zakresów lub wykluczeń."), { status: 409 });
  const store = readStore();
  store.config = normalizeConfig(input);
  writeStore(store);
  return store.config;
}
function getHistory() { return readStore().history; }
function saveHistory(item) {
  const store = readStore();
  store.history.unshift(item);
  store.history = store.history.slice(0, 20);
  writeStore(store);
}
function isExcluded(ip, exclusions) {
  return exclusions.some(item => item.includes("/") ? isInCidr(ip, item) : item === ip);
}
function assertAllowed(ip, config) {
  if (!isPrivateIPv4(ip) || !config.allowedCidrs.some(cidr => isInCidr(ip, cidr)) || isExcluded(ip, config.exclusions)) {
    throw Object.assign(new Error("Adres " + ip + " nie należy do zatwierdzonego zakresu lub jest wykluczony."), { status: 403 });
  }
}
function assertRangeAllowed(first, last, config) {
  const start = ipToNumber(first), end = ipToNumber(last);
  if (start > end || end - start + 1 > MAX_HOSTS) throw Object.assign(new Error("Zakres musi zawierać od 1 do " + MAX_HOSTS + " adresów IPv4."), { status: 400 });
  if (!config.allowedCidrs.some(cidr => {
    const range = parseCidr(cidr);
    return start >= range.network && end <= range.last;
  })) throw Object.assign(new Error("Cały zakres musi mieścić się w jednej zatwierdzonej podsieci."), { status: 403 });
  if (!isPrivateIPv4(first) || !isPrivateIPv4(last)) throw Object.assign(new Error("Skanowanie jest ograniczone do prywatnych adresów IPv4."), { status: 403 });
}
function parsePorts(input) {
  if (!Array.isArray(input) || !input.length || input.length > MAX_PORTS) throw Object.assign(new Error("Wybierz co najmniej jeden port."), { status: 400 });
  const ports = [...new Set(input.map(Number))];
  if (ports.some(port => !Number.isInteger(port) || port < 1 || port > MAX_PORTS)) throw Object.assign(new Error("Porty muszą być liczbami z zakresu 1–65535."), { status: 400 });
  return ports;
}
function parsePortText(value) {
  if (typeof value !== "string" || value.length > 20000) throw Object.assign(new Error("Nieprawidłowa lista portów."), { status: 400 });
  const ports = new Set();
  for (const token of value.split(/[,\s;]+/).filter(Boolean)) {
    const match = token.match(/^(\d+)(?:-(\d+))?$/);
    if (!match) throw Object.assign(new Error("Nieprawidłowy port: " + token), { status: 400 });
    const first = Number(match[1]), last = Number(match[2] || match[1]);
    if (first < 1 || last > MAX_PORTS || first > last || last - first > 65534) throw Object.assign(new Error("Nieprawidłowy zakres portów: " + token), { status: 400 });
    for (let port = first; port <= last; port++) ports.add(port);
    if (ports.size > MAX_PORTS) throw Object.assign(new Error("Lista przekracza 65535 portów."), { status: 400 });
  }
  return parsePorts([...ports]);
}
function pingHost(ip, timeoutMs = 900) {
  return new Promise(resolve => {
    const windows = process.platform === "win32";
    const args = windows ? ["-n", "1", "-w", String(timeoutMs), ip] : ["-c", "1", "-W", String(Math.max(1, Math.ceil(timeoutMs / 1000))), ip];
    let settled = false;
    const finish = online => { if (settled) return; settled = true; clearTimeout(timer); resolve(online); };
    const child = spawn(windows ? "ping.exe" : "ping", args, { windowsHide: true, stdio: "ignore" });
    const timer = setTimeout(() => { child.kill(); finish(false); }, timeoutMs + 300);
    child.once("error", () => finish(false));
    child.once("close", code => finish(code === 0));
  });
}
function probePort(ip, port, timeoutMs = 650) {
  return new Promise(resolve => {
    const socket = net.createConnection({ host: ip, port, family: 4 });
    let settled = false;
    const finish = state => { if (settled) return; settled = true; socket.destroy(); resolve({ port, state }); };
    socket.setTimeout(timeoutMs);
    socket.once("connect", () => finish("open"));
    socket.once("timeout", () => finish("filtered"));
    socket.once("error", error => finish(error.code === "ECONNREFUSED" ? "closed" : "filtered"));
  });
}
async function mapLimit(items, limit, worker, onProgress) {
  let index = 0, completed = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (index < items.length) {
      const current = index++;
      await worker(items[current], current);
      completed++;
      onProgress?.(completed, items.length);
    }
  });
  const outcomes = await Promise.allSettled(workers);
  const failed = outcomes.find(item => item.status === "rejected");
  if (failed) throw failed.reason;
}
function netbiosName(ip, timeoutMs = 2200) {
  if (process.platform !== "win32") return Promise.resolve("");
  return new Promise(resolve => {
    let output = "", settled = false;
    const finish = name => { if (settled) return; settled = true; clearTimeout(timer); resolve(name); };
    const child = spawn("nbtstat.exe", ["-A", ip], { windowsHide: true, stdio: ["ignore", "pipe", "ignore"] });
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", chunk => { output = (output + chunk).slice(-12000); });
    const timer = setTimeout(() => { child.kill(); finish(""); }, timeoutMs);
    child.once("error", () => finish(""));
    child.once("close", () => {
      const match = output.match(/^\s*([A-Za-z0-9_.-]{1,64})\s+<00>\s+(?:UNIQUE|GROUP)/im);
      finish(match?.[1] || "");
    });
  });
}
async function resolveHostName(ip) {
  const dnsName = await reverseName(ip);
  return dnsName || await netbiosName(ip);
}
async function reverseName(ip, timeoutMs = 1800) {
  let timer;
  try {
    const names = await Promise.race([
      dns.reverse(ip),
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error("timeout")), timeoutMs); }),
    ]);
    return names[0] || "";
  } catch { return ""; }
  finally { clearTimeout(timer); }
}
function validateRangeInput(input, config) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw Object.assign(new Error("Nieprawidłowe parametry skanowania."), { status: 400 });
  let first, last;
  if (typeof input.cidr === "string" && input.cidr.trim()) {
    const range = parseCidr(input.cidr);
    first = numberToIp(range.network + (range.prefix <= 30 ? 1 : 0));
    last = numberToIp(range.last - (range.prefix <= 30 ? 1 : 0));
  } else {
    first = String(input.startIp || "").trim();
    last = String(input.endIp || first).trim();
  }
  assertRangeAllowed(first, last, config);
  return { first, last, start: ipToNumber(first), end: ipToNumber(last) };
}
function getJob(id) {
  const job = jobs.get(id);
  if (!job) throw Object.assign(new Error("Nie znaleziono skanowania."), { status: 404 });
  return job;
}
function publicJob(job) {
  return { id: job.id, type: job.type, state: job.state, total: job.total, completed: job.completed, startedAt: job.startedAt, finishedAt: job.finishedAt, error: job.error, results: job.results, resultsTruncated: Boolean(job.resultsTruncated), summary: job.summary };
}
function assertNoActiveJob() {
  if ([...jobs.values()].some(job => job.state === "running")) throw Object.assign(new Error("Inne skanowanie jest już uruchomione. Zatrzymaj je lub poczekaj na zakończenie."), { status: 409 });
}
function createJob(type, total) {
  for (const [id, job] of jobs) if (job.state !== "running" && jobs.size > 12) jobs.delete(id);
  const job = { id: randomUUID(), type, state: "running", total, completed: 0, results: [], startedAt: new Date().toISOString(), finishedAt: null, error: null, stopRequested: false, summary: null };
  jobs.set(job.id, job);
  return job;
}
async function startNetworkScan(input) {
  assertNoActiveJob();
  const config = getConfig();
  const range = validateRangeInput(input, config);
  const ports = input.ports === undefined ? DEFAULT_PORTS : parsePorts(input.ports);
  if (ports.length > 64) throw Object.assign(new Error("Skanowanie zakresu sieci obsługuje maksymalnie 64 porty jednocześnie."), { status: 400 });
  const timeoutMs = Math.max(250, Math.min(3000, Number(input.timeoutMs) || 900));
  const concurrency = Math.max(1, Math.min(24, Number(input.concurrency) || 16));
  const targets = [];
  for (let value = range.start; value <= range.end; value++) {
    const ip = numberToIp(value);
    if (!isExcluded(ip, config.exclusions)) targets.push(ip);
  }
  const job = createJob("network", targets.length);
  job.summary = { online: 0, withOpenPorts: 0, named: 0, excluded: range.end - range.start + 1 - targets.length };
  (async () => {
    try {
      await mapLimit(targets, concurrency, async ip => {
        if (job.stopRequested) return;
        const [icmp, name, portResults] = await Promise.all([
          pingHost(ip, timeoutMs),
          input.resolveNames === false ? Promise.resolve("") : resolveHostName(ip),
          Promise.all(ports.map(port => probePort(ip, port, timeoutMs))),
        ]);
        if (job.stopRequested) return;
        const openPorts = portResults.filter(item => item.state === "open").map(item => item.port);
        if (icmp || openPorts.length || name) {
          job.results.push({ ip, name, icmp, openPorts, checkedAt: new Date().toISOString() });
          if (icmp) job.summary.online++;
          if (openPorts.length) job.summary.withOpenPorts++;
          if (name) job.summary.named++;
        }
      }, completed => { job.completed = completed; });
      job.state = job.stopRequested ? "stopped" : "completed";
    } catch (error) { job.state = "error"; job.error = error.message; }
    finally {
      job.finishedAt = new Date().toISOString();
      job.results.sort((a, b) => ipToNumber(a.ip) - ipToNumber(b.ip));
      saveHistory({ id: job.id, type: job.type, state: job.state, startedAt: job.startedAt, finishedAt: job.finishedAt, total: job.total, found: job.results.length, summary: job.summary });
    }
  })();
  return publicJob(job);
}
async function startPortScan(input) {
  assertNoActiveJob();
  if (!input || typeof input !== "object" || Array.isArray(input)) throw Object.assign(new Error("Nieprawidłowe parametry skanowania portów."), { status: 400 });
  const config = getConfig();
  const ip = String(input.ip || "").trim();
  assertAllowed(ip, config);
  const ports = parsePorts(input.ports);
  const timeoutMs = Math.max(250, Math.min(5000, Number(input.timeoutMs) || 900));
  const concurrency = Math.max(1, Math.min(128, Number(input.concurrency) || 64));
  const job = createJob("ports", ports.length);
  job.resultsTruncated = ports.length > 512;
  job.summary = { open: 0, closed: 0, filtered: 0 };
  (async () => {
    try {
      await mapLimit(ports, concurrency, async port => {
        if (job.stopRequested) return;
        const result = await probePort(ip, port, timeoutMs);
        if (!job.resultsTruncated || result.state === "open") job.results.push(result);
        job.summary[result.state]++;
      }, completed => { job.completed = completed; });
      job.state = job.stopRequested ? "stopped" : "completed";
    } catch (error) { job.state = "error"; job.error = error.message; }
    finally {
      job.finishedAt = new Date().toISOString();
      job.results.sort((a, b) => a.port - b.port);
      saveHistory({ id: job.id, type: job.type, ip, state: job.state, startedAt: job.startedAt, finishedAt: job.finishedAt, total: job.total, found: job.results.length, summary: job.summary });
    }
  })();
  return publicJob(job);
}
function stopJob(id) {
  const job = getJob(id);
  if (job.state === "running") job.stopRequested = true;
  return publicJob(job);
}
function getJobStatus(id) { return publicJob(getJob(id)); }

module.exports = { DEFAULT_PORTS, getConfig, updateConfig, getHistory, startNetworkScan, startPortScan, getJobStatus, stopJob, normalizeConfig, parseCidr, parsePortText, isPrivateIPv4, assertAllowed };

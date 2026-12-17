const { spawn } = require('node:child_process');
const fs = require('node:fs/promises');
const path = require('node:path');
const net = require('node:net');
const { resolvePrivateAddress, isPrivateAddress } = require('./ping');

function problem(status, message) { return Object.assign(new Error(message), { status }); }

function validateViewerPath(value) {
  if (typeof value !== 'string' || value.length > 1024) {
    throw problem(400, 'Podaj ścieżkę do programu TigerVNC (maksymalnie 1024 znaki).');
  }
  const executable = value.trim();
  if (!executable) return ''; // Clearing the setting disables launching.
  if (!/^[A-Za-z]:[\\/]/.test(executable) || /[<>:"|?*\x00-\x1f]/.test(executable.slice(2)) ||
      !/^(?:vncviewer|tigervncviewer)\.exe$/i.test(path.win32.basename(executable))) {
    throw problem(400, 'Podaj pełną lokalną ścieżkę do vncviewer.exe, bez cudzysłowów i argumentów.');
  }
  return path.win32.normalize(executable);
}

async function hasLocalTunnel(localPort = 5900) {
  // OpenSSH on Windows may bind the forwarded port to IPv4, IPv6, or both,
  // depending on its localhost resolution and configuration. Check both loopbacks.
  for (const host of ['127.0.0.1', '::1']) {
    const ready = await new Promise(resolve => {
      const socket = net.createConnection({ host, port: localPort });
      let finished = false;
      function finish(value) { if (finished) return; finished = true; socket.destroy(); resolve(value); }
      socket.setTimeout(1500);
      socket.once('connect', () => finish(true));
      socket.once('error', () => finish(false));
      socket.once('timeout', () => finish(false));
    });
    if (ready) return true;
  }
  return false;
}

async function startTigerVnc(device, configuredPath, localPort = 5900) {
  const executable = validateViewerPath(configuredPath);
  if (!executable) throw problem(400, 'Najpierw ustaw ścieżkę do TigerVNC w Konfiguracja → TigerVNC.');
  if (!device) throw problem(404, 'Nie znaleziono maszyny.');
  if (process.platform !== 'win32') throw problem(501, 'Uruchamianie TigerVNC jest dostępne tylko na serwerze Lanwatch w Windows.');
  try {
    if (!(await fs.stat(executable)).isFile()) throw new Error('not a file');
  } catch {
    throw problem(400, 'Nie znaleziono pliku TigerVNC. Sprawdź ścieżkę w Konfiguracja → TigerVNC.');
  }
  const terminal = String(device.category).toLocaleLowerCase('pl') === 'terminal';
  let target;
  if (terminal) {
    if (!Number.isInteger(localPort) || localPort < 5900 || localPort > 65535) throw problem(400, 'Nieprawidłowy port lokalny VNC.');
    if (!(await hasLocalTunnel(localPort))) throw problem(409, `Nie można połączyć się z lokalnym portem tunelu SSH ${localPort} (sprawdzono IPv4 i IPv6). Sprawdź, czy okno PowerShell nadal działa.`);
    // TigerVNC uses a double colon for an explicit TCP port, rather than a display number.
    target = `localhost::${localPort}`;
  } else {
    let address;
    try { address = await resolvePrivateAddress(device.ip || device.hostName); }
    catch (error) { throw problem(400, `Nie można ustalić lokalnego adresu VNC: ${error.message}`); }
    if (!isPrivateAddress(address)) throw problem(400, 'TigerVNC może łączyć się wyłącznie z lokalnym IPv4.');
    // Pin the validated address instead of letting the viewer perform a second DNS lookup.
    target = address;
  }
  await new Promise((resolve, reject) => {
    let child;
    try {
      child = spawn(executable, [target], { shell: false, detached: true, stdio: 'ignore', windowsHide: false });
    } catch { reject(problem(503, 'Nie udało się uruchomić TigerVNC. Sprawdź instalację i ścieżkę programu.')); return; }
    child.once('error', () => reject(problem(503, 'Nie udało się uruchomić TigerVNC. Sprawdź instalację i ścieżkę programu.')));
    child.once('spawn', () => { child.unref(); resolve(); });
  });
  return { launched: true, target, viaTunnel: terminal };
}

module.exports = { validateViewerPath, startTigerVnc };

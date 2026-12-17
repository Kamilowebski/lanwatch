const { spawn } = require("node:child_process");
const path = require("node:path");
const net = require("node:net");
const { resolvePrivateAddress,isPrivateAddress } = require("./ping");

function validateSshConnection(device, sshUser) {
  if (!device || typeof device !== "object") throw Object.assign(new Error("Nie znaleziono maszyny."), { status: 404 });
  if (!/^[A-Za-z0-9_.][A-Za-z0-9_.-]{0,63}$/.test(sshUser || "")) {
    throw Object.assign(new Error("Ustaw nazwę użytkownika SSH dla tej kategorii lub globalnie w Ustawieniach."), { status: 400 });
  }
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,254}$/.test(device.hostName || "")) {
    throw Object.assign(new Error("Nazwa hosta nie może być użyta jako cel połączenia SSH."), { status: 400 });
  }
}
function validateTerminal(device, sshUser) {
  if (!device || String(device.category || "").toLocaleLowerCase("pl") !== "terminal") {
    throw Object.assign(new Error("TunelVNC jest dostępny tylko dla kategorii Terminal."), { status: 400 });
  }
  validateSshConnection(device, sshUser);
}

function quotePowerShell(value) {
  return `'${String(value).replace(/'/g, "''")}'`;
}

async function validateLocalSshHost(hostName) {
  try {
    return await resolvePrivateAddress(hostName);
  } catch (error) {
    throw Object.assign(
      new Error(`Nazwa hosta SSH musi wskazywać na adres lokalny: ${error.message}`),
      { status: 400 },
    );
  }
}

function validateLocalPort(port) {
  if (!Number.isInteger(port) || port < 5900 || port > 65535) throw Object.assign(new Error("Nieprawidłowy port lokalny VNC."), { status: 400 });
  return port;
}

function portIsListening(port) {
  return new Promise(resolve => {
    const socket = net.createConnection({ host: "127.0.0.1", port });
    let done = false;
    const finish = value => { if (done) return; done = true; socket.destroy(); resolve(value); };
    socket.setTimeout(700);
    socket.once("connect", () => finish(true));
    socket.once("error", () => finish(false));
    socket.once("timeout", () => finish(false));
  });
}

async function availableLocalPort(preferredPort) {
  if (preferredPort !== undefined && preferredPort !== null) {
    const preferred = validateLocalPort(preferredPort);
    if (await portIsListening(preferred)) return { port: preferred, reused: true };
    const available = await canBindPort(preferred);
    if (available) return { port: preferred, reused: false };
  }
  return { port: await reserveEphemeralPort(), reused: false };
}

function canBindPort(port) {
  return new Promise(resolve => {
    const server = net.createServer();
    server.once("error", () => resolve(false));
    server.listen(port, "127.0.0.1", () => server.close(() => resolve(true)));
  });
}

function reserveEphemeralPort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const port = server.address().port;
      server.close(error => error ? reject(error) : resolve(port));
    });
  });
}

function vncTunnelArguments(device, sshUser, localPort = 5900) {
  const target = device.ip || device.hostName;
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,254}$/.test(target)) {
    throw Object.assign(new Error("Adres IP lub nazwa hosta nie może być użyta jako cel połączenia SSH."), { status: 400 });
  }
  validateLocalPort(localPort);
  return ["-L", `127.0.0.1:${localPort}:localhost:5900`, `${sshUser}@${target}`];
}

function powerShellScript(args,pinnedAddress=null) {
  if (
    !Array.isArray(args) ||
    args.length !== 3 ||
    args[0] !== "-L" ||
    !/^(?:127\.0\.0\.1:)?\d{4,5}:localhost:5900$/.test(args[1]) ||
    !/^[A-Za-z0-9_.][A-Za-z0-9_.-]{0,63}@[A-Za-z0-9][A-Za-z0-9._-]{0,254}$/.test(args[2])
  ) {
    throw Object.assign(new Error("Nieprawidłowe argumenty tunelu SSH."), { status: 400 });
  }
  if(pinnedAddress!==null&&!isPrivateAddress(pinnedAddress))throw Object.assign(new Error("Nieprawidłowy lokalny adres SSH."),{status:400});
  const host=args[2].split('@')[1];
  const pin=pinnedAddress?`-o HostName=${pinnedAddress} -o HostKeyAlias=${host} `:'';
  const command = `ssh -4 ${pin}${args.join(" ")}`;
  return [
    `Write-Host ${quotePowerShell(command)}`,
    command,
    "$sshExitCode = $LASTEXITCODE",
    "if ($sshExitCode -ne 0) {",
    "    Write-Host ('SSH zakończył się kodem ' + $sshExitCode)",
    "    Read-Host 'Naciśnij Enter, aby zamknąć okno' | Out-Null",
    "}",
  ].join("\r\n");
}

function powerShellExecutable() {
  const windowsDirectory = process.env.SystemRoot || process.env.WINDIR;
  if (!windowsDirectory) {
    throw Object.assign(new Error("Nie można ustalić lokalizacji Windows PowerShell."), { status: 503 });
  }
  return path.join(windowsDirectory, "System32", "WindowsPowerShell", "v1.0", "powershell.exe");
}

function powerShellLauncherScript(script, executable) {
  const encodedScript = Buffer.from(script, "utf16le").toString("base64");
  return [
    "$ErrorActionPreference = 'Stop'",
    `$windowArguments = @('-NoLogo', '-NoProfile', '-NoExit', '-EncodedCommand', '${encodedScript}')`,
    "try {",
    `    Start-Process -FilePath ${quotePowerShell(executable)} -ArgumentList $windowArguments -WindowStyle Normal -ErrorAction Stop | Out-Null`,
    "    exit 0",
    "} catch {",
    "    [Console]::Error.WriteLine($_.Exception.Message)",
    "    exit 1",
    "}",
  ].join("\r\n");
}

function launchPowerShellWindow(script) {
  const executable = powerShellExecutable();
  const launcherScript = powerShellLauncherScript(script, executable);
  return new Promise((resolve, reject) => {
    let child;
    let stderr = "";
    try {
      child = spawn(
        executable,
        ["-NoLogo", "-NoProfile", "-Command", launcherScript],
        { stdio: ["ignore", "ignore", "pipe"], windowsHide: true, timeout: 10000 },
      );
    } catch (error) {
      reject(Object.assign(new Error(`Nie udało się otworzyć PowerShell: ${error.message}`), { status: 503 }));
      return;
    }

    child.stderr.on("data", (chunk) => {
      if (stderr.length < 2048) stderr += chunk.toString("utf8").slice(0, 2048 - stderr.length);
    });
    child.once("error", (error) => {
      reject(Object.assign(new Error(`Nie udało się otworzyć PowerShell: ${error.message}`), { status: 503 }));
    });
    child.once("close", (code) => {
      if (code === 0) {
        resolve();
        return;
      }
      reject(Object.assign(
        new Error(
          stderr.trim() ||
          `PowerShell nie otworzył okna z tunelem (kod ${code === null ? "brak" : code}).`,
        ),
        { status: 503 },
      ));
    });
  });
}

function sshCommandArguments(device, sshUser) {
  validateSshConnection(device, sshUser);
  const target = device.ip || device.hostName;
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,254}$/.test(target)) {
    throw Object.assign(new Error("Adres IP lub nazwa hosta nie może być użyta jako cel połączenia SSH."), { status: 400 });
  }
  return ["-4", `${sshUser}@${target}`];
}
function sshPowerShellScript(args) {
  if (!Array.isArray(args) || args.length !== 2 || args[0] !== "-4" ||
      !/^[A-Za-z0-9_.][A-Za-z0-9_.-]{0,63}@[A-Za-z0-9][A-Za-z0-9._-]{0,254}$/.test(args[1])) {
    throw Object.assign(new Error("Nieprawidłowe argumenty połączenia SSH."), { status: 400 });
  }
  const command = `ssh ${args.join(" ")}`;
  return [
    `Write-Host ${quotePowerShell(command)}`,
    command,
    "$sshExitCode = $LASTEXITCODE",
    "if ($sshExitCode -ne 0) {",
    "    Write-Host ('SSH zakończył się kodem ' + $sshExitCode)",
    "    Read-Host 'Naciśnij Enter, aby zamknąć okno' | Out-Null",
    "}",
  ].join("\r\n");
}
async function startSshSession(device, sshUser) {
  validateSshConnection(device, sshUser);
  await validateLocalSshHost(device.ip || device.hostName);
  if (process.platform !== "win32") throw Object.assign(new Error("Otwieranie terminala SSH jest dostępne tylko w systemie Windows."), { status: 501 });
  await launchPowerShellWindow(sshPowerShellScript(sshCommandArguments(device, sshUser)));
  return { launched: true, target: `${sshUser}@${device.ip || device.hostName}` };
}

async function startVncTunnel(device, sshUser, preferredPort) {
  validateTerminal(device, sshUser);
  const address=await validateLocalSshHost(device.ip || device.hostName);
  if (process.platform !== "win32") {
    throw Object.assign(new Error("Otwieranie tunelu w PowerShell jest dostępne tylko w systemie Windows."), { status: 501 });
  }

  const allocation = await availableLocalPort(preferredPort);
  if (!allocation.reused) {
    const args = vncTunnelArguments(device, sshUser, allocation.port);
    await launchPowerShellWindow(powerShellScript(args));
  }
  return { launched: !allocation.reused, reused: allocation.reused, localPort: allocation.port };
}

module.exports = {
  powerShellLauncherScript,
  powerShellScript,
  startVncTunnel,
  startSshSession,
  sshCommandArguments,
  sshPowerShellScript,
  vncTunnelArguments,
  availableLocalPort,
  validateLocalPort,
};


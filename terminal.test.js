const assert = require("node:assert/strict");
const test = require("node:test");
const {
  powerShellLauncherScript,
  powerShellScript,
  startVncTunnel,
  vncTunnelArguments,
  sshCommandArguments,
  sshPowerShellScript,
} = require("./terminal");

const terminal = {
  id: 1,
  category: "Terminal",
  hostName: "terminal-test",
  ip: "8.8.8.8",
};

test("builds the requested PowerShell tunnel command", () => {
  const tunnelArguments = vncTunnelArguments(
    { ...terminal, ip: "", hostName: "T104-0173" },
    "testuser",
  );
  assert.deepEqual(tunnelArguments, [
    "-L",
    "127.0.0.1:5900:localhost:5900",
    "testuser@T104-0173",
  ]);

  const script = powerShellScript(tunnelArguments);
  assert.ok(script.includes("Write-Host 'ssh -4 -L 127.0.0.1:5900:localhost:5900 testuser@T104-0173'"));
  assert.equal(
    script.split(/\r?\n/)[1],
    "ssh -4 -L 127.0.0.1:5900:localhost:5900 testuser@T104-0173",
  );
});

test("refuses PowerShell tunnels to non-local addresses", async () => {
  await assert.rejects(
    startVncTunnel({ ...terminal, hostName: "8.8.8.8" }, "lanadmin"),
    { status: 400, message: /musi wskazywać na adres lokalny/ },
  );
});

test("rejects unsafe SSH usernames and hostnames before launching PowerShell", async () => {
  await assert.rejects(
    startVncTunnel({ ...terminal, ip: "192.168.1.20" }, "admin;id"),
    { status: 400, message: /Ustaw nazwę użytkownika SSH dla tej kategorii lub globalnie w Ustawieniach/ },
  );
  await assert.rejects(
    startVncTunnel(
      { ...terminal, ip: "192.168.1.20", hostName: "host;malicious" },
      "lanadmin",
    ),
    { status: 400, message: /Nazwa hosta nie może być użyta/ },
  );
});

test("rejects unsafe values in the PowerShell SSH command", () => {
  assert.throws(
    () => powerShellScript(["-L", "127.0.0.1:5900:localhost:5900", "host;malicious"]),
    { status: 400, message: /Nieprawidłowe argumenty tunelu SSH/ },
  );
});

test("launches the tunnel script in a separate visible PowerShell window", () => {
  const script = powerShellScript(vncTunnelArguments(
    { ...terminal, hostName: "T104-0173" },
    "testuser",
  ));
  const launcher = powerShellLauncherScript(
    script,
    "C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe",
  );
  const encodedScript = launcher.match(/-EncodedCommand', '([^']+)'/)[1];

  assert.ok(launcher.includes("Start-Process"));
  assert.ok(launcher.includes("-WindowStyle Normal"));
  assert.equal(Buffer.from(encodedScript, "base64").toString("utf16le"), script);
});

test('SSH rejects option-like users and can pin a validated private IP while preserving the host-key name',async()=>{
 await assert.rejects(startVncTunnel(terminal,'-admin'),{status:400});
 assert.throws(()=>powerShellScript(['-L','127.0.0.1:5900:localhost:5900','-v@terminal-test']),{status:400});
 const args=vncTunnelArguments({...terminal,ip:'192.168.1.20',hostName:'T104-0173'},'testuser');
 const script=powerShellScript(args);assert.ok(script.includes('ssh -4 -L 127.0.0.1:5900:localhost:5900 testuser@192.168.1.20'));
 for(const value of ['8.8.8.8','192.168.1.1;whoami','host.local','::1'])assert.throws(()=>powerShellScript(args,value),{status:400});
});


test("supports distinct local ports for simultaneous terminal tunnels", () => {
  const args = vncTunnelArguments({ ...terminal, ip: "192.168.1.20" }, "testuser", 5907);
  assert.deepEqual(args, ["-L", "127.0.0.1:5907:localhost:5900", "testuser@192.168.1.20"]);
  assert.ok(powerShellScript(args).includes("ssh -4 -L 127.0.0.1:5907:localhost:5900 testuser@192.168.1.20"));
  assert.throws(() => vncTunnelArguments(terminal, "testuser", 22), { status: 400 });
});

test("builds a standalone IPv4 SSH command without a VNC tunnel", () => {
  const args = sshCommandArguments(
    { ...terminal, ip: "192.168.1.25", hostName: "T104-0173" },
    "printeradmin",
  );
  assert.deepEqual(args, ["-4", "printeradmin@192.168.1.25"]);
  const script = sshPowerShellScript(args);
  assert.equal(script.split(/\r?\n/)[1], "ssh -4 printeradmin@192.168.1.25");
  assert.ok(script.includes("Read-Host 'Naciśnij Enter, aby zamknąć okno'"));
});

test("rejects unsafe standalone SSH usernames and targets", () => {
  assert.throws(
    () => sshCommandArguments({ ...terminal, ip: "192.168.1.25" }, "-admin"),
    { status: 400 },
  );
  assert.throws(
    () => sshPowerShellScript(["-4", "user;whoami@host"]),
    { status: 400, message: /Nieprawidłowe argumenty połączenia SSH/ },
  );
});

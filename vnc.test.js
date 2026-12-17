const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { EventEmitter } = require('node:events');
const { validateViewerPath } = require('./vnc');
const viewer = 'C:\\Program Files\\TigerVNC\\vncviewer.exe';

function fixture({ platform = 'win32', file = true, tunnel = true, tunnelHost = '127.0.0.1', spawnError = false, address = '192.168.1.25' } = {}) {
  const calls = { spawn: [], dns: [], sockets: [], unref: 0, destroyed: 0 };
  const context = { module: { exports: {} }, process: { platform }, require: name => {
    if (name === 'node:fs/promises') return { stat: async () => ({ isFile: () => file }) };
    if (name === 'node:child_process') return { spawn: (command, args, options) => {
      calls.spawn.push({ command, args: [...args], options });
      const child = new EventEmitter(); child.unref = () => calls.unref++;
      setImmediate(() => child.emit(spawnError ? 'error' : 'spawn', spawnError ? new Error('ENOENT') : undefined));
      return child;
    } };
    if (name === 'node:net') return { createConnection: options => {
      calls.sockets.push(options); const socket = new EventEmitter();
      socket.destroy = () => calls.destroyed++; socket.setTimeout = () => {};
      const connected = tunnel && options.host === tunnelHost;
      setImmediate(() => socket.emit(connected ? 'connect' : 'error', connected ? undefined : new Error('ECONNREFUSED')));
      return socket;
    } };
    if (name === './ping') return { resolvePrivateAddress: async target => { calls.dns.push(target); return address; }, isPrivateAddress: require('./ping').isPrivateAddress };
    return require(name);
  } };
  vm.runInNewContext(fs.readFileSync(require.resolve('./vnc'), 'utf8'), context);
  return { ...context.module.exports, calls };
}

test('TigerVNC path accepts local viewer paths with spaces and rejects commands, UNC, ADS and other executables', () => {
  assert.equal(validateViewerPath(''), '');
  assert.equal(validateViewerPath('  ' + viewer + '  '), viewer);
  assert.equal(validateViewerPath('C:/Apps & Tools/TigerVNC/vncviewer.exe'), 'C:\\Apps & Tools\\TigerVNC\\vncviewer.exe');
  for (const value of [null, {}, 1, 'vncviewer.exe', 'C:vncviewer.exe', '\\\\server\\share\\vncviewer.exe', 'C:\\Windows\\cmd.exe', '"'+viewer+'"', viewer+' -listen', 'C:\\Apps:stream\\vncviewer.exe', 'C:\\Apps\n\\vncviewer.exe']) {
    assert.throws(() => validateViewerPath(value), { status: 400 });
  }
});

test('non-terminal viewer uses a freshly validated private address and a shell-free argument array', async () => {
  const f = fixture();
  await f.startTigerVnc({ category: 'Komputer', hostName: 'N-HOST', ip: '', temporaryIp: '192.168.1.99' }, viewer);
  assert.deepEqual(f.calls.dns, ['N-HOST']);
  assert.deepEqual(f.calls.spawn[0].args, ['192.168.1.25']);
  assert.equal(f.calls.spawn[0].command, viewer);
  assert.equal(f.calls.spawn[0].options.shell, false);
  assert.equal(f.calls.spawn[0].options.windowsHide, false);
  assert.equal(f.calls.unref, 1);
  await f.startTigerVnc({ category: 'Komputer', hostName: 'N-HOST', ip: '192.168.1.30' }, viewer);
  assert.deepEqual(f.calls.dns, ['N-HOST', '192.168.1.30']);
});

test('terminal viewer uses the requested localhost TCP port and never resolves the terminal directly', async () => {
  const f = fixture();
  const result = await f.startTigerVnc({ category: 'Terminal', hostName: 'T-HOST', ip: '192.168.1.25' }, viewer, 5907);
  assert.equal(result.viaTunnel, true);
  assert.deepEqual(f.calls.dns, []);
  assert.equal(f.calls.sockets[0].host, '127.0.0.1'); assert.equal(f.calls.sockets[0].port, 5907);
  assert.equal(f.calls.destroyed, 1);
  assert.deepEqual(f.calls.spawn[0].args, ['localhost::5907']);
});

test('detects an SSH tunnel bound only to the IPv6 loopback address', async () => {
  const f = fixture({ tunnelHost: '::1' });
  const result = await f.startTigerVnc({ category: 'Terminal', hostName: 'T-HOST', ip: '192.168.1.25' }, viewer, 49675);
  assert.equal(result.target, 'localhost::49675');
  assert.deepEqual(f.calls.sockets.map(socket => socket.host), ['127.0.0.1', '::1']);
  assert.equal(f.calls.spawn.length, 1);
});

test('missing SSH tunnel prevents launching TigerVNC for a terminal', async () => {
  const f = fixture({ tunnel: false });
  await assert.rejects(f.startTigerVnc({ category: 'Terminal' }, viewer), { status: 409, message: /tunelu SSH/ });
  assert.equal(f.calls.spawn.length, 0); assert.equal(f.calls.destroyed, 2);
});

test('missing configuration, file, unsupported OS, public destination and spawn errors give useful failures', async () => {
  const device = { category: 'Komputer', hostName: 'N-HOST' };
  await assert.rejects(fixture().startTigerVnc(device, ''), { status: 400, message: /Konfiguracja/ });
  await assert.rejects(fixture({ file: false }).startTigerVnc(device, viewer), { status: 400, message: /Nie znaleziono pliku/ });
  await assert.rejects(fixture({ platform: 'linux' }).startTigerVnc(device, viewer), { status: 501 });
  const f = fixture({ address: '8.8.8.8' });
  await assert.rejects(f.startTigerVnc(device, viewer), { status: 400 }); assert.equal(f.calls.spawn.length, 0);
  await assert.rejects(fixture({ spawnError: true }).startTigerVnc(device, viewer), { status: 503 });
});

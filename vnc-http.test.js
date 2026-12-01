const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), net = require('node:net');
const { spawn } = require('node:child_process');

test('TigerVNC settings persist independently of SSH and native operations require same-origin requests', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lanwatch-vnc-'));
  const listener = net.createServer(); await new Promise(resolve => listener.listen(0, '127.0.0.1', resolve));
  const port = listener.address().port; await new Promise(resolve => listener.close(resolve));
  const base = `http://127.0.0.1:${port}`, env = { ...process.env, PORT: String(port), DB_PATH: path.join(dir, 'test.sqlite') };
  let child;
  const start = () => { child = spawn(process.execPath, ['server.js'], { cwd: __dirname, env, stdio: 'ignore' }); };
  const stop = async () => { if (!child || child.exitCode !== null || child.signalCode !== null) return; const done = new Promise(resolve => child.once('exit', resolve)); child.kill(); await done; };
  async function ready() { for (let i=0;i<80;i++) { try { if ((await fetch(base+'/api/tigervnc/settings')).ok) return; } catch {} await new Promise(resolve => setTimeout(resolve, 100)); } throw new Error('Server unavailable'); }
  async function request(route, method='GET', body, origin=base) { return fetch(base+route, { method, headers: { ...(origin ? { Origin: origin } : {}), 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) }); }
  try {
    start(); await ready();
    assert.deepEqual(await (await request('/api/tigervnc/settings')).json(), { executablePath: '' });
    const executablePath = 'C:\\Program Files\\TigerVNC\\vncviewer.exe';
    assert.equal((await request('/api/tigervnc/settings', 'PUT', { executablePath }, null)).status, 403);
    assert.equal((await request('/api/tigervnc/settings', 'PUT', { executablePath }, 'http://example.org')).status, 403);
    assert.equal((await request('/api/devices/1/tigervnc', 'POST', undefined, null)).status, 403);
    assert.equal((await request('/api/tigervnc/settings', 'PUT', { executablePath })).status, 200);
    assert.equal((await request('/api/tigervnc/settings', 'PUT', { executablePath: 'C:\\Windows\\cmd.exe' })).status, 400);
    assert.equal((await request('/api/settings', 'PUT', { sshUser: 'admin' })).status, 200);
    await stop(); start(); await ready();
    assert.deepEqual(await (await request('/api/tigervnc/settings')).json(), { executablePath });
    assert.deepEqual(await (await request('/api/settings')).json(), { sshUser: 'admin' });
    assert.equal((await request('/api/devices/9999/tigervnc', 'POST')).status, 404);
    assert.equal((await request('/api/tigervnc/settings', 'PUT', { executablePath: '' })).status, 200);
  } finally { await stop(); fs.rmSync(dir, { recursive: true, force: true }); }
});

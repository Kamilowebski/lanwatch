(() => {
  const form = document.getElementById('tigervnc-settings-form');
  const input = document.getElementById('tigervnc-path');
  const status = document.getElementById('tigervnc-save-state');
  const save = form.querySelector('button[type=submit]');
  let dirty = false, loading = false;
  function state(text, kind) { status.textContent = text; status.dataset.state = kind; }
  async function load() {
    if (dirty || loading) return;
    loading = true;
    try {
      const settings = await api('/api/tigervnc/settings');
      if (!dirty && document.activeElement !== input) {
        input.value = settings.executablePath;
        state(settings.executablePath ? 'Ustawienia wczytane' : 'Nie ustawiono ścieżki do TigerVNC.', 'saved');
      }
    } catch (error) { if (!dirty) state(error.message, 'error'); }
    finally { loading = false; }
  }
  input.addEventListener('input', () => { dirty = true; state('Niezapisane zmiany', 'dirty'); });
  form.addEventListener('submit', async event => {
    event.preventDefault(); if (save.disabled) return;
    const draft = input.value; save.disabled = true; state('Zapisywanie…', 'saving');
    try {
      const settings = await api('/api/tigervnc/settings', { method: 'PUT', body: JSON.stringify({ executablePath: draft }) });
      if (input.value === draft) {
        input.value = settings.executablePath; dirty = false;
        state(settings.executablePath ? 'Zapisano ścieżkę do TigerVNC.' : 'Uruchamianie TigerVNC wyłączone.', 'saved');
      } else state('Niezapisane zmiany', 'dirty');
    } catch (error) { state(error.message, 'error'); }
    finally { save.disabled = false; }
  });
  document.querySelector('a[href="#settings-tigervnc"]').addEventListener('click', load);
  const wait = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));
  const portStorageKey = 'lanwatch-tigervnc-ports';
  function readPorts() { try { const value = JSON.parse(localStorage.getItem(portStorageKey) || '{}'); return value && typeof value === 'object' && !Array.isArray(value) ? value : {}; } catch { return {}; } }
  function rememberPort(deviceId, port) { const ports = readPorts(); ports[String(deviceId)] = port; localStorage.setItem(portStorageKey, JSON.stringify(ports)); }

  window.launchSsh = async (device, button) => {
    if (button.disabled) return;
    button.disabled = true;
    try {
      const result = await api(`/api/devices/${device.id}/ssh`, { method: 'POST', body: JSON.stringify({}) });
      notify(`Otwarto terminal SSH dla ${device.hostName} (${result.target}).`, 'success');
      return result;
    } catch (error) { notify(error.message, 'danger'); }
    finally { if (button.isConnected) button.disabled = false; }
  };
  window.launchTigerVnc = async (device, button) => {
    if (button.disabled) return; button.disabled = true;
    try {
      const result = await api(`/api/devices/${device.id}/tigervnc`, { method: 'POST', body: JSON.stringify({}) });
      notify(`Uruchomiono TigerVNC dla ${device.hostName} (${result.target}).`, 'success'); return result;
    } catch (error) { notify(error.message, 'danger'); }
    finally { if (button.isConnected) button.disabled = false; }
  };
  window.launchTunnelVnc = async (device, button) => {
    if (button.disabled) return;
    if (String(device.category).toLocaleLowerCase('pl') !== 'terminal') { notify('TunelVNC jest dostępny wyłącznie dla kategorii Terminal.', 'warning'); return; }
    button.disabled = true;
    try {
      const rememberedPort = readPorts()[String(device.id)];
      const preferredPort = Number.isInteger(rememberedPort) && rememberedPort >= 5900 && rememberedPort <= 65535 ? rememberedPort : undefined;
      const tunnel = await api(`/api/devices/${device.id}/terminal/tunnel`, { method: 'POST', body: JSON.stringify({ preferredPort }) });
      const localPort = tunnel.localPort; rememberPort(device.id, localPort);
      if (!tunnel.reused) notify(`Zaloguj się przez SSH w PowerShell dla ${device.hostName}. Port lokalny: ${localPort}. TigerVNC uruchomi się automatycznie po zestawieniu tunelu.`);
      else notify(`Wykryto aktywny tunel dla ${device.hostName} na porcie ${localPort}. Otwieram kolejne okno TigerVNC.`);
      const deadline = Date.now() + 120000;
      while (Date.now() < deadline) {
        try {
          const result = await api(`/api/devices/${device.id}/tigervnc`, { method: 'POST', body: JSON.stringify({ localPort }) });
          notify(`Uruchomiono TigerVNC dla ${device.hostName} przez tunel SSH (localhost:${localPort}).`, 'success'); return result;
        } catch (error) { if (error.status !== 409) throw error; }
        await wait(1000);
      }
      throw new Error('Nie wykryto tunelu SSH w ciągu 2 minut. Sprawdź logowanie w PowerShell i spróbuj ponownie.');
    } catch (error) { notify(error.message, 'danger'); }
    finally { if (button.isConnected) button.disabled = false; }
  };
  load();
})();

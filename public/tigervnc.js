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
  window.launchTigerVnc = async (device, button) => {
    if (button.disabled) return;
    button.disabled = true;
    try {
      const result = await api(`/api/devices/${device.id}/tigervnc`, { method: 'POST' });
      notify(`Uruchomiono TigerVNC dla ${device.hostName}${result.viaTunnel ? ' przez tunel SSH (localhost:5900)' : ` (${result.target})`}.`, 'success');
    } catch (error) { notify(error.message, 'danger'); }
    finally { if (button.isConnected) button.disabled = false; }
  };
  load();
})();

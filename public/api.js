// Shared API client. Loaded before every feature module.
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


window.api = api;

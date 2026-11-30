// Capa de acceso al backend + detección automática del modo demo.
// La URL del backend viene de VITE_API_URL (.env.development / .env.production).
export const API_URL = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
export const TIMEOUT_MS = 4000;

const BASE = import.meta.env.BASE_URL;           // './' en producción
export const asset = (ruta) => `${BASE}${ruta}`.replace(/\/\.\//, '/');

export const estado = { demo: false, motivo: '' };

/** fetch con timeout (AbortController). */
export async function fetchTimeout(url, opt = {}, ms = TIMEOUT_MS) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try { return await fetch(url, { ...opt, signal: ctl.signal }); }
  finally { clearTimeout(t); }
}

/** Llama al backend. Lanza Error si hay timeout, error de red (CORS/mixed content) o HTTP != 2xx. */
export async function api(ruta, opt = {}, ms = 50000) {   // el backend puede tardar en la 1a consulta (NASA + SoilGrids + GBIF)
  let r;
  try { r = await fetchTimeout(`${API_URL}${ruta}`, opt, ms); }
  catch (e) { throw new Error(e.name === 'AbortError' ? 'el servidor tardó demasiado en responder' : e.message); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || `HTTP ${r.status}`);
  return j;
}

/** Comprueba /health (máx. 4 s). Devuelve true si el backend responde. */
export async function backendVivo() {
  if (!API_URL || /TU-SERVIDOR/.test(API_URL)) { estado.motivo = 'URL del backend sin configurar'; return false; }
  try {
    const r = await fetchTimeout(`${API_URL}/health`, {}, TIMEOUT_MS);
    if (!r.ok) throw new Error('HTTP ' + r.status);
    await r.json();                         // si el hosting devuelve HTML (anti-bots) esto falla y se activa el demo
    return true;
  } catch (e) { estado.motivo = e.name === 'AbortError' ? 'sin respuesta en 4 s' : e.message; return false; }
}

let demoCache = null;
export async function cargarDemo() {
  if (!demoCache) {
    const d = await (await fetch(asset('data/demo.json'))).json();
    // Acepta el formato de generar-demo (lugares / gbif.total) y el del backend (ubicaciones / gbif.total_gbif)
    d.lugares = (d.lugares || d.ubicaciones || []).map((l) => ({ ...l, lugar: l.nombre || l.lugar }));
    d.gbif = { total: d.gbif?.total ?? d.gbif?.total_gbif ?? (d.gbif?.puntos?.length || 0), puntos: d.gbif?.puntos || [] };
    demoCache = d;
  }
  return demoCache;
}

/** Banner visible cuando la app funciona con datos precargados. */
export function mostrarBanner(texto) {
  let b = document.getElementById('banner-demo');
  if (!b) { b = document.createElement('div'); b.id = 'banner-demo'; document.body.appendChild(b); }
  b.textContent = texto; b.hidden = false;
}

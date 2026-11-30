import Globe from 'globe.gl';
import { API_URL, api, backendVivo, cargarDemo, mostrarBanner, estado as modo, asset } from './api.js';
import { analisisDemo } from './reglas.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const lista = []; let nAB = 0, demo = null;
const LS = 'observatorio-guardados';

const world = Globe()($('globe')).globeImageUrl(asset('img/earth.jpg')).backgroundColor('#0b1020')
  .pointLat('lat').pointLng('lng').pointColor(() => '#fb923c').pointRadius(0.12).pointAltitude(0.004)
  .ringLat('lat').ringLng('lng').ringColor((d) => () => d.color).ringMaxRadius(3).ringPropagationSpeed(2).ringRepeatPeriod(900)
  .arcColor(() => ['#4ade80', '#60a5fa']).arcStroke(0.5)
  .onGlobeClick(({ lat, lng }) => analizar(lat, lng));

// El globo se ajusta al contenedor (el iframe de itch.io cambia de tamaño al entrar/salir de pantalla completa)
const fit = () => world.width($('globe').clientWidth || innerWidth).height($('globe').clientHeight || innerHeight);
fit(); addEventListener('resize', fit); new ResizeObserver(fit).observe($('globe')); setTimeout(fit, 300);

// ---------- modo demo ----------
async function activarDemo(motivo) {
  if (modo.demo) return;
  modo.demo = true; modo.motivo = motivo || modo.motivo;
  demo = await cargarDemo();
  mostrarBanner('Modo demo: datos precargados (el servidor no responde). Se usa el lugar de ejemplo más cercano a tu clic.');
  $('t-db').textContent = 'Guardados en este navegador (top 10)';
  console.warn('Modo demo activado:', modo.motivo);
  $('estado').textContent = 'Modo demo: haz clic en el globo para ver los lugares de ejemplo.';
  cargarGuardados();
}

// Si una consulta falla pero el servidor sigue vivo (p. ej. SoilGrids lento), se usa el demo SOLO para esa consulta
// y el modo en vivo se mantiene. Si el servidor no responde a /health, se activa el modo demo completo.
async function caer(e) {
  if (!modo.demo && await backendVivo()) { console.warn('Consulta fallida, se usa el demo solo esta vez:', e.message); return 'puntual'; }
  await activarDemo(e.message); return 'demo';
}

// ---------- ocurrencias GBIF ----------
$('btn-gbif').onclick = async () => {
  $('estado').textContent = 'Cargando ocurrencias de GBIF…';
  try {
    if (modo.demo) throw new Error('demo');
    const j = await api('/api/geo/gbif?especie=' + encodeURIComponent($('especie').value));
    pintarPuntos(j.puntos, j.total_gbif);
  } catch (e) {
    if (!modo.demo) await caer(e);
    demo ??= await cargarDemo();
    pintarPuntos(demo.gbif.puntos, demo.gbif.total, true);
  }
};
function pintarPuntos(p, total, d) {
  world.pointsData(p.map((x) => ({ lat: x[0], lng: x[1] })));
  $('estado').textContent = `GBIF${d ? ' (demo)' : ''}: ${total.toLocaleString()} registros en total; se muestran ${p.length}.`;
}

// ---------- análisis de un lugar ----------
async function analizar(lat, lng) {
  $('estado').textContent = 'Consultando clima, suelo y biodiversidad… (la primera vez tarda)';
  let a;
  try {
    if (modo.demo) throw new Error('demo');
    a = await api(`/api/geo/analisis?lat=${lat.toFixed(4)}&lon=${lng.toFixed(4)}`);
  } catch (e) {
    if (!modo.demo) await caer(e);
    demo ??= await cargarDemo();
    a = analisisDemo(demo, lat, lng);
  }
  a.especie = $('especie').value.trim() || a.especie;
  a.tag = $('ab').checked ? (nAB++ % 2 === 0 ? 'A' : 'B') : '•';
  lista.push(a);
  const col = { A: '#4ade80', B: '#60a5fa', '•': '#facc15' }[a.tag];
  world.ringsData([...world.ringsData(), { lat: a.lat, lng: a.lon, color: col }]);
  const par = lista.slice(-2);
  if ($('ab').checked && par.length == 2 && par[0].tag == 'A' && par[1].tag == 'B')
    world.arcsData([{ startLat: par[0].lat, startLng: par[0].lon, endLat: par[1].lat, endLng: par[1].lon }]);
  world.pointOfView({ lat: a.lat, lng: a.lon, altitude: 1.8 }, 800);
  $('estado').textContent = a.demo ? `Demo: lugar de ejemplo más cercano (a ${a.distancia_km} km de tu clic).` : 'Listo.';
  panel(a); ranking();
}

function panel(a) {
  const c = a.clima, s = a.suelo || {}, par = lista.slice(-2);
  let cmp = '';
  if (a.tag == 'B' && par.length == 2 && par[0].tag == 'A') {
    const x = par[0].idoneidad, y = par[1].idoneidad;
    cmp = `<h2>Comparación A/B</h2><b>${x == y ? 'Empate' : (x > y ? 'Gana A' : 'Gana B')}</b>: A ${x} vs B ${y}`;
  }
  $('panel').innerHTML = `<h2>${esc(a.tag)} · ${esc(a.lugar || 'Sin nombre')}</h2><div class="m">${a.lat}, ${a.lon}</div>
  <div class="big">${a.idoneidad}<span class="m" style="font-size:14px"> / 100 idoneidad</span></div>
  <table><tr><td>Temp. media</td><td>${c.temp_media} °C</td></tr><tr><td>Precipitación</td><td>${c.precip_anual} mm/año</td></tr>
  <tr><td>Radiación</td><td>${c.radiacion} MJ/m²/día</td></tr>${a.suelo ? `<tr><td>pH suelo</td><td>${s.ph ?? 's/d'}</td></tr>
  <tr><td>Arcilla / arena</td><td>${s.arcilla_pct ?? 's/d'} % / ${s.arena_pct ?? 's/d'} %</td></tr>` : '<tr><td>Suelo</td><td>sin datos de suelo</td></tr>'}
  <tr><td>Registros GBIF (200 km)</td><td>${a.ocurrencias ?? 's/d'}</td></tr></table>
  <div class="m">Clima: ${esc(c.fuente)}</div>
  <h2>Decisiones</h2><ul>${a.decisiones.map((d) => `<li class="n-${esc(d.nivel)}"><b>${esc(d.alerta)}</b><br>${esc(d.recomendacion)}</li>`).join('') || '<li>Sin alertas para esta ubicación.</li>'}</ul>
  <a class="btn" href="lab.html?temp=${encodeURIComponent(c.temp_media)}">🌱 Simular aquí</a><button id="btn-g">💾 Guardar análisis</button><span id="g-msg" class="m"></span>${cmp}`;
  $('btn-g').onclick = () => guardar(a, c, s);
}

async function guardar(a, c, s) {
  const reg = { lat: a.lat, lon: a.lon, lugar: a.lugar, especie: a.especie, temp_media: c.temp_media, precip_anual: c.precip_anual, radiacion: c.radiacion,
    ph: s.ph, arcilla_pct: s.arcilla_pct, arena_pct: s.arena_pct, ocurrencias: a.ocurrencias, idoneidad: a.idoneidad, decisiones: a.decisiones };
  try {
    if (modo.demo) throw new Error('demo');
    await api('/api/geo/guardar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(reg) });
  } catch (e) {
    if (!modo.demo && await backendVivo()) { $('g-msg').textContent = ' No se pudo guardar (' + e.message + '). Intenta de nuevo.'; return; }
    if (!modo.demo) await activarDemo(e.message);
    try { const l = JSON.parse(localStorage.getItem(LS) || '[]'); l.push(reg); localStorage.setItem(LS, JSON.stringify(l)); }
    catch { $('g-msg').textContent = ' No se pudo guardar'; return; }
  }
  $('g-msg').textContent = ' Guardado ✔'; cargarGuardados();
}

const nombreCorto = (a) => esc((a.lugar || a.lat + ', ' + a.lon).split(',').slice(0, 2).join(','));
function ranking() {
  $('rank').innerHTML = [...lista].sort((x, y) => y.idoneidad - x.idoneidad).slice(0, 8)
    .map((a) => `<li><b>${a.idoneidad}</b> · ${esc(a.tag)} ${nombreCorto(a)}</li>`).join('');
}
async function cargarGuardados() {
  let l = [];
  try {
    if (modo.demo) l = JSON.parse(localStorage.getItem(LS) || '[]').sort((x, y) => y.idoneidad - x.idoneidad).slice(0, 10);
    else l = await api('/api/geo/guardados');
  } catch { /* sin guardados */ }
  $('rank-db').innerHTML = l.map((a) => `<li><b>${a.idoneidad}</b> · ${nombreCorto(a)} <span class="m">${esc(a.especie)}</span></li>`).join('') || '<li class="m">Aún no hay análisis guardados.</li>';
}

// ---------- créditos y pantalla completa ----------
const abrir = (v) => { $('modal').hidden = !v; if (v) $('m-x').focus(); };
$('btn-creditos').onclick = () => abrir(true); $('m-x').onclick = () => abrir(false);
$('modal').onclick = (e) => { if (e.target === $('modal')) abrir(false); };
addEventListener('keydown', (e) => { if (e.key === 'Escape') abrir(false); });
if (document.fullscreenEnabled) {
  $('btn-fs').hidden = false;
  $('btn-fs').onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen());
}

// ---------- arranque: ¿responde el backend? ----------
(async () => {
  if (await backendVivo()) { cargarGuardados(); }
  else await activarDemo();
})();

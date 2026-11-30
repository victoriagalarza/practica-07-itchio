// Genera public/data/demo.json consultando el backend REAL (Parte A).
// Uso:  API=https://tu-servidor node scripts/generar-demo.mjs
// Lee los lugares de scripts/lugares.json, consulta /api/geo/analisis para cada uno y /api/geo/gbif para los puntos del globo.
import { readFileSync, writeFileSync } from 'node:fs';
const API = (process.env.API || '').replace(/\/$/, '');
if (!API) { console.error('Define API=https://tu-servidor'); process.exit(1); }
const especie = process.env.ESPECIE || 'Lilium candidum';
const lugares = JSON.parse(readFileSync(new URL('./lugares.json', import.meta.url)));
const get = async (u) => { const r = await fetch(API + u, { signal: AbortSignal.timeout(60000) }); if (!r.ok) throw new Error(u + ' -> HTTP ' + r.status); return r.json(); };
const salida = { _nota: 'Datos reales consultados con scripts/generar-demo.mjs', generado: new Date().toISOString().slice(0, 10), especie, lugares: [], gbif: { total: 0, puntos: [] } };
for (const l of lugares) {
  try {
    const a = await get(`/api/geo/analisis?lat=${l.lat}&lon=${l.lon}`);
    salida.lugares.push({ lugar: l.nombre || a.lugar, lat: a.lat, lon: a.lon, clima: a.clima, suelo: a.suelo, ocurrencias: a.ocurrencias });
    console.log('OK ', l.nombre);
  } catch (e) { console.warn('FALLÓ', l.nombre, e.message); }
}
const g = await get(`/api/geo/gbif?especie=${encodeURIComponent(especie)}`);
salida.gbif = { total: g.total_gbif, puntos: g.puntos };
writeFileSync(new URL('../public/data/demo.json', import.meta.url), JSON.stringify(salida));
console.log(`demo.json: ${salida.lugares.length} lugares, ${salida.gbif.puntos.length} puntos GBIF`);

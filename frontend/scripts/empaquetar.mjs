// Crea itch-build.zip con el CONTENIDO de dist/ (index.html en la raíz) y verifica los requisitos de itch.io.
// ZIP escrito en Node puro (funciona en Windows, Mac y Linux; rutas con "/" como exige itch.io).
import { readdirSync, statSync, readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { deflateRawSync, crc32 } from 'node:zlib';

if (!existsSync('dist/index.html')) { console.error('Falta dist/index.html: ejecuta primero npm run build'); process.exit(1); }
const todos = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? todos(p) : [p]; });
const archivos = todos('dist');
const total = archivos.reduce((a, f) => a + statSync(f).size, 0);
const grande = Math.max(...archivos.map((f) => statSync(f).size));
console.log(`${archivos.length} archivos, ${(total / 1048576).toFixed(2)} MB, el mayor ${(grande / 1048576).toFixed(2)} MB`);
if (archivos.length > 1000 || total > 500 * 1048576 || grande > 200 * 1048576) { console.error('Excede los límites de itch.io'); process.exit(1); }
const html = readFileSync('dist/index.html', 'utf8');
if (/(src|href)=["']\/[^/]/.test(html)) { console.error('index.html tiene rutas absolutas (/...): deben ser relativas (./)'); process.exit(1); }

const partes = [], central = []; let pos = 0;
for (const f of archivos) {
  const nombre = Buffer.from(relative('dist', f).split(sep).join('/'));
  const datos = readFileSync(f), comp = deflateRawSync(datos), crc = crc32(datos) >>> 0;
  const h = Buffer.alloc(30);
  h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x0800, 6); h.writeUInt16LE(8, 8);
  h.writeUInt32LE(crc, 14); h.writeUInt32LE(comp.length, 18); h.writeUInt32LE(datos.length, 22); h.writeUInt16LE(nombre.length, 26);
  partes.push(h, nombre, comp);
  const c = Buffer.alloc(46);
  c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(0x0800, 8); c.writeUInt16LE(8, 10);
  c.writeUInt32LE(crc, 16); c.writeUInt32LE(comp.length, 20); c.writeUInt32LE(datos.length, 24); c.writeUInt16LE(nombre.length, 28); c.writeUInt32LE(pos, 42);
  central.push(c, nombre);
  pos += 30 + nombre.length + comp.length;
}
const cd = Buffer.concat(central), fin = Buffer.alloc(22);
fin.writeUInt32LE(0x06054b50, 0); fin.writeUInt16LE(archivos.length, 8); fin.writeUInt16LE(archivos.length, 10);
fin.writeUInt32LE(cd.length, 12); fin.writeUInt32LE(pos, 16);
rmSync('itch-build.zip', { force: true });
writeFileSync('itch-build.zip', Buffer.concat([...partes, cd, fin]));
console.log('Listo: itch-build.zip (súbelo a itch.io como "HTML, played in the browser")');
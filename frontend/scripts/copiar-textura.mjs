// Copia la textura de la Tierra desde el paquete three-globe a public/img/ (así el build no depende de unpkg)
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
const origen = 'node_modules/three-globe/example/img/earth-blue-marble.jpg';
mkdirSync('public/img', { recursive: true });
if (existsSync(origen)) { copyFileSync(origen, 'public/img/earth.jpg'); console.log('Textura copiada a public/img/earth.jpg'); }
else if (!existsSync('public/img/earth.jpg')) console.warn('AVISO: pon una imagen equirectangular de la Tierra en public/img/earth.jpg');

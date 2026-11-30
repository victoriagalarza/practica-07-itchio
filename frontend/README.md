# Observatorio Global de Cultivos — Proyecto final (itch.io)

Proyecto de clase de *Bioinformática y Biología Computacional Avanzados* (CUCEI, Universidad de Guadalajara). Profesor: **José Luis David Bonilla Carranza**. Desarrollo: Victoria Angélica Galarza Pérez y Fernando José Alexander Cruz Castro.

- **Proyecto en itch.io:** [COMPLETAR: enlace público o restringido + contraseña]
- **Backend desplegado:** alwaysdata — `https://observatorio-cultivos.alwaysdata.net/health`
- **Código del backend:** [COMPLETAR: enlace al repositorio del backend de Fernando].
- **Build (ZIP):** en *Releases* de este repositorio (`itch-build.zip`).

> **Nota sobre los datos de suelo:** el dato de suelo (SoilGrids) falla con frecuencia porque esa API es inestable. La app lo maneja como `null` y muestra «sin datos de suelo»; en un momento puede mostrarlo y en la siguiente consulta no. En ese caso la idoneidad se calcula con las demás fuentes (los pesos se redistribuyen).

---

## 1. Instrucciones de build y despliegue

Frontend estático (Vite + Three.js/globe.gl) que se sube a itch.io. Si el backend (FlightPHP + MySQL) no responde en 4 s, la app cambia sola a **modo demo** con `public/data/demo.json`.

### Estructura
- `index.html` + `src/observatorio.*` → globo, panel, A/B, guardar, créditos, pantalla completa.
- `lab.html` + `src/lab.*` → laboratorio de simulación (práctica 5), al que lleva "Simular aquí".
- `src/api.js` → URL del backend (`VITE_API_URL`), fetch con timeout, `/health`, banner demo.
- `src/reglas.js` → copia en JS de la idoneidad y las decisiones de `geo.php` (para el demo).
- `public/data/demo.json` → datos de respaldo.
- `scripts/` → `generar-demo.mjs`, `empaquetar.mjs`, `copiar-textura.mjs`.

### Pasos
```bash
npm install            # instala dependencias y copia la textura a public/img/earth.jpg
npm run dev            # desarrollo (.env.development)
```
1. Edita `.env.production` con la URL HTTPS del backend, **sin barra final**.
2. Datos demo reales: `API=https://tu-servidor npm run demo` (lugares en `scripts/lugares.json`).
3. `npm run release` → compila a `dist/` y crea `itch-build.zip` (con `index.html` en la raíz; verifica límites de itch.io y rutas relativas).
4. En itch.io: proyecto tipo **HTML**, subir el ZIP, marcar *This file will be played in the browser*, viewport 1280×720, activar *Fullscreen button*. Publicar como Draft → Restricted → Public tras probar.

### Qué necesita el backend
- `GET /health` → `{"ok":true}`.
- CORS para itch.io y respuesta a OPTIONS (preflight):
```php
$origen = $_SERVER['HTTP_ORIGIN'] ?? '';
if (preg_match('#^https://([a-z0-9-]+\.)*(itch\.zone|hwcdn\.net|itch\.io)$#', $origen)) {
    header("Access-Control-Allow-Origin: $origen");
    header('Vary: Origin');
    header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type');
}
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') { http_response_code(204); exit; }
Flight::route('GET /health', fn() => Flight::json(['ok' => true]));
```
[COMPLETAR por la Parte A: la configuración final de CORS que quedó en producción.]

---

## 2. Respuestas a las preguntas

**1. ¿Qué partes subiste a itch.io y cuáles no? ¿Por qué?**
Subimos el frontend estático: el globo (globe.gl/Three.js), el panel, el comparador A/B, el laboratorio de simulación, los créditos y el `demo.json`. No se puede subir el backend (FlightPHP, MySQL y el proxy cURL a las APIs) porque itch.io solo hospeda archivos estáticos dentro de un iframe y no ejecuta PHP ni bases de datos. Tampoco subimos claves ni secretos: el frontend no contiene ninguno.

**2. ¿Qué hosting gratuito elegiste y por qué? ¿Qué limitaciones?**
Elegimos **alwaysdata** (PHP + MySQL con HTTPS). [COMPLETAR por la Parte A: razón de la elección y limitaciones. Dato que sí sabemos: antes se probaron otros dos hostings gratuitos y se descartaron por su sistema anti-bots, que bloqueaba las llamadas `fetch` desde el iframe de itch.io. Añadir también: cuotas, suspensión por inactividad y base de datos.] Otra limitación: SoilGrids es inestable y a veces no devuelve datos de suelo (ver la nota al inicio).

**3. Flujo completo.**
Navegador → iframe de itch.io (carga el HTML/JS estático) → `fetch` a `https://backend/health` (4 s de tiempo máximo) → si responde: `fetch` a `/api/geo/analisis` por HTTPS → el backend PHP revisa primero la **caché MySQL** → si no hay copia vigente (7 días), el proxy **cURL** consulta las APIs externas (NASA POWER, SoilGrids, GBIF, Nominatim) → guarda la respuesta en MySQL → devuelve **JSON** → el frontend calcula/muestra el panel. Si `/health` falla, o cualquier consulta falla, el frontend carga `data/demo.json` y muestra el banner "Modo demo".

**4. Errores de CORS o mixed content y cómo los resolviste.**
[COMPLETAR: errores reales que aparecieron en la consola y sus soluciones, más los encabezados configurados (ver sección 1). Pegar también la captura de la consola.]

**5. ¿Cómo funciona el modo demo? ¿Qué ubicaciones y datos incluiste?**
Al cargar, la app hace `fetch` a `/health` con un tope de 4 s. Si falla, tarda más, o el hosting devuelve HTML en lugar de JSON (típico del anti-bots de los hostings gratuitos), carga `./data/demo.json` y muestra un banner naranja. También se activa a mitad de uso si una consulta falla. En demo, al hacer clic se usa el **lugar precargado más cercano** (se indica la distancia), la idoneidad y las decisiones se calculan en el navegador con las mismas reglas del backend (`src/reglas.js`) y los análisis guardados van a `localStorage`.
El demo incluye 8 lugares de climas contrastantes —Guadalajara, Jutiapa, Córdoba (España), Atenas, Lyon, Marrakech, Bogotá y Manaos— para que se vean resultados distintos: lugares con registros de la especie (Mediterráneo, Francia) y lugares sin ellos (Jutiapa, Manaos), climas secos, fríos y tropicales, y suelos ácidos y alcalinos. Cada lugar guarda clima, suelo y número de registros GBIF, y el archivo incluye hasta 300 puntos de ocurrencia para el globo. [COMPLETAR: confirmar la lista final y la fecha de consulta del `demo.json` real.]

**6. ¿Qué optimizaciones aplicaste al build? Comparación.**
- *Antes:* 4 archivos propios (≈ 90 KB: `index.html`, `observatorio.html`, `main.js`, `style.css`) sin empaquetar; Three.js, globe.gl, Chart.js y la textura se descargaban en cada visita desde CDNs externos (unpkg, jsDelivr).
- *Después:* **9 archivos, 3.55 MB** en total (el mayor, 1.39 MB), con todas las librerías incluidas dentro del propio ZIP y sin dependencia de CDNs externos. Vite aplicó minificación, división de código en 3 archivos JS (≈ 650 KB de JS comprimido con gzip entre los tres) y rutas relativas (`base: './'`).
- El tamaño total creció porque ahora incluimos las librerías y la textura, pero el proyecto ya no depende de terceros para cargar y cumple con los límites de itch.io (1,000 archivos / 500 MB / 200 MB por archivo).
- *No aplicamos* compresión de texturas ni modelos (WebP/KTX2/Draco): no usamos modelos glTF y la textura del globo se dejó en JPG. Sería la siguiente mejora.
[COMPLETAR: tamaño exacto de `itch-build.zip` y de `dist/` en tu computadora si quieres cifras finales.]

**7. ¿Cómo garantizaste que ninguna API key quede expuesta? ¿Cómo lo verificaste?**
Las APIs que usamos (NASA POWER, Open-Meteo, SoilGrids, GBIF y Nominatim) **no requieren API key**, así que no hay ninguna en el código. Además, todas las llamadas a ellas las hace el backend, no el navegador, de modo que si en el futuro alguna exigiera clave, viviría solo en el servidor. El frontend solo conoce la URL pública del backend (`VITE_API_URL`). Verificación: `grep -rEi "api[_-]?key|secret|password|token" dist/` sin resultados. [COMPLETAR: pegar el resultado real del comando y la revisión de la Parte A sobre los archivos del servidor (`config/db.php` no debe publicarse).]

**8. ¿Qué decisiones tomaste en la página del proyecto?**
El título dice qué es ("Observatorio Global de Cultivos"), el subtítulo lo explica en una frase ("explora un globo 3D con datos reales y descubre dónde cultivar azucenas"), la portada es una captura del globo con marcadores y el panel visibles, la descripción empieza con una pregunta que entiende un agrónomo ("¿dónde crecería mejor una planta?") y explica el uso en 5 pasos. Las etiquetas (agriculture, science, educational, data-visualization…) ayudan a encontrarlo, y se incluyen créditos y licencias de los datos. [COMPLETAR: ajustes que hagas al armar la página.]

**9. ¿Cómo se comporta en pantallas pequeñas y en pantalla completa? ¿Qué ajustaste?**
En pantallas de hasta 760 px el diseño se apila: el globo arriba (52 % de la altura) y el panel abajo con desplazamiento. El globo se ajusta al tamaño de su contenedor con `ResizeObserver`, por lo que se redimensiona al entrar o salir de pantalla completa dentro del iframe. Se usan `100dvh` para móviles, botones grandes y foco visible; hay un botón propio de pantalla completa además del de itch.io. [COMPLETAR: lo que observes al probar en tu celular.]

**10. Pruebas con 2 personas externas.**
[COMPLETAR: qué observaste con cada persona y qué cambiarías.]

**11. ¿Cómo automatizarías la publicación de nuevas versiones?**
Con **GitHub Actions + butler** (la CLI de itch.io): un flujo que se dispara con cada tag `v*`, ejecuta `npm ci` y `npm run build`, y sube `dist/` con `butler push dist usuario/proyecto:html5`. La clave de butler se guarda como *secret* del repositorio (`BUTLER_API_KEY`), nunca en el código. Además adjuntaría el ZIP al *Release* de GitHub.

**12. Ventajas y desventajas de itch.io frente a GitHub Pages, Netlify o un hosting propio.**
- *Ventajas de itch.io:* página de producto con portada, capturas, GIF, etiquetas y devlog; comunidad y descubrimiento; botón de pantalla completa; es gratis y sirve el HTML directamente; permite visibilidad Borrador/Restringida/Pública.
- *Desventajas:* corre dentro de un iframe (origen distinto, CORS obligatorio), solo hospeda estáticos, límites de archivos, no hay dominio propio ni despliegue continuo sin butler, y para una herramienta científica la orientación es más de "juego".
- *GitHub Pages / Netlify:* dominio y despliegue automático desde el repositorio, sin iframe, pero sin página de producto ni audiencia propia. *Hosting propio:* control total (PHP, MySQL, HTTPS, CORS) pero hay que administrarlo.

---

## Fuentes de datos y licencias
NASA POWER · Open-Meteo (CC BY 4.0) · SoilGrids/ISRIC (CC BY 4.0) · GBIF (CC0/CC BY por registro) · OpenStreetMap/Nominatim (ODbL).

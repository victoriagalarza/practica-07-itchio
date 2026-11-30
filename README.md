# Observatorio Global de Cultivos — Proyecto final (itch.io)

Proyecto de clase de *Bioinformática y Biología Computacional Avanzados* (CUCEI, Universidad de Guadalajara). Profesor: **José Luis David Bonilla Carranza**. Desarrollo: Victoria Angélica Galarza Pérez y Fernando José Alexander Cruz Castro.

- **Proyecto en itch.io:** https://vicgalper.itch.io/observatorio-global-de-cultivos
- **Backend desplegado:** alwaysdata — `https://observatorio-cultivos.alwaysdata.net/health`
- **Código del backend:** carpeta `backend/` de este mismo repositorio (https://github.com/victoriagalarza/practica-07-itchio).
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
Configuración final en producción (`backend/index.php`): la API responde con `Access-Control-Allow-Origin` igual al origen de la petición, solo si ese origen es `*.itch.zone`, `*.hwcdn.net`, `itch.io` o `localhost`; además `Vary: Origin`, `Access-Control-Allow-Methods: GET, POST, OPTIONS`, `Access-Control-Allow-Headers: Content-Type` y `Access-Control-Max-Age: 86400`. Las solicitudes `OPTIONS` (preflight) responden `204`.

---

## 2. Respuestas a las preguntas

**1. ¿Qué partes subiste a itch.io y cuáles no? ¿Por qué?**
Subimos el frontend estático: el globo (globe.gl/Three.js), el panel, el comparador A/B, el laboratorio de simulación, los créditos y el `demo.json`. No se puede subir el backend (FlightPHP, MySQL y el proxy cURL a las APIs) porque itch.io solo hospeda archivos estáticos dentro de un iframe y no ejecuta PHP ni bases de datos. Tampoco subimos claves ni secretos: el frontend no contiene ninguno.

**2. ¿Qué hosting gratuito elegiste y por qué? ¿Qué limitaciones?**
Elegimos **alwaysdata** (`https://observatorio-cultivos.alwaysdata.net`), que ofrece PHP, MySQL, HTTPS y permite configurar encabezados CORS. Antes probamos otros dos hostings gratuitos y los descartamos por su **sistema anti-bots**: exige una cookie generada con JavaScript, lo que bloquea las llamadas `fetch` desde el iframe de itch.io aunque el sitio se vea bien al abrirlo directo. Por eso la prueba de `/health` fue obligatoria, y fue la que confirmó que alwaysdata sí responde desde itch.io.
Limitaciones encontradas: (1) el anti-bots de los hostings anteriores; (2) **SoilGrids es inestable**: a veces no devuelve datos de suelo, así que el backend lo trata como `null` y la app muestra «sin datos de suelo» (en una consulta puede aparecer y en la siguiente no); (3) las primeras consultas de un lugar son lentas porque el backend llama a varias APIs externas, y después responden rápido por la caché MySQL. En el plan gratuito de alwaysdata el uso fue muy bajo: disco de 1 GB (usamos 3.89 MB), RAM de unos 256 MB (pico de 21 MB) y CPU de ~0.25 (pico de 0.03). No observamos suspensión por inactividad, aunque no revisamos la política oficial del proveedor.

**3. Flujo completo.**
Navegador → iframe de itch.io (carga el HTML/JS estático) → `fetch` a `https://backend/health` (4 s de tiempo máximo) → si responde: `fetch` a `/api/geo/analisis` por HTTPS → el backend PHP revisa primero la **caché MySQL** → si no hay copia vigente (7 días), el proxy **cURL** consulta las APIs externas (NASA POWER, SoilGrids, GBIF, Nominatim) → guarda la respuesta en MySQL → devuelve **JSON** → el frontend calcula/muestra el panel. Si `/health` falla, o cualquier consulta falla, el frontend carga `data/demo.json` y muestra el banner "Modo demo".

**4. Errores de CORS o mixed content y cómo los resolviste.**
- *Mixed content:* itch.io se sirve por HTTPS y el navegador bloquea las llamadas a `http://`; por eso el backend debe tener HTTPS (alwaysdata lo da) y la URL de `.env.production` empieza con `https://`.
- *CORS:* el frontend corre en un origen de itch.io (`*.itch.zone` / `*.hwcdn.net`), distinto del backend, así que el servidor debe responder con `Access-Control-Allow-Origin` para esos dominios y contestar a las solicitudes `OPTIONS` (preflight) del `POST /api/geo/guardar`. Los primeros hostings que probamos no lo permitieron por su anti-bots, y se cambió de hosting.
- *Resultado:* desde la consola de la página en itch.io, `fetch('https://observatorio-cultivos.alwaysdata.net/health')` devolvió `{ok: true, servicio: 'observatorio-cultivos', ...}` sin errores de CORS (captura incluida).
- *Un error de configuración nuestro:* el primer build publicado mostraba «Modo demo activado: URL del backend sin configurar», porque `.env.production` aún tenía la URL de relleno; se corrigió y se volvió a compilar.
- *Encabezados configurados:* `Access-Control-Allow-Origin` (igual al origen de itch.io, solo si está permitido), `Vary: Origin`, `Access-Control-Allow-Methods: GET, POST, OPTIONS`, `Access-Control-Allow-Headers: Content-Type`, `Access-Control-Max-Age: 86400`; el preflight `OPTIONS` devuelve `204`. Orígenes permitidos: `*.itch.zone`, `*.hwcdn.net`, `itch.io` y `localhost`. Código en `backend/index.php`.
- *Anti-bots de los hostings gratuitos:* InfinityFree y TinkerHost usan un sistema anti-bots (`aes.js` + cookie `__test`) que devolvía **HTML en lugar de JSON** y bloqueaba el `fetch` desde itch.io; se resolvió migrando a alwaysdata, donde `/health` devuelve JSON con CORS.

**5. ¿Cómo funciona el modo demo? ¿Qué ubicaciones y datos incluiste?**
Al cargar, la app hace `fetch` a `/health` con un tope de 4 s. Si falla, tarda más, o el hosting devuelve HTML en lugar de JSON (típico del anti-bots de los hostings gratuitos), carga `./data/demo.json` y muestra un banner naranja. También se activa a mitad de uso si una consulta falla. En demo, al hacer clic se usa el **lugar precargado más cercano** (se indica la distancia), la idoneidad y las decisiones se calculan en el navegador con las mismas reglas del backend (`src/reglas.js`) y los análisis guardados van a `localStorage`.
El `demo.json` se generó con datos reales consultados al backend el 29 de noviembre de 2026 e incluye 8 ubicaciones elegidas para que cada regla de decisión tenga un ejemplo: **Porto-Vecchio (Córcega), Atenas y Roma** (Mediterráneo, donde se registra la especie), **Córdoba** (ejemplo del enunciado para A/B), **Jutiapa** (clima tropical sin registros: activa la alerta de especie no reportada), **Guadalajara** (donde se desarrolló el proyecto), **El Cairo** (clima árido: activa el riego obligatorio) y **Reikiavik** (clima frío, contraste). Cada lugar guarda clima, número de registros GBIF, idoneidad y decisiones, y el archivo incluye los puntos de ocurrencia GBIF (más de 200) para el globo. Como SoilGrids falló al generarlo, los lugares demo no traen datos de suelo y la app lo muestra como «sin datos de suelo».

**6. ¿Qué optimizaciones aplicaste al build? Comparación.**
- *Antes:* 4 archivos propios (≈ 90 KB: `index.html`, `observatorio.html`, `main.js`, `style.css`) sin empaquetar; Three.js, globe.gl, Chart.js y la textura se descargaban en cada visita desde CDNs externos (unpkg, jsDelivr).
- *Después:* **9 archivos, 3.55 MB** en total (el mayor, 1.39 MB), con todas las librerías incluidas dentro del propio ZIP y sin dependencia de CDNs externos. Vite aplicó minificación, división de código en 3 archivos JS (≈ 650 KB de JS comprimido con gzip entre los tres) y rutas relativas (`base: './'`).
- El tamaño total creció porque ahora incluimos las librerías y la textura, pero el proyecto ya no depende de terceros para cargar y cumple con los límites de itch.io (1,000 archivos / 500 MB / 200 MB por archivo).
- *No aplicamos* compresión de texturas ni modelos (WebP/KTX2/Draco): no usamos modelos glTF y la textura del globo se dejó en JPG. Sería la siguiente mejora.
El tamaño total del build (`dist/`) es de 3.55 MB en 9 archivos, y `itch-build.zip` queda aún más pequeño por la compresión.

**7. ¿Cómo garantizaste que ninguna API key quede expuesta? ¿Cómo lo verificaste?**
Las APIs que usamos (NASA POWER, Open-Meteo, SoilGrids, GBIF y Nominatim) **no requieren API key**, así que no hay ninguna en el código. Además, todas las llamadas a ellas las hace el backend, no el navegador, de modo que si en el futuro alguna exigiera clave, viviría solo en el servidor. El frontend solo conoce la URL pública del backend (`VITE_API_URL`). Verificación: `grep -rEi "api[_-]?key|secret|password|token" dist/` sin resultados. En el servidor, la contraseña de MySQL **no está en GitHub**: vive en `config/db.local.php`, que está ignorado por Git (`.gitignore`). En el repositorio solo hay `db.php` (valores por defecto) y `db.local.example.php` (plantilla sin datos reales).
Verificación: se busca en el build publicado (`dist/`) cualquier cadena típica de credenciales con `findstr /s /i /r "api_key apikey secret password token" dist\*`; el resultado esperado es **sin coincidencias**, porque el frontend solo contiene la URL pública del backend.

**8. ¿Qué decisiones tomaste en la página del proyecto?**
El título dice qué es ("Observatorio Global de Cultivos"), el subtítulo lo explica en una frase ("explora un globo 3D con datos reales y descubre dónde cultivar azucenas"), la portada es una captura del globo con marcadores y el panel visibles, la descripción empieza con una pregunta que entiende un agrónomo ("¿dónde crecería mejor una planta?") y explica el uso en 5 pasos. Las etiquetas (agriculture, science, educational, data-visualization…) ayudan a encontrarlo, y se incluyen créditos y licencias de los datos.

**9. ¿Cómo se comporta en pantallas pequeñas y en pantalla completa? ¿Qué ajustaste?**
En pantallas de hasta 760 px el diseño se apila: el globo arriba (52 % de la altura) y el panel abajo con desplazamiento. El globo se ajusta al tamaño de su contenedor con `ResizeObserver`, por lo que se redimensiona al entrar o salir de pantalla completa dentro del iframe. Se usan `100dvh` para móviles, botones grandes y foco visible; hay un botón propio de pantalla completa además del de itch.io. En pantallas pequeñas (hasta 760 px) el observatorio apila el globo arriba y el panel abajo; probado en un celular, el globo, el panel, los créditos y el clic funcionan bien. La excepción es el **laboratorio de simulación**, que se empalma en pantallas pequeñas: sus paneles son los de la práctica 5, pensados para escritorio, y es una limitación que quedó pendiente (una segunda persona lo reportó también, ver pregunta 10).

**10. Pide a 2 personas externas que usen tu proyecto en itch.io. ¿Qué observaste? ¿Qué cambiarías?**
Le pedimos a dos personas que abrieran el proyecto en itch.io sin darles ninguna explicación y respondieran cuatro preguntas.

| | Persona 1 (en su celular) | Persona 2 |
|---|---|---|
| ¿Qué cree que hace? | «Dar información de plantitas» | «Da información de azucenas en el mundo» |
| ¿Qué hizo primero? | Girar el globo | Hacer clic en el globo |
| ¿Algo la confundió o falló? | En la pantalla de su celular, el **laboratorio se empalmaba** (los paneles se encimaban) | No, todo funcionó bien |
| ¿Qué cambiaría? | Hacerlo **más visual** | Nada: «está bastante bien» |

**Qué observamos:** ambas personas entendieron la idea general (información de plantas, en particular de azucenas, en el mundo) y empezaron interactuando directamente con el globo, sin instrucciones. Eso indica que el globo invita a explorar y que el texto de la barra lateral cumple su objetivo básico. El problema real fue el de la persona 1: el **laboratorio de simulación** (heredado de la práctica 5) está diseñado para pantallas de escritorio y en un celular sus paneles se empalman. El observatorio sí se adapta a pantallas pequeñas, pero el laboratorio no. Ninguna de las dos personas mencionó el modo demo ni problemas de carga.
**Qué cambiaríamos:** (1) adaptar el laboratorio a pantallas pequeñas (apilar los paneles o hacerlos plegables); (2) hacer la herramienta más visual, por ejemplo coloreando los marcadores según la idoneidad del lugar (verde, amarillo, rojo) para que se entienda de un vistazo; (3) reforzar en la pantalla inicial que hay que hacer clic en el globo y que la planta es la azucena.

**11. ¿Cómo automatizarías la publicación de nuevas versiones?**
Con **GitHub Actions + butler** (la CLI de itch.io): un flujo que se dispara con cada tag `v*`, ejecuta `npm ci` y `npm run build`, y sube `dist/` con `butler push dist usuario/proyecto:html5`. La clave de butler se guarda como *secret* del repositorio (`BUTLER_API_KEY`), nunca en el código. Además adjuntaría el ZIP al *Release* de GitHub.

**12. Ventajas y desventajas de itch.io frente a GitHub Pages, Netlify o un hosting propio.**
- *Ventajas de itch.io:* página de producto con portada, capturas, GIF, etiquetas y devlog; comunidad y descubrimiento; botón de pantalla completa; es gratis y sirve el HTML directamente; permite visibilidad Borrador/Restringida/Pública.
- *Desventajas:* corre dentro de un iframe (origen distinto, CORS obligatorio), solo hospeda estáticos, límites de archivos, no hay dominio propio ni despliegue continuo sin butler, y para una herramienta científica la orientación es más de "juego".
- *GitHub Pages / Netlify:* dominio y despliegue automático desde el repositorio, sin iframe, pero sin página de producto ni audiencia propia. *Hosting propio:* control total (PHP, MySQL, HTTPS, CORS) pero hay que administrarlo.

---

## Fuentes de datos y licencias
NASA POWER · Open-Meteo (CC BY 4.0) · SoilGrids/ISRIC (CC BY 4.0) · GBIF (CC0/CC BY por registro) · OpenStreetMap/Nominatim (ODbL).

# MEMORY — Character Codex

Registro de lo que se ha construido, las decisiones tomadas y por qué. Sirve para retomar el proyecto (tú o una sesión nueva de Claude) sin tener que reconstruir el contexto. Las instrucciones de uso están en el [README](README.md); aquí está la historia y el razonamiento.

> Este archivo está en un repositorio **público**: no escribas aquí claves, contraseñas ni datos privados.

## Qué es

Un visor de fichas de personaje de **Foundry VTT dnd5e** (reglas 2024, Foundry v14, sistema 5.3.x), de solo lectura, para el grupo de juego. Cada jugador sube el JSON que exporta Foundry y la web calcula y muestra la ficha completa. Además puede tirar dados en 3D desde la ficha y pegar notas adhesivas para la próxima sesión.

- Repositorio: https://github.com/acruzlarrar/webficha-foundry (rama `main`)
- Web: https://webficha-foundry.vercel.app (Vercel publica solo con cada push a `main`)
- Especificación original: [PROMPT-fichas-foundry.md](PROMPT-fichas-foundry.md)
- Lista de arreglos posterior: [PROMPT-fixes-character-codex.md](PROMPT-fixes-character-codex.md)

## Stack

- React 18 + Vite 6 (JSX), CSS propio sin framework (ni Tailwind ni Motion: los efectos están hechos a mano).
- Vitest + jsdom para tests. DOMPurify para el HTML de las descripciones.
- `@3d-dice/dice-box` para los dados 3D. `@supabase/supabase-js` para la base de datos (opcional).
- `@resvg/resvg-js` (solo desarrollo) para generar la imagen de vista previa.
- Web estática; no hay servidor propio.

## Cronología

Todo se hizo el 2026-12-12, en commits pequeños por fase:

| Commit | Qué |
|---|---|
| `920da5e` | Fase 1: lógica de cálculo dnd5e con tests sobre la ficha de Braum |
| `be1ff8f` | Fases 2-4: interfaz, carga de archivos, varios personajes, toggles, README |
| `75d4535` | Interfaz en inglés y tipografías de D&D de Solbera |
| `75da150` | Dados 3D: tiradas desde la ficha, bandeja de dados e historial |
| `83ae89f` | Pestaña de notas (luego sustituida por las sticky notes) |
| `3e35232` → `91ee4e7` | Cuentas con Supabase: enlace por email → código del email → email y contraseña (todo descartado después) |
| `a80a235`, `a86a36c` | Pantalla de inicio; sticky notes que se pegan en cualquier parte de la ficha |
| `ea370ce` | Perfiles por nombre de personaje, sin cuentas |
| `b7e23ac` | Vista previa para Discord (imagen y etiquetas Open Graph) |
| `feb025c` | Sticky notes redimensionables desde la esquina |
| `7e05520` | Varias fichas del mismo personaje, con nombre propio al cargar y renombrables |
| `2504e5f` | Botón de borrar ficha junto al selector |
| `d165966` (rama `estilo-high-fantasy`) | Estilo High Fantasy probado y aparcado |
| `7d0aec3` | Arreglo 1: acceso a Supabase solo con el código del grupo (tablas cerradas, RPC, esquema privado) |
| `acf38aa` | Arreglo 2: el diálogo de carga no pierde el archivo si falla el guardado |
| `d5144f5` | Arreglo 3: imágenes externas rotas → icono del objeto o inicial del retrato |
| `70ce343` | Arreglo 4: "Constitution" ya no se corta en las salvaciones |
| `b90400b` | Arreglo 5: barra superior en móvil estrecho (selector en segunda fila) |
| `0f8259b` | Arreglo 6: el aviso en móvil no tapa los botones flotantes |
| `b68ae11` | Fondo de biblioteca en modo oscuro, desactivable en ajustes |
| `d9f9ad9` | Vista previa de Discord con la biblioteca de fondo |
| `023e606` | Baraja 1: cartas, tiradas, robo, prompt del oráculo y nota de Obsidian |
| `601b589` | Baraja 2: permiso por perfil e historial cerrado en Supabase (migración 003) |
| `e3fb37d` | Baraja 3: panel The Deck con cartas CSS, modo manual e historial |
| `32362e1` | Baraja 4: cartas en 3D con Three.js y reserva CSS |
| `4200703` | Baraja 5: Copy prompt e interpretación en streaming (función de Vercel) |
| `4d60116` | Taller 1: reglas de encantamiento, coste, progreso, saltos de tiempo y maga de prueba |
| `938f9db` | Taller 2: proyectos y libro de fórmulas cerrados en Supabase (migración 004) |
| `35df6e4` | Taller 3: pestaña Workshop (proyectos, nuevo proyecto, time skip, fórmulas, celebración) |
| `d7cd007` | Taller 4: Export to Foundry |
| `62c8679` | Grimorio: pestaña Spellbook y mesa de copista |
| `ca76443` | Taller: propiedades menores oficiales de la DMG (tabla d20) |
| `90d0c6d` | Temas 1: registro, tema guardado con la ficha (migración 005), selector y capas de efectos |
| `b1b476f` | Temas 2: adornos y fondos animados de cada tema, y Regal portado como tema |
| `c9654ab` | Temas 3: dados con el color del tema o uno propio |
| `365e5a3` | Taller 3D, fase 0: mesa, velas, ventana y soporte; panel a pantalla completa; modelos CC0 comprimidos |
| `7a15d9f` | Taller 3D: máquina de estados del ritual (`ritual.js`) con tests |
| `063a20b` | Tema Grave: polilla de la muerte en vez de la calavera |
| `4af4204` | Taller 3D: ritual de inicio con gestos |
| `010fc3d` | Taller 3D: ritual de cierre, reloj de arena y móvil |
| (siguiente) | Taller 3D: sonidos, Quick enchant, ajustes y créditos |

## Decisiones y por qué

### Cálculo de la ficha (`src/lib/foundry/`)
- Funciones puras que reproducen el `prepareData` de dnd5e: nivel y competencia; ScaleValues; Active Effects (con supresión si el objeto no está equipado); características, salvaciones y habilidades; PV a partir del avance HitPoints; CA; iniciativa; ataques; conjuros y espacios; usos; carga (FUE × 15).
- **Los tests de [derive.test.js](src/__tests__/derive.test.js) comprueban todos los valores esperados de Braum.** Regla del prompt: si un valor no cuadra se corrige la lógica, no el test, y si hubiera que cambiar un test se avisa antes.
- Las fórmulas se evalúan con un parser propio ([formula.js](src/lib/foundry/formula.js)), nunca con `eval`.
- Detalles que costaron:
  - si la fórmula ya incluye `@mod`, no se suma dos veces;
  - el dado versátil sube un paso si `versatile.denomination` es null;
  - los sentidos de v14 viven en `senses.ranges.*`;
  - el movimiento y los sentidos se toman de la especie si el actor no los tiene.
- Crítico de la casa (dados + la mitad del máximo de los dados + modificadores), activable en ajustes. También se calcula el crítico estándar.
- Las sintaxis de Foundry y de 5etools se convierten en texto legible ([enrichers.js](src/lib/foundry/enrichers.js)). Los enlaces externos se quedan como texto y las imágenes relativas se quitan.

### Idioma y estética
- **Interfaz en inglés** porque el grupo juega Foundry en inglés. **El contenido de cada ficha se deja tal cual** (muchas veces en español).
- Paleta pastel del usuario: Bubblegum `#EF798A`, Powder Blush `#F7A9A8`, Glaucous `#7D82B8`, Velvet Purple `#613F75`, Pastel Petal `#E5C3D1`. El ambiente buscado es ternura, serenidad, nostalgia y elegancia, con temática D&D. Tiene modo oscuro.
- Fuentes libres de Solbera (CC BY-SA 4.0), alojadas en `public/fonts`, con la atribución en el pie de página y en el README:
  - Nodesto Caps Condensed;
  - Mr Eaves Small Caps;
  - Scaly Sans;
  - Bookinsanity;
  - Solbera Imitation;
  - Zatanna Misdirection.
- Toques interactivos al estilo de reactbits o magicui (números animados, spotlight, inclinación, indicador deslizante), siempre respetando `prefers-reduced-motion`. Lo primero es que funcione; después, que no canse la vista.
- **Estilo "High Fantasy" probado y descartado (por ahora).** Se hizo una versión con estandartes de terciopelo, ribetes y filigranas doradas y tipografía Cinzel. El usuario prefirió la actual por ser más limpia y legible, pero pidió **no borrarla**. Está en la rama `estilo-high-fantasy` (commit `d165966`, subida a GitHub; worktree local en `../webficha-foundry-regal`); todo el estilo vive en `src/regal.css`, importado después de `styles.css`, más las dependencias `@fontsource/cinzel` y `@fontsource/cinzel-decorative`. Para retomarla: `git worktree list` o `git checkout estilo-high-fantasy`.

### Dados 3D (`src/lib/dice/`, `src/components/dice/`)
- Se tira haciendo clic en características, salvaciones, habilidades, iniciativa, dados de golpe, salvaciones contra muerte, ataques, daño y conjuros, como en Foundry.
- dice-box se carga solo cuando hace falta (import dinámico). Sus recursos están en `public/dice-box/`.
- Las cuentas (ventaja y desventaja, 20 y 1 naturales) son nuestras. Si el 3D falla o está desactivado, se usan números aleatorios.

### Sticky notes ([StickyLayer.jsx](src/components/StickyLayer.jsx), [stickies.js](src/lib/app/stickies.js))
- Primero fueron una pestaña de notas y luego un tablero. **El usuario las quería pegables en CUALQUIER parte de la ficha**, así que ahora son una capa encima de la página.
- Cada nota se ancla a la sección donde se suelta (`data-note-anchor`). Guarda su posición relativa a esa sección y se recoloca si cambia el tamaño.
- Desplegadas se pueden redimensionar tirando de la esquina inferior derecha (o con las flechas). El tamaño se guarda en `w`/`h` y un doble clic en la esquina lo quita.
- Se arrastran, se despegan, se doblan y cambian de color. Hay notas de texto y listas de tareas ("For next session"), y una papelera para tirarlas.

### Base de datos y acceso (Supabase)
- El objetivo es que los amigos carguen sus fichas desde casa y que cada uno tenga sus cosas.
- Por el camino se probaron tres sistemas de acceso:
  1. **Enlace mágico por email con código de invitación.** Se descartó porque el SMTP gratuito de Supabase solo envía unos 2 correos por hora, los enlaces fallaban y las plantillas no se pueden editar sin SMTP propio.
  2. **Email y contraseña.** Se descartó por demasiada fricción para un grupo de amigos.
  3. **Nombre del personaje sin más** (`ea370ce`). Se descartó porque no protegía nada: la clave publishable va en la web y las políticas `using (true)` dejaban leer o borrar todas las tablas llamando a la API directamente. Además la lista de nombres estaba en el `schema.sql` público.
  4. **Lo actual** (`7d0aec3`): sin cuentas, pero se entra con **nombre del personaje + código del grupo**. Hay 7 perfiles: los 6 personajes y el DM.
- **Cómo está cerrado:**
  - `public.characters` y `public.notes` tienen RLS sin políticas y ningún permiso para `anon`/`authenticated`.
  - Todo pasa por funciones `security definer` con `search_path = ''`: `enter`, `list_characters`, `save_character`, `replace_character`, `update_character`, `delete_character`, `load_notes` y `save_notes`. Cada una llama primero a `private.check_access(perfil, código)`, y las que reciben `p_id` comprueban que la fila es de ese perfil (`private.check_owner`).
  - El código se guarda con bcrypt (`extensions.crypt`) en `private.settings`, y los perfiles en `private.profiles`. El esquema `private` no lo expone la API.
  - **Ni el código ni los perfiles están en el repo**: se meten a mano con `supabase/setup-secrets.sql`, que está en `.gitignore` (plantilla en `setup-secrets.example.sql`). Los nombres sí siguen en el historial de git antiguo, pero sin el código no sirven.
  - `characters.profile` es una clave foránea a `private.profiles(id)` con `on update cascade`: renombrar un perfil mueve sus fichas.
  - `schema.sql` y `migrations/002_private_access.sql` comparten el bloque de funciones, y un test ([supabase-sql.test.js](src/__tests__/supabase-sql.test.js)) comprueba que es idéntico y que no queda nada abierto.
- **En el cliente:**
  - [cloud.js](src/lib/app/cloud.js) solo usa `supabase.rpc`.
  - El dispositivo guarda `{ id, code }`; los perfiles guardados con el formato antiguo, solo el nombre, se conservan y se pide el código.
  - Si una llamada devuelve `invalid_access` (`AccessError`), se borra el código del dispositivo y se vuelve al inicio con "The party code changed. Ask your DM for the new one."
- El nombre no distingue mayúsculas ni tildes (`profileId` en [profiles.js](src/lib/app/profiles.js)).
- No hay límite de intentos, así que el código debe ser de tres o cuatro palabras.
- Sin las variables `VITE_SUPABASE_*` la web funciona entera guardando en el navegador; es el modo solo navegador.
- En modo perfiles no se muestran las fichas precargadas de `public/characters`; solo aparecen en el modo solo navegador.

### Varias fichas por personaje
- Como cada perfil es un personaje, cargar un JSON nuevo ya **no sustituye** al anterior por defecto. Un diálogo ([LoadDialog.jsx](src/components/LoadDialog.jsx)) pide el nombre con el que aparece en la lista (propone "Nombre · fecha" si ya existe) y deja elegir entre quedarse las dos o sustituir una concreta.
- Una ficha nueva hereda el retrato y los estados de la versión más reciente del mismo personaje; sus notas empiezan vacías. Sustituir conserva retrato, estados y notas.
- El lápiz junto al selector renombra la ficha actual y la papelera la borra (con confirmación; se lleva su retrato y sus notas). Antes el borrado estaba escondido en el menú del engranaje.
- Cada ficha se identifica por su propio id (fila de Supabase o uuid en el navegador), no por el id de Foundry. La migración 002 quita `unique (profile, foundry_id)`.
- El diálogo se queda abierto ("Saving…", con Save y Cancel deshabilitados) hasta que la ficha se guarda bien. Si falla, muestra el error dentro y deja reintentar. Si la base de datos aún no tiene la migración (error `23505`), el mensaje lo explica en lugar de enseñar el texto de Postgres.

### Fondo de biblioteca (modo oscuro)
- **Qué es:** una ilustración de una biblioteca con velas y una ventana estrellada, detrás de la ficha, **solo en modo oscuro**. Va en `body::before` (fijo, `z-index: -1`, sin `background-attachment: fixed`, que falla en iOS).
- **Capas, de arriba abajo:** un degradado radial en el centro que oscurece hacia `--bg` (la ventana no brilla detrás de las tarjetas), un degradado vertical más oscuro abajo y la imagen en `cover`. Un filtro lleva el cian hacia el violeta de la paleta.
- **Valores** (variables al principio de [styles.css](src/styles.css)): `--bg-art-opacity: 0.35`, `--bg-art-hue: 25deg`, `--bg-art-saturate: 0.65`, `--bg-art-blur: 1.5px`, `--bg-art-center: 85%`, `--bg-art-bottom: 70%`. Revisados con capturas a 2560, 1440 y 390 px, se han quedado los de partida.
- **Imágenes:** `public/bg/library-2560.webp` (unos 120 KB) y `library-1280.webp` (unos 46 KB), calidad 70. Por debajo de 768 px se usa la de 1280 con `background-position: 22% center`, para que en vertical se vean las estanterías con velas.
- **De dónde sale:** el original está en `assets-src/bg-library.png` (6720×2880, 17 MB). Esa carpeta está en `.gitignore`: no se sube al repo ni acaba en `public/` ni en el build. Se regenera con `npm run bg-image` ([scripts/bg-image.mjs](scripts/bg-image.mjs), con sharp), que baja la calidad si se pasa de 300 KB o 120 KB.
- **Firma del artista:** está en la esquina inferior derecha y **no se ha recortado**. Quitar la firma de una obra ajena solo procede si la imagen es del usuario o tiene permiso del autor; pendiente de confirmar, y de dar crédito al artista.
- **Ajustes → "Background art"** (clave `bgArt`, activado por defecto). Desactivado pone la clase `bg-art-off` en `:root` y el `::before` desaparece ([appearance.js](src/lib/app/appearance.js)).
- Las tarjetas son opacas en modo oscuro, así que no hizo falta tocarlas. Dados 3D (z 90), modal y avisos (z 70), dropzone (z 60) y sticky notes (z 20) quedan por encima.

### Detalles de interfaz corregidos
- Las imágenes externas (cdn.5e.tools, retratos de Foundry) recuerdan si fallan: se cambian por el icono del tipo de objeto o por la inicial del retrato.
- En las salvaciones, la lista de dos columnas usa flex. La rejilla de cuatro columnas reservaba hueco para la insignia de ventaja aunque no la hubiera, y "Constitution" se cortaba por 2 px. Comprobado sin cortes entre 960 y 1600 px.
- Por debajo de 480 px, el selector de ficha pasa a una segunda fila a todo el ancho, con el lápiz y la papelera al lado. No hay scroll horizontal ni a 320 px.
- Por debajo de 640 px, el aviso (toast) va a la izquierda y deja libre la columna de los botones de notas y dados.

### La Baraja de Muchas Cosas (2026-12-23)
- **Qué es:** un lector de tiradas de la *Deck of Many Things* para el personaje vidente del grupo, y también para el DM. El usuario lo pidió así; los perfiles exactos se dan por SQL. Antes vivía en una página aparte (`reference/DeckOfManyThingsReader.jsx`, que está en `.gitignore`); las 66 cartas y su prompt se copiaron tal cual a [src/lib/tarot/](src/lib/tarot/).
- **Textos de las cartas:** parecen la traducción del librito oficial de Wizards of the Coast. Se avisó de que el repo y la web son públicos; **el usuario eligió meterlas en el código** (opción C), porque la web es solo para su grupo. Las alternativas eran guardarlas en Supabase (A) o hacer el repo privado (B).
- **Permisos (por qué así):** igual que la 002, nada se decide en el cliente.
  - `private.profile_features` guarda qué perfiles tienen `tarot`; `my_features` lo devuelve al entrar.
  - `tarot_readings` está cerrada (RLS sin políticas ni permisos) y sus RPC comprueban código, permiso y dueño de la fila.
  - `feature_denied` oculta la baraja sin echar al usuario.
  - **No hay ningún nombre de perfil en el repo.** El propio prompt de esta tarea se llamaba con el nombre del personaje, así que `PROMPT-baraja-*.md` está en `.gitignore`.
- **Sin Supabase:** se activa en Settings → *Deck of Many Things* y el historial va a `localStorage` ([history.js](src/lib/tarot/history.js)).
- **Carga perezosa:** el panel y las cartas (unos 70 KB) solo se descargan al abrirlo; Three.js (unos 136 KB comprimido) solo si se usa la mesa 3D. `history.js` está separado de `reading.js` para que las cartas no entren en el bundle principal.
- **3D:**
  - **Three.js directo, no `@react-three/fiber`:** con React 18 obligaba a versiones antiguas, y así se controla mejor el render a demanda y la liberación de memoria.
  - **Render a demanda:** el bucle solo corre mientras hay animación o el puntero mueve la luz o inclina una carta.
  - **Tope y limpieza:** `devicePixelRatio` máximo 2, y `dispose()` al cerrar.
  - **Un `<canvas>` nuevo en cada montaje.** El modo estricto de React monta dos veces y el primer `dispose()` pierde el contexto WebGL del lienzo.
  - **Reserva CSS** sin WebGL, con "reducir movimiento" o con el ajuste *3D cards* apagado.
- **Interpretación:**
  - **A — Copy prompt:** siempre disponible y gratis.
  - **B — [api/interpret.js](api/interpret.js), una función de Vercel:**
    - el servidor llama a `begin_interpretation`, que comprueba código, permiso `tarot` y límite por hora, y apunta la llamada en `private.tarot_interpretations`;
    - el límite se cuenta ahí, y no en las lecturas guardadas, para que no se pueda esquivar llamando a la función sin guardar;
    - el prompt lo construye el servidor con sus propios datos, para que nadie use la clave como chat libre;
    - `ANTHROPIC_API_KEY` es Secret en Vercel y nunca está en el cliente;
    - modelo `claude-sonnet-5-5` por defecto (cambiable con `ANTHROPIC_MODEL`), esfuerzo `low`, 1500 tokens, `fallbacks: "default"` si el modelo rechaza la petición (`TAROT_FALLBACKS=off` lo quita), y streaming en NDJSON;
    - al terminar se guarda la lectura.
- **Capturas:** con el Edge 159 de este equipo puppeteer no conecta; con Chrome funciona usando `pipe: true` (y fuera del sandbox).

### Taller de encantamiento (2026-12-23)
- **Para qué:** el mago del grupo encanta objetos durante los saltos de tiempo con una herramienta homebrew, *Enchanter's Supplies*, que ya está en su ficha. Es una pestaña **Workshop** que solo aparece con el permiso `enchanting`, que se da por SQL. Sin Supabase, se activa con el interruptor *Enchanting workshop* de ajustes.
- **Reglas, todas en [rules.js](src/lib/enchant/rules.js)**, porque son de la mesa y pueden cambiar:
  - **DMG 2024:** 5/10/50/125/250 días y 50/200/2.000/20.000/100.000 GP por rareza, a 8 h por día.
  - **Consumibles y ayudantes:** un consumible cuesta la mitad. Con ayudantes se reparte el tiempo, no el oro, y los días se redondean hacia arriba. Por defecto se permite un ayudante (`MAX_HELPERS`).
  - **De la casa:** solo objetos que ya existen, Inteligencia, sin pociones ni pergaminos (ni se ofrecen), el ayudante no necesita Arcana, tatuajes como categoría propia y la propiedad menor a 1 día y 25 GP.
  - **Conjuro que lanza el objeto:** si no está en la ficha, solo se avisa.
- **Sin textos con copyright:** solo hay números; efectos y peculiaridades los escribe el usuario en su libro de fórmulas.
- **Propiedades menores oficiales:**
  - el usuario señaló que son una tabla de la DMG, no algo que se aprende, así que la web las trae ([minor-properties.js](src/lib/enchant/minor-properties.js)): la tabla d20 con nombre, tirada y un resumen **escrito por nosotros**, y un botón **Roll d20** (con un 20 se tira dos veces);
  - valen para un objeto nuevo o uno ya mágico (categoría *Minor properties only*);
  - el libro de fórmulas queda para las propias o caseras del DM.
  - **Lista de 2024 sin confirmar en el libro:** se sacó de un resumen de la página de Roll20 de la DMG 2024 (parte de pago). Frente a 2014, quita Conscientious, Gleaming, Illusion, Language y Wicked, y renombra Hidden Message → Secret Message y Song Craft → Songcraft. Conviene confirmarla con la DMG.
- **Base de datos (004):**
  - `enchant_projects` y `enchant_formulas`, cerradas como la 003; las RPC comprueban código, permiso `enchanting` y dueño;
  - `character_id` usa `on delete set null`, así que si se borra la ficha, el proyecto se queda;
  - crear o actualizar un proyecto comprueba que la ficha enlazada sea del mismo perfil;
  - `apply_timeskip` guarda todo el reparto de una vez y nunca pasa del total;
  - los días y el oro los calcula la web: la base de datos solo comprueba límites (`days_done <= days_total`).
- **Export a Foundry ([foundry-export.js](src/lib/enchant/foundry-export.js)):**
  - El actor de referencia era **dnd5e 6.0.6 / Foundry v14**, no la 5.3 que decía el prompt. En la 6, la rareza es `system.rarities` (una lista); el export respeta `system.rarity` si el objeto viene de una 5.x.
  - El resto de cambios: `mgc` en `system.properties`, `system.attunement: "required"`, se quitan `_id`, `_stats` y `ownership`, se añade un bloque a la descripción con el texto del usuario escapado y se marca `flags["character-codex"].projectId`.
  - Un tatuaje sale como objeto maravilloso nuevo. Si solo lleva propiedades menores, conserva la rareza del objeto o pasa a común.
- **Interfaz:**
  - Los diálogos del taller van con **portal a `<body>`**: la pestaña tiene una animación con `transform` que encerraba el fondo fijo.
  - Los colores de rareza están en `.wk, .wk-dialog`.
  - Los controles compartidos con el grimorio están en [controls.css](src/components/controls.css).
- **Maga de prueba:** [fixtures/wizard-sample.json](fixtures/wizard-sample.json) es inventada, con estructura de dnd5e 6. Se genera sin copiar nada del actor real, que está en `reference/`, ignorado por git.
- **Fallo cazado:** un `useMemo` usaba `current` antes de declararlo y rompía la web entera. Ahora [app.test.jsx](src/__tests__/app.test.jsx) monta la aplicación completa para cazar ese tipo de errores.

### Grimorio (2026-12-23)
- **Dónde sale:** al principio iba a ser solo para magos, pero **el usuario pidió que saliera en todas las fichas con conjuros**. La **mesa de copista** sí es solo para fichas con la clase Wizard (`identifier: 'wizard'`, que ahora la ficha guarda en `header.classes`).
- **El libro:**
  - [buildPages](src/lib/grimoire/spellbook.js) reparte 3 conjuros por página, y cada nivel empieza con su índice;
  - doble página que pasa a una sola por debajo de 720 px de ancho del libro;
  - flechas, teclado y deslizar (el gesto se queda en el libro para no cambiar de pestaña);
  - al pasar página, giro 3D, o un fundido con "reducir movimiento".
- **Sellos, preparados e Ilusión:** 8 sellos SVG propios ([SchoolSeal.jsx](src/components/grimoire/SchoolSeal.jsx)). Los preparados llevan un marcapáginas dorado, e Ilusión un borde iridiscente y el nombre con brillo de prisma.
- **Datos nuevos de cada conjuro:** `duration` (texto) y `schoolKey`.
- **Reglas de copiar (PHB 2024), comprobadas en las reglas básicas oficiales de D&D Beyond:**
  - 2 h y 50 GP por nivel para un conjuro nuevo;
  - 1 h y 10 GP por nivel para rehacer el libro;
  - el Illusionist de 2024 no tiene descuento: su *Illusion Savant* da conjuros gratis. Esto se comprobó en un wiki de fans, no en una fuente oficial.
- **Lista de pendientes de copiar:** se guarda en `localStorage` por ficha. Es una comodidad del dispositivo, como se propuso en el plan.

### Taller en 3D (2026-12-23)
- **Qué es:** el prompt `PROMPT-taller-3d-vista-dm.md` (ignorado por git) tiene dos partes; esta es la A. La B, la vista del DM, está pendiente.
  - La A es una mesa de encantador en 3D, a pantalla completa como la baraja: se abre con *Enter the workshop* en la pestaña.
  - El encantamiento se hace con los objetos de la mesa, y los botones quedan como alternativa.
- **Separación:** [ritual.js](src/lib/enchant/ritual.js) es una máquina de estados pura y con tests: `step(ritual, evento, ctx)` devuelve `{ ritual, actions, rejected }`.
  - La escena ([scene.js](src/lib/enchant/workshop3d/scene.js)) solo sigue el estado y avisa de los gestos. Si un evento se rechaza, el objeto vuelve a su sitio.
  - Las acciones de datos (`createProject`, `updateProject`, `applyTimeskip`) las ejecuta `runRitual` de la pestaña, con el mismo store. Las de interfaz (diálogos, `markClosed`) las hace [Workshop3D.jsx](src/components/workshop3d/Workshop3D.jsx).
  - No se cambió ninguna regla.
- **Gestos ([interaction.js](src/lib/enchant/workshop3d/interaction.js)):**
  - arrastrar con imán hacia las zonas, mantener pulsado y gesto sobre la mesa vacía (trazar la runa; en el móvil, deslizar la mesa);
  - en táctil se toca para coger y se toca para soltar;
  - **la zona se decide por el punto de la mesa bajo el puntero**, no por la posición del objeto levantado (que en planta queda unos 15 cm más cerca de la cámara);
  - las cosas finas o pequeñas (pluma, gemas, anillos de la estantería) llevan un volumen invisible para cogerlas.
- **Proyectos cerrados:** `localStorage` `fichas:enchant:closed:<characterId>`, solo interfaz. Lo terminado y sin cerrar tiembla en la estantería cada 3,6 s y la ayuda lo anuncia con botón.
- **Rendimiento (el usuario dijo que "chupa muchísimo PC"):**
  - se dibuja solo cuando algo cambia: las velas parpadean durante la interacción y 8 s después, y luego 0 fotogramas;
  - hasta 60 fps si algo se mueve y 30 si solo parpadean;
  - sombras recalculadas solo si algo se mueve;
  - tope de 3 MP en el lienzo;
  - temporizadores para el temblor y la guía de la runa, en vez de un bucle continuo;
  - con `?fps` sale el contador. No se pudieron medir fps reales: el navegador de pruebas no tiene GPU.
- **Móvil en vertical:** no cabe la mesa, así que la cámara va a la zona del paso. En los componentes va primero a la bandeja, luego al oro y luego al soporte.
- **Ajustes de dispositivo:**
  - `workshop3d` (activado);
  - `workshopSounds` (apagado);
  - `quickEnchant` (apagado): solo botones, un "Enchant it" que encadena los pasos y animaciones al 45 %.
  - Con "reducir movimiento" se abre el 3D sin partículas, cámara ni parpadeo.
- **Recursos (todos CC0):**
  - **Modelos:** Quaternius (MegaKit gratis y Ultimate RPG Items, este en OBJ convertido con `obj2gltf`) y KayKit Adventurers (bastón, varita, ballesta y escudo). Están en `assets-src/` (ignorado por git); `npm run models` los comprime (meshopt y WebP, 1 MB).
  - **Sonidos:** 6 del *RPG Audio* de Kenney en `public/audio/workshop/` (96 KB); la pluma y el acorde, con Web Audio.
  - **Fuente del pergamino:** Zatanna Misdirection (Solbera).
  - Lo demás es geometría y shaders propios.
- **Comprobado con puppeteer (swiftshader), con ratón real:** inicio completo a 1440 y 390; cierre completo (reloj → días → bajar → runa → sello → export, y Escape solo cierra el diálogo); Quick enchant con "reducir movimiento" y sonidos; captura con Arcane.

### Temas por ficha (2026-12-23)
- **Detrás de un interruptor, apagado por defecto.** El usuario aprobó el plan con "que sea un toggle que no sea el default". El ajuste `skins` (*Character themes*) es de cada dispositivo; si está apagado, todo se ve clásico aunque la ficha tenga tema.
- **Sin nombres de personaje.** Los temas se llaman por su estética (arcane, twin, forge, seasons, hearth, grave, regal) y cada jugador elige el suyo. El reparto pensado para el grupo está en `PROMPT-temas-personaje.md` (ignorado por git) y **no se escribe en el repo**.
- **El tema va con la ficha:** `characters.appearance` (jsonb `{ skin, variant?, dice? }`, migración 005, función `update_appearance` con código y dueño). Sin Supabase se guarda en `localStorage` (`appearance:<id>`). Al cargar otra versión del personaje con *Keep both* se hereda, igual que el retrato.
- **Cómo funciona:**
  - [themes.js](src/lib/app/themes.js) define los tokens de color en claro y oscuro (y por estación), el color de los dados y los efectos;
  - [useSkin](src/lib/app/appearance.js) pone `data-skin` y `data-skin-variant` en `<html>`, inyecta las variables y descarga `src/themes/<id>.css` con `import.meta.glob`;
  - los adornos son SVG y CSS propios, siempre con el selector `:root[data-skin='…']`.
- **Efectos:** [ThemeEffects](src/components/themes/ThemeEffects.jsx) pinta el fondo animado con pocas partículas CSS (estrellas 46, brasas 18, estaciones 16, niebla 3; la lumbre es solo luz) y un único canvas para el rastro del cursor (solo *arcane*, como mucho 36 partículas, nunca en táctil). Con "reducir movimiento" o *Theme effects* apagado no hay nada; con la pestaña oculta se pausa (clase `skin-paused`).
- **Fondo de biblioteca:** cada tema lo mantiene (classic, regal), lo tiñe (arcane, twin, grave) o lo sustituye (forge, seasons, hearth).
- **Regal** es el estilo de la rama `estilo-high-fantasy`, convertido en tema: [src/themes/regal.css](src/themes/regal.css), limitado a `[data-skin='regal']`. La rama sigue existiendo.
- **Dados:** `diceColorFor` usa el color propio o el del tema, y `readableDice` lo oscurece hasta contraste 3 con los números blancos. Las salvaciones de muerte usan un tono más oscuro.
- **Grave:** la calavera de la cabecera quedaba "muy cutre" (dicho por el usuario) y se cambió por una polilla de la muerte en línea fina, con la calavera pequeña en el lomo.
- **Fallo cazado:** el selector llamaba a `onPreview(null)` en la limpieza de un efecto que dependía de funciones del padre, así que cada vista previa se borraba al volver a pintar. Ahora usa una ref; hay un test.
- **Comprobado:** contraste AA en todos los temas (test); capturas a 320, 390, 1440 y 2560 px en claro y oscuro, sin scroll horizontal; con los temas apagados no hay `data-skin`; con "reducir movimiento" no hay capas de efectos.

### Vista previa en Discord
- Imagen [public/og-image.jpg](public/og-image.jpg) (1200×630, unos 83 KB) generada por [scripts/og-image.mjs](scripts/og-image.mjs) con `npm run og-image`, con las mismas fuentes y la misma paleta. Las etiquetas Open Graph están en [index.html](index.html).
- Desde el 2026-12-12 el fondo es la biblioteca del modo oscuro (`public/bg/library-2560.webp`, tono girado 25°), con un degradado oscuro a la izquierda para el texto. El recorte va alineado a la derecha para **conservar la firma del artista**. Es JPEG porque con la ilustración un PNG pesaría demasiado; el cambio de nombre (antes `og-image.png`) además obliga a Discord a cargar la nueva.
- Lema: *"When the DM sleeps, the party keeps plotting."*, adaptado de "Cuando el DM duerme, tú puedes seguir planeando".
- Discord guarda la vista previa en caché: para ver la nueva, comparte el enlace con `?v=2` o similar.

## Configuración externa (sin secretos)

- **Supabase:**
  - **Proyecto nuevo:** `supabase/schema.sql` (⚠️ **borra todo**) y después tu `supabase/setup-secrets.sql`.
  - **Proyecto en marcha:** las migraciones de `supabase/migrations/` en orden; no borran datos. Después de la 002 hace falta `setup-secrets.sql`.
  - **Cambiar el código del grupo:** volver a ejecutar el primer `insert` de `setup-secrets.sql`.
  - **Añadir perfiles:** `insert into private.profiles (id) values ('nuevo')`.
  - Detalles y comprobación con `curl` en el README.
- **Vercel:**
  - `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` (la clave *publishable*);
  - tienen que ser de tipo **Config**, no Secret, y estar en Production y Preview;
  - después de cambiarlas hay que redesplegar.
- **Local:** `.env.local`, que está en `.gitignore` y nunca se sube, con las mismas variables (ver `.env.example`).
- Problemas que ya pasaron y conviene revisar si algo falla:
  - una vez se puso un texto que no era la clave en `VITE_SUPABASE_ANON_KEY`;
  - la Site URL y las Redirect URLs de Supabase apuntaban a localhost (ya no importa sin login).

## Reglas de seguridad del proyecto

- Nunca subir `.env.local`, `supabase/setup-secrets.sql`, claves `secret` ni `service_role`, ni el código del grupo ni la lista de perfiles. El repo es público.
- La clave *publishable* puede ir en la web, porque está pensada para el navegador.
- Los commits de Claude terminan con `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Desarrollo

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # 240 tests
npm run build
npm run og-image   # regenera la imagen de vista previa
npm run bg-image   # regenera el fondo del modo oscuro (necesita assets-src/bg-library.png)
```

## Pendiente o por decidir

- **Taller 3D:** falta que el usuario lo pruebe con GPU de verdad (fluidez, `?fps`) y en un móvil real. Después viene la **Parte B (vista del DM)**: hay que presentar su plan antes de programar.

- Migración 002 y `setup-secrets.sql` **aplicadas el 2026-12-12**. Comprobado desde fuera con la clave publishable: las tablas dan 401/42501, un código falso da `invalid_access` y `profile_exists` ya no existe. Falta que el usuario confirme que entra con el código correcto y repartir el código al grupo.
- **Taller:** migración 004 y permiso 'enchanting' **aplicados el 2026-12-23**. El primer intento no se aplicó entero y hubo que repetirlo. Comprobado desde fuera: las tablas dan 401/42501, las RPC con código falso dan `invalid_access` y las funciones privadas no están expuestas. Falta que el usuario lo pruebe en la web con el perfil del mago.
- **Temas:** migración 005 **aplicada el 2026-12-23**. Comprobado desde fuera: `characters` da 401/42501 y `update_appearance` con código falso da `invalid_access`. Falta que el usuario elija un tema en la web y vea que se guarda.
- **Taller:** el libro de fórmulas **se queda con su nombre** (decidido por el usuario). Queda abierto si las *Quirks* se conectan a los proyectos.
- **Baraja:** migración 003 y permisos aplicados. El usuario **no quiere pagar la API de Anthropic**: se usa *Copy prompt* en claude.ai, y *Interpret* queda oculto sin `ANTHROPIC_API_KEY`.
- Fondo: confirmar si la imagen es propia o se tiene permiso del autor (para recortar o no su firma) y añadir el crédito del artista.
- Decidir si se quita la ficha precargada de Braum de `public/characters`, que en modo perfiles ya no se ve.
- Opcional: borrar en Supabase los usuarios de prueba de cuando había login.
- La rama `estilo-high-fantasy` tiene un despliegue Preview en Vercel con el cliente antiguo, que dejará de funcionar tras la migración 002. No pasa nada, es solo de muestra.

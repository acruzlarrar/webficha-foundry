# MEMORY — Character Codex

Registro de lo que se ha construido, las decisiones tomadas y por qué. Sirve para retomar el proyecto (tú o una sesión nueva de Claude) sin tener que reconstruir el contexto. Las instrucciones de uso están en el [README](README.md); aquí está la historia y el razonamiento.

> Este archivo está en un repositorio **público**: no escribas aquí claves, contraseñas ni datos privados.

## Qué es

Un visor de fichas de personaje de **Foundry VTT dnd5e** (reglas 2024, Foundry v14, sistema 5.3.x), de solo lectura, para el grupo de juego. Cada jugador sube el JSON que exporta Foundry y la web calcula y muestra la ficha completa. Además puede tirar dados en 3D desde la ficha y pegar notas adhesivas para la próxima sesión.

- Repositorio: https://github.com/acruzlarrar/webficha-foundry (rama `main`)
- Web: https://webficha-foundry.vercel.app (Vercel publica solo con cada push a `main`)
- Especificación original: [PROMPT-fichas-foundry.md](PROMPT-fichas-foundry.md)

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
- **Estilo "High Fantasy" probado y descartado (por ahora).** Se hizo una versión con estandartes de terciopelo, ribetes y filigranas doradas y tipografía Cinzel. El usuario prefirió la actual por ser más limpia y legible, pero pidió **no borrarla**. Está en la rama local `estilo-high-fantasy` (commit `d165966`, worktree en `../webficha-foundry-regal`); todo el estilo vive en `src/regal.css`, importado después de `styles.css`, más las dependencias `@fontsource/cinzel` y `@fontsource/cinzel-decorative`. Para retomarla: `git worktree list` o `git checkout estilo-high-fantasy`.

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
  3. **Lo actual:** no hay cuentas. La pantalla de inicio pide **escribir el nombre del personaje**, sin mostrar las opciones. Hay 7 perfiles fijos: los 6 personajes y el DM.
- El nombre no distingue mayúsculas ni tildes (`profileId` en [profiles.js](src/lib/app/profiles.js)), y cada dispositivo recuerda el perfil.
- La lista de nombres válidos solo existe en la función SQL `profile_exists` de [supabase/schema.sql](supabase/schema.sql). **No está en el código que descarga el navegador.** Pero el esquema está en el repo público, así que quien lo mire puede verla.
- RLS abierto al rol `anon`. Las restricciones CHECK limitan los perfiles válidos y el tamaño de los datos. **No es un sistema de seguridad**: quien sepa un nombre entra en ese perfil. Si hiciera falta, se podría añadir un PIN por perfil o un código común del grupo.
- Sin las variables `VITE_SUPABASE_*` la web funciona entera guardando en el navegador; es el modo solo navegador.
- En modo perfiles no se muestran las fichas precargadas de `public/characters`; solo aparecen en el modo solo navegador.

### Varias fichas por personaje
- Como cada perfil es un personaje, cargar un JSON nuevo ya **no sustituye** al anterior por defecto. Un diálogo ([LoadDialog.jsx](src/components/LoadDialog.jsx)) pide el nombre con el que aparece en la lista (propone "Nombre · fecha" si ya existe) y deja elegir entre quedarse las dos o sustituir una concreta.
- Una ficha nueva hereda el retrato y los estados de la versión más reciente del mismo personaje; sus notas empiezan vacías. Sustituir conserva retrato, estados y notas.
- El lápiz junto al selector renombra la ficha actual y la papelera la borra (con confirmación; se lleva su retrato y sus notas). Antes el borrado estaba escondido en el menú del engranaje.
- Cada ficha se identifica por su propio id (fila de Supabase o uuid en el navegador), no por el id de Foundry. En Supabase se quitó `unique (profile, foundry_id)`; los proyectos antiguos necesitan el `alter table` del README.

### Vista previa en Discord
- Imagen [public/og-image.png](public/og-image.png) (1200×630) generada por [scripts/og-image.mjs](scripts/og-image.mjs) con `npm run og-image`, usando las mismas fuentes y la misma paleta. Las etiquetas Open Graph están en [index.html](index.html).
- Lema: *"When the DM sleeps, the party keeps plotting."*, adaptado de "Cuando el DM duerme, tú puedes seguir planeando".
- Discord guarda la vista previa en caché: para ver la nueva, comparte el enlace con `?v=2` o similar.

## Configuración externa (sin secretos)

- **Supabase:** el proyecto se crea en supabase.com y se ejecuta `supabase/schema.sql` en el SQL Editor. **Volver a ejecutarlo borra los datos.**
- **Vercel:**
  - `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` (la clave *publishable*);
  - tienen que ser de tipo **Config**, no Secret, y estar en Production y Preview;
  - después de cambiarlas hay que redesplegar.
- **Local:** `.env.local`, que está en `.gitignore` y nunca se sube, con las mismas variables (ver `.env.example`).
- Problemas que ya pasaron y conviene revisar si algo falla:
  - una vez se puso un texto que no era la clave en `VITE_SUPABASE_ANON_KEY`;
  - la Site URL y las Redirect URLs de Supabase apuntaban a localhost (ya no importa sin login).

## Reglas de seguridad del proyecto

- Nunca subir `.env.local`, claves `secret` ni `service_role`, ni contraseñas o códigos privados. El repo es público.
- La clave *publishable* puede ir en la web, porque está pensada para el navegador.
- Los commits de Claude terminan con `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Desarrollo

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # 130 tests
npm run build
npm run og-image   # regenera la imagen de vista previa
```

## Pendiente o por decidir

- Confirmar que se ha ejecutado el `schema.sql` de perfiles en Supabase y probar la web publicada con un nombre válido y con uno que no exista.
- Decidir si se quita la ficha precargada de Braum de `public/characters`, que en modo perfiles ya no se ve.
- Opcional: borrar en Supabase los usuarios de prueba de cuando había login.
- Opcional: sacar los nombres del esquema público si se quiere que no se puedan descubrir.
- Ejecutar en Supabase el `alter table ... drop constraint characters_profile_foundry_id_key` (ver README) para poder guardar varias fichas del mismo personaje.
- Rama `estilo-high-fantasy` guardada solo en local; subirla a GitHub si se quiere copia de seguridad.

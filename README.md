# Character Codex

Visor de solo lectura para fichas de personaje de **Foundry VTT** (sistema **dnd5e**, reglas 2024). Sirve para consultar la ficha cuando el servidor de Foundry está apagado, sobre todo desde el móvil.

La web carga el `.json` que exporta Foundry y calcula los valores derivados igual que el sistema dnd5e: modificadores, CA, PG máximos, salvaciones, habilidades, ataques, conjuros, usos, carga…

- 100 % estática, sin backend. Se despliega en Vercel.
- Las fichas se guardan en tu navegador o, si se configura Supabase, en el perfil de tu personaje.
- No modifica nada en Foundry.

## Cómo exportar una ficha desde Foundry

1. Abre tu mundo en Foundry.
2. En la barra lateral, pestaña **Actores**, haz clic derecho sobre tu personaje.
3. Elige **Export Data**. Se descargará un archivo `fvtt-Actor-....json`.
4. En la web, arrastra ese archivo a la página o pulsa **Load**.

Puedes cargar varias fichas y cambiar entre ellas con el selector de arriba. Al cargar un JSON eliges con qué nombre aparece en la lista (p. ej. "Astor, del día anterior"). Si ya tienes a ese personaje, puedes quedarte las dos fichas o sustituir una de las que tenías (conserva su retrato, estados y notas). El lápiz junto al selector renombra la ficha actual. La fecha de exportación aparece bajo el nombre; si tiene más de dos semanas se marca como posiblemente desactualizada.

## Fichas precargadas para todo el grupo

El DM puede dejar las fichas del grupo en el repositorio para que los jugadores no tengan que exportar nada:

1. Copia los `.json` exportados en `public/characters/` (por ejemplo `public/characters/braum.json`).
2. Añade sus rutas a `public/characters/index.json`:

   ```json
   [
     "characters/braum.json",
     "characters/otra-ficha.json"
   ]
   ```

3. Haz commit y push. Vercel vuelve a desplegar solo.

Si un jugador sube una versión más reciente de una ficha precargada, ve la suya; desde **Settings → Revert to the party version** puede descartarla.

## Funciones

- Ficha completa: características, salvaciones, habilidades (competencia, pericia, ventaja y desventaja), pasivas, CA, iniciativa, velocidad, PG, dados de golpe, salvaciones contra muerte, sentidos, resistencias, idiomas y competencias.
- Pestañas de Ataques, Rasgos, Conjuros, Inventario y Biografía, con buscador. En el móvil se puede cambiar de pestaña deslizando el dedo.
- Al pulsar cualquier rasgo, objeto o conjuro se abre su descripción, limpia de la sintaxis de Foundry y de 5etools.
- **Simulate**: interruptores para efectos desactivados (Furia, Defensa sin armadura…). Recalculan la ficha sin tocar el archivo.
- **House rule critical**: junto al daño se muestra el crítico (dados + mitad del máximo de los dados + modificadores). Se desactiva en Settings.
- Retrato propio: pulsa el retrato para subir una imagen. Se guarda redimensionada en el navegador.
- Tema claro, oscuro o automático.
- **Dados 3D**: pulsa cualquier característica, salvación, habilidad, iniciativa, ataque o daño para tirar, como en Foundry. La ventaja y la desventaja de la ficha se aplican solas. La bandeja de dados (botón redondo abajo a la derecha) permite tirar cualquier combinación, forzar ventaja o desventaja y ver el historial. Usa [dice-box](https://fantasticdice.games) (MIT).
- **Grimorio**: en las fichas con conjuros, la lista como un libro que se hojea; para magos, la calculadora de copiar conjuros. Ver [Grimorio](#grimorio).
- **Taller de encantamiento** (solo para los perfiles con permiso): proyectos, saltos de tiempo, libro de fórmulas y export a Foundry. Ver [Taller](#taller-de-encantamiento).
- **Baraja de Muchas Cosas** (solo para los perfiles con permiso): lector de tiradas con cartas en 3D, historial y nota de Obsidian. Ver [más abajo](#la-baraja-de-muchas-cosas).
- **Sticky notes**: el botón con forma de nota (encima del de dados) crea notas libres y listas de tareas. Se arrastran por la cinta y se pegan en **cualquier parte de la ficha**: sobre las características, junto a los PG, en los márgenes… Cada nota se ancla a la sección donde la sueltas, así sigue en su sitio aunque abras la ficha en el móvil. Se pueden doblar para que no tapen, cambiar de color, ocultar todas o tirarlas a la papelera.

## La Baraja de Muchas Cosas

Un lector de tiradas de la *Deck of Many Things* para los perfiles que lean el destino con ella. **Solo aparece en los perfiles con el permiso `tarot`**; para el resto del grupo no existe. La interfaz está en inglés; los nombres de las cartas, los significados y la interpretación, en español.

- Botón flotante con una carta y un ojo, encima del de las notas. Abre **The Deck** a pantalla completa (Escape cierra).
- **Tiradas**: 1 carta (La Respuesta), 3 (Pasado, Situación, Futuro) y 5 (La Misión, Aquello Oculto, Aquello Necesario, El Reto, El Resultado). Para añadir una nueva basta con un objeto en [`src/lib/tarot/spreads.js`](src/lib/tarot/spreads.js).
- **Enfoque**: una situación, una persona, criatura o trampa, un lugar o un tesoro. Bajo cada carta sale su significado según el enfoque.
- **Dos modos**: barajar y robar al azar, o marcar a mano las cartas que salieron en la mesa (buscador; cada clic llena la siguiente posición).
- **Cartas invertidas** opcionales: al barajar salen al 50 %; a mano, con un botón por carta.
- **Cartas en 3D** con [Three.js](https://threejs.org): barajado, reparto y volteo una a una; inclinación y luz cálida al pasar el ratón. Se desactivan en Settings → *3D cards*, y sin WebGL o con "reducir movimiento" se usan cartas CSS.
- **Copy prompt** copia el prompt del oráculo para pegarlo en la app de Claude. **Interpret** (si está configurada, abajo) escribe la interpretación en streaming.
- **Copy as Obsidian note**: fecha, pregunta, tirada y enfoque, tabla Posición | Carta, la interpretación con `####` y la línea `**¿Se cumplió?:**`.
- **Historial**: se guardan las lecturas, se vuelven a abrir enteras, se apunta si se cumplieron y se borran.

### Activar la baraja para un perfil

1. Ejecuta en Supabase la migración [`supabase/migrations/003_tarot.sql`](supabase/migrations/003_tarot.sql) (no borra nada).
2. En tu `supabase/setup-secrets.sql` (el que no se sube) añade una línea por cada perfil que deba verla y ejecútala:

   ```sql
   insert into private.profile_features (profile, feature) values ('perfil', 'tarot') on conflict do nothing;
   ```

   Para quitarla: `delete from private.profile_features where profile = 'perfil' and feature = 'tarot';`

Sin Supabase (modo solo navegador), la baraja se activa en Settings → *Deck of Many Things* y el historial se guarda en el navegador.

### Ilustraciones propias

La cara de cada carta se genera por código (nombres, marco y un símbolo). Si dejas una imagen en `public/tarot/<id>.webp` (por ejemplo `public/tarot/equilibrio.webp`), se usa esa. Los `id` están en [`src/lib/tarot/cards.js`](src/lib/tarot/cards.js). Sube solo ilustraciones vuestras o con permiso.

### Interpretación con IA (opcional)

La opción **Copy prompt** siempre está y no cuesta nada. Para el botón **Interpret** hay una función de Vercel, [`api/interpret.js`](api/interpret.js):

- Antes de llamar a Anthropic comprueba en Supabase el perfil, el código del grupo, el permiso `tarot` y el límite por hora (función `begin_interpretation`). Si no pasa, responde 403 (o 429 por el límite).
- El prompt lo construye el servidor con los datos de las cartas, así que no sirve para charlar con la IA a costa de tu clave.
- Si no está configurada, el botón no aparece.

**Variables en Vercel** (Project → Settings → Environment Variables, para Production y Preview; luego redespliega):

| Variable | Tipo | Valor |
|---|---|---|
| `ANTHROPIC_API_KEY` | **Secret** (nunca con prefijo `VITE_`) | Tu clave de la [consola de Anthropic](https://console.anthropic.com) |
| `ANTHROPIC_MODEL` | opcional | Por defecto `claude-sonnet-5-5` |
| `ANTHROPIC_MAX_TOKENS` | opcional | Por defecto `1500` |
| `TAROT_MAX_PER_HOUR` | opcional | Interpretaciones por perfil y hora (por defecto `10`) |
| `TAROT_FALLBACKS` | opcional | `off` desactiva el reintento automático en otro modelo si este rechaza una petición |

La función reutiliza `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`.

**Probarlo en local**: `npm run dev` no sirve las funciones de `api/`, así que el botón no aparece. Para probarlo, crea `.env.local` con `ANTHROPIC_API_KEY` además de las de Supabase y ejecuta `npx vercel dev`.

## Taller de encantamiento

Para el mago del grupo que encanta objetos con sus **Enchanter's Supplies**. Es una pestaña **Workshop** en la ficha y **solo aparece en los perfiles con el permiso `enchanting`**.

- **Proyectos:** se elige un objeto que **ya está en el inventario**, o un tatuaje, cuyo "objeto base" es la piel. Después, la categoría, la rareza, si es consumible, los ayudantes, el efecto, las propiedades menores y el conjuro que lanza. Los días, las horas y el oro se calculan en vivo.
- **Seguimiento:** cada proyecto tiene su barra de días, el oro pagado (con un botón para ir pagando) y un estado: planeado, en marcha, terminado o abandonado. Al terminar sale una pequeña celebración con runas, salvo con "reducir movimiento".
- **Time skip:** "pasan N días" y se reparten entre los proyectos. Hay botones para repartir a partes iguales o dárselo todo a uno, y avisa si sobran días.
- **Formula book:** encantamientos, propiedades menores, tatuajes y peculiaridades, que escribe el jugador.
- **Oro:** el de la ficha se muestra como referencia. La ficha es de solo lectura y no se descuenta nada.

### Dar el taller a un perfil

1. Ejecuta [`supabase/migrations/004_enchanting.sql`](supabase/migrations/004_enchanting.sql) en el SQL Editor. No borra nada.
2. Da el permiso, igual que con la baraja:

   ```sql
   insert into private.profile_features (profile, feature) values ('perfil', 'enchanting') on conflict do nothing;
   ```

Sin Supabase, se activa en Settings → *Enchanting workshop* y los datos se guardan en el navegador.

### Las reglas (y dónde cambiarlas)

Todas están en un solo archivo, [`src/lib/enchant/rules.js`](src/lib/enchant/rules.js). Si el DM cambia algo, solo se toca ahí:

- Tabla de la DMG 2024 por rareza: Common 5 días y 50 GP; Uncommon 10 y 200; Rare 50 y 2.000; Very Rare 125 y 20.000; Legendary 250 y 100.000. Cada día son 8 horas.
- Un consumible cuesta la mitad de tiempo y de oro. Con ayudantes, el tiempo se reparte, pero no el oro. Por defecto solo se permite un ayudante (`MAX_HELPERS`).
- Reglas de la casa:
  - solo se encantan objetos que ya existen;
  - la herramienta usa Inteligencia;
  - no se hacen pociones ni pergaminos;
  - el ayudante no necesita Arcana;
  - los tatuajes son una categoría propia;
  - cada propiedad menor cuesta **1 día y 25 GP**.
- Si el objeto lanza un conjuro que no está en la ficha, sale un aviso, pero no se bloquea nada.

En el repo solo están los números; los textos de la DMG no.

### Exportar a Foundry

En un proyecto terminado, **Export to Foundry** genera el objeto a partir de la copia del objeto base. Cambia el nombre, la rareza (`system.rarities` en dnd5e 6), la propiedad mágica `mgc` y la sintonía si se marcó, y añade el efecto y las propiedades menores a la descripción. Se puede copiar o descargar como `.json`.

Para importarlo en Foundry: crea un objeto cualquiera en la barra lateral *Items*, clic derecho → **Import Data**, elige el archivo y arrastra el objeto a la ficha.

### El taller en 3D

En la pestaña **Workshop**, **Enter the workshop** abre una mesa de encantador a pantalla completa. Los proyectos se crean con las manos, con las mismas reglas y los mismos datos que la pestaña:

- **Empezar un proyecto:**
  - se arrastra un objeto de la estantería (o de la página del libro) al soporte;
  - se escribe el efecto, o se abre una fórmula del libro;
  - se moja la pluma en el tintero y se mantiene pulsado sobre el pergamino para escribir (doble clic lo termina);
  - las propiedades menores son gemas que van al círculo de tiza, y el oro se echa en el cuenco;
  - se pone el pergamino sobre el objeto y se mantiene pulsado para canalizar.
- **El tiempo:** al girar el reloj de arena se reparten los días. La vela se consume, la luz pasa por la noche y los anillos de la estantería avanzan.
- **Terminar:** lo terminado tiembla en la estantería de arriba. Se baja al soporte, se traza la runa de 4 nodos (o se mantiene pulsado) y el sello del ojo lo deja listo para **Export to Foundry**. Lo ya sellado se exporta otra vez con un clic.
- **Sin gestos:** la línea de abajo dice qué toca y tiene un botón que hace ese paso. El libro también permite elegir el objeto, la fórmula y los componentes.
- **En el móvil:** se toca para coger y se toca para soltar. La cámara va a la parte de la mesa del paso, y la mesa se desliza con el dedo.

Ajustes de este dispositivo (Settings):

- **3D workshop:** activado. Sin WebGL, o si falla, se queda la pestaña normal.
- **Workshop sounds:** apagado.
- **Quick enchant:** apagado. Activado, solo se usan los botones, un único "Enchant it" y animaciones cortas.

Con "reducir movimiento" no hay partículas, la cámara no se mueve y las velas no parpadean.

La lógica está en [`src/lib/enchant/ritual.js`](src/lib/enchant/ritual.js), una máquina de estados con tests. La escena solo la sigue y avisa de los gestos. En reposo no dibuja nada: las velas dejan de parpadear unos segundos después de la última interacción. Con `?fps` en la dirección se ve un contador de rendimiento.

**Modelos:** los packs originales van en `assets-src/models/` (no se suben). `npm run models` pasa a `public/models/` solo los modelos que se usan, comprimidos (meshopt y texturas WebP).

## Grimorio

En **todas las fichas con conjuros** aparece la pestaña **Spellbook**, justo después de *Spells*:

- **El libro:** doble página que se hojea con las flechas, el teclado o deslizando el dedo; en el móvil, una página.
  - Cada nivel empieza en su página, con un índice que lleva a cada conjuro.
  - Cada conjuro muestra el sello de su escuela (8 sellos SVG propios), el nivel, el tiempo de lanzamiento, el alcance, los componentes y la duración, con marcas de ritual (R) y concentración (C). Al tocarlo se abre su descripción.
  - Los **preparados** llevan un marcapáginas dorado y la escuela de **Ilusión** tiene un brillo propio en todo el libro.
- **Filtros:** escuela, nivel, preparados, rituales y concentración, más un buscador.
- **Mesa de copista** (solo en fichas con la clase Wizard):
  - calcula lo que cuesta copiar conjuros encontrados: **2 horas y 50 GP por nivel**, sin contar los que ya están en el libro ni los trucos;
  - también calcula lo que cuesta **rehacer el libro** si se pierde: **1 hora y 10 GP por nivel**;
  - se puede pegar una lista (un conjuro por línea con su nivel) o añadirlos a mano, y la lista de pendientes se guarda en el dispositivo.

En el PHB 2024 el Illusionist no copia más barato: a cambio recibe conjuros de ilusión gratis.

## Temas por ficha

Cada ficha puede llevar su propio aspecto. Va detrás del ajuste **Character themes** (⚙), **apagado por defecto**: mientras esté apagado, todo se ve con el estilo clásico aunque la ficha tenga un tema elegido. Se activa en cada dispositivo.

- **Elegir el tema:** ⚙ → *Character themes* → **Choose this sheet's theme…**. Cada tema se ve en miniatura y, al pasar el ratón por encima, se previsualiza en la ficha. Se guarda **con la ficha** (en Supabase, o en el navegador sin Supabase), así que la sigue en cualquier dispositivo.
- **Los temas** se llaman por su estética, no por el personaje:
  - *Classic*: el de siempre.
  - *Arcane*: tarot, cosmos y folk horror. Estrellas que titilan, velas, el ojo, un hilo rojo cosido, un sello de lacre y polvo de estrellas tras el cursor.
  - *Twin*: tragedia vistani en carmesí y plata, con telones, máscaras e hilo de plata.
  - *Forge*: forja enana. Hierro, cobre, placas remachadas y brasas que suben.
  - *Seasons*: los espíritus de las estaciones (pétalos, sol, hojas o nieve). Puede **seguir la estación real** o fijar una.
  - *Hearth*: hogar y cocina. Madera, crema, salvia, espigas y una lumbre que respira.
  - *Grave*: no-muerte y ceniza. Gris ceniza, verde espectral, hueso, grietas y niebla baja.
  - *Regal*: el estilo High Fantasy (estandartes, oro y Cinzel). Sus fuentes solo se descargan si alguien lo elige.
- **Dados:** toman el color del tema. En el selector, **Dice** permite elegir otro o uno propio; si es muy claro se oscurece solo para que los números se lean.
- **Efectos:** *Theme effects* los apaga todos; *Ambient background* y *Cursor trail*, uno a uno. Con "reducir movimiento" del sistema no hay ninguno, el rastro del cursor no sale en pantallas táctiles y todo se pausa con la pestaña oculta.
- **Para añadir o cambiar un tema:** los colores están en [src/lib/app/themes.js](src/lib/app/themes.js) (un test comprueba el contraste AA de cada uno en claro y oscuro) y los adornos en `src/themes/<id>.css`, que solo se descarga al usarse.

## Perfiles y base de datos (Supabase)

Sin configurar nada, la web guarda las fichas y las notas en el navegador. Con un proyecto de [Supabase](https://supabase.com) (el plan gratuito sobra), cada jugador entra con **el nombre de su personaje** y **el código del grupo**, y sus fichas, retratos, estados simulados y notas se guardan en ese perfil, accesibles desde cualquier dispositivo.

- No hay emails ni contraseñas personales. La web recuerda nombre y código en cada dispositivo; **Switch character** en la barra superior permite cambiar de perfil.
- **Sin el código del grupo no se puede leer ni tocar nada**, ni siquiera llamando directamente a la API con la clave de la web: las tablas están cerradas y todo pasa por funciones que comprueban perfil + código.
- El código se guarda **hasheado** (bcrypt) en un esquema privado de la base de datos. Los perfiles válidos también viven ahí. Ninguno de los dos aparece en el repo ni en la web.
- Si el DM cambia el código, a quien tuviera el antiguo le sale "The party code changed. Ask your DM for the new one." y vuelve a la pantalla de inicio.
- **Elige un código de tres o cuatro palabras** (p. ej. `dragon-tea-lantern-moss`): no hay límite de intentos.

### Puesta en marcha en un proyecto nuevo

1. Crea un proyecto en [supabase.com](https://supabase.com).
2. **SQL Editor → New query**: pega [`supabase/schema.sql`](supabase/schema.sql) y pulsa **Run**. ⚠️ **Borra todo** lo que hubiera: úsalo solo en un proyecto vacío.
3. Copia [`supabase/setup-secrets.example.sql`](supabase/setup-secrets.example.sql) como `supabase/setup-secrets.sql` (está en `.gitignore`, **no se sube nunca**), pon el código del grupo y los perfiles, y ejecútalo igual en el SQL Editor.
4. **Project Settings → API Keys**: copia la *Project URL* y la clave *Publishable* (o *anon public*).
5. En **Vercel → Project → Settings → Environment Variables** añade, de tipo *Config*, para *Production* y *Preview*:
   - `VITE_SUPABASE_URL` = la Project URL
   - `VITE_SUPABASE_ANON_KEY` = la clave publishable

   y redespliega. Para desarrollo local, copia `.env.example` como `.env.local` con los mismos valores.

La clave publishable es pública por diseño (va en el navegador). **Nunca** pongas la clave *secret* / `service_role` en la web.

### Actualizar un proyecto que ya está en marcha

Ejecuta en orden, en el SQL Editor, las migraciones de [`supabase/migrations/`](supabase/migrations/) que no hayas aplicado. **No borran datos.**

- [`005_appearance.sql`](supabase/migrations/005_appearance.sql): el tema de cada ficha (columna `appearance` y la función `update_appearance`). Ver [Temas por ficha](#temas-por-ficha).
- [`004_enchanting.sql`](supabase/migrations/004_enchanting.sql): el taller de encantamiento (proyectos y libro de fórmulas). Ver [Dar el taller a un perfil](#dar-el-taller-a-un-perfil).
- [`003_tarot.sql`](supabase/migrations/003_tarot.sql): la Baraja de Muchas Cosas (permisos por perfil, historial de lecturas y límite de interpretaciones). Ver [Activar la baraja](#activar-la-baraja-para-un-perfil).
- [`002_private_access.sql`](supabase/migrations/002_private_access.sql): cierra las tablas, crea las funciones con código del grupo y permite varias fichas por personaje. Pasa a la tabla privada los perfiles que ya tienen fichas. Justo después ejecuta tu `setup-secrets.sql` (paso 3 de arriba) para poner el código y el resto de perfiles: hasta entonces nadie puede entrar.

### Cambiar el código del grupo

Vuelve a ejecutar solo el primer `insert` de tu `setup-secrets.sql` con el código nuevo:

```sql
insert into private.settings (group_code_hash) values (extensions.crypt('codigo-nuevo-de-varias-palabras', extensions.gen_salt('bf')))
  on conflict (id) do update set group_code_hash = excluded.group_code_hash;
```

### Añadir, renombrar o quitar perfiles

El id es el nombre del personaje en minúsculas, sin tildes ni espacios (como lo normaliza la web):

```sql
insert into private.profiles (id) values ('nuevo') on conflict do nothing;  -- añadir
update private.profiles set id = 'nuevo' where id = 'viejo';                -- renombrar (sus fichas le siguen)
delete from private.profiles where id = 'viejo';                            -- quitar (solo si no tiene fichas)
```

### Comprobar que está cerrado

Con la Project URL y la clave publishable (`URL` y `KEY` abajo):

```bash
# 1. Leer la tabla directamente: tiene que dar error de permisos (401/42501), no datos.
curl "$URL/rest/v1/characters?select=*" -H "apikey: $KEY" -H "Authorization: Bearer $KEY"

# 2. La función con un código incorrecto: tiene que fallar con "invalid_access".
curl -X POST "$URL/rest/v1/rpc/list_characters" -H "apikey: $KEY" -H "Authorization: Bearer $KEY" \
  -H "Content-Type: application/json" -d '{"p_profile":"tu-perfil","p_code":"incorrecto"}'

# 3. Con el código correcto: devuelve las fichas de ese perfil.
curl -X POST "$URL/rest/v1/rpc/list_characters" -H "apikey: $KEY" -H "Authorization: Bearer $KEY" \
  -H "Content-Type: application/json" -d '{"p_profile":"tu-perfil","p_code":"el-codigo-del-grupo"}'
```

## Desarrollo

```bash
npm install
npm run dev      # servidor local en http://localhost:5173
npm test         # tests (Vitest)
npm run build    # build de producción en dist/
```

Estructura:

```
src/
  lib/foundry/   # cálculo puro y testeado (normalize, formula, effects, derive, enrichers, labels)
  lib/app/       # localStorage, imágenes, formatos
  components/    # interfaz en React
  __tests__/     # tests; derive.test.js comprueba todos los valores de Braum
fixtures/braum.json
public/characters/
```

La UI no calcula nada: `derive(actorJson, { activeToggles, houseCrit })` devuelve todo lo que se muestra.

## Despliegue en Vercel

1. En [vercel.com](https://vercel.com), **Add New → Project** e importa este repositorio de GitHub.
2. Vercel detecta Vite: comando de build `npm run build`, carpeta de salida `dist`. No hace falta configurar nada más (ya está en `vercel.json`).
3. **Deploy**. Cada push a `main` vuelve a desplegar la web.

## Idioma y tipografías

La interfaz está en inglés, igual que el Foundry de la mesa. Lo que venga escrito en la ficha (nombres, descripciones, biografía) se muestra tal cual, sea en el idioma que sea.

Las tipografías son las réplicas libres de las fuentes de D&D 5e hechas por **Solbera** (con arreglos de Ryrok y Ners), publicadas bajo [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Están en `public/fonts/` junto con su licencia, y vienen del repositorio [jonathonf/solbera-dnd-fonts](https://github.com/jonathonf/solbera-dnd-fonts).

| Fuente | Uso en la web |
| --- | --- |
| Nodesto Caps Condensed | Nombre del personaje y títulos |
| Mr Eaves Small Caps | Encabezados y etiquetas |
| Scaly Sans | Interfaz y números |
| Bookinsanity | Descripciones y biografía |
| Solbera Imitation | Letra capital |
| Zatanna Misdirection | Texto manuscrito de las sticky notes y del pergamino del taller 3D |

## Modelos 3D y sonidos

Todo con licencia **CC0** (dominio público). No exige atribución, pero la damos igualmente:

- **Modelos 3D del taller:** [Quaternius](https://quaternius.com), con el *Fantasy Props MegaKit* (versión gratis) y el *Ultimate RPG Items Pack*. El bastón, la varita, la ballesta y el escudo redondo son del *KayKit Adventurers* de [Kay Lousberg](https://kaylousberg.com).
- **Sonidos del taller:** pack *RPG Audio* de [Kenney](https://kenney.nl): `bookFlip2`, `bookOpen`, `bookPlace2`, `metalClick`, `handleCoins` y `dropLeather`, en `public/audio/workshop/`. El rasgueo de la pluma y el acorde al sellar se generan con Web Audio.
- **Lo demás** (pluma, tintero, reloj de arena, cuenco, bandeja, círculo de tiza, runas, sello de lacre, partículas) está hecho con geometría y shaders propios.

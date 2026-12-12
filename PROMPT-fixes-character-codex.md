# Arreglos para Character Codex

Lee `MEMORY.md` antes de empezar. Trabaja por orden. Haz un commit por cada punto, ejecuta `npm test` y `npm run build` antes de cada commit, y al terminar actualiza `MEMORY.md` (cronología, decisiones y pendientes).

## 1. Cerrar el acceso directo a Supabase (prioridad alta)

**Problema.** La clave publishable va en el JS que descarga cualquiera, y las políticas `using (true)` para `anon` permiten llamar directamente a la API REST sin pasar por la pantalla de inicio. Con la URL de la web y una petición tipo `GET /rest/v1/characters?select=*` se leen las fichas y notas de todos los perfiles, y con un `DELETE` se borra la base de datos entera. Pedir el nombre del personaje solo frena a quien entra por la interfaz, y además la lista de nombres está en el `schema.sql` público.

**Objetivo.** Seguir sin cuentas, pero que ningún dato se pueda tocar sin el **código del grupo**. El código se guarda hasheado en la base de datos y nunca aparece en el repo.

### Base de datos

- Crea un esquema `private`, sin permisos para `anon` ni `authenticated`, con:
  - `private.settings (id int primary key default 1 check (id = 1), group_code_hash text not null)`;
  - `private.profiles (id text primary key)`, con la lista de perfiles.
  - **Ninguno de los dos se rellena en el repo**: los datos reales se meten a mano desde el SQL Editor.
- Revoca todos los permisos de `public.characters` y `public.notes` a `anon` y `authenticated`, y borra las políticas abiertas. Mantén RLS activado sin políticas: así queda denegado por defecto.
- Todo el acceso pasa por funciones `security definer`, con `set search_path = ''` y nombres totalmente cualificados:
  - **Validación.** `private.check_access(p_profile text, p_code text)` comprueba el código con `extensions.crypt(p_code, group_code_hash) = group_code_hash` y que el perfil exista en `private.profiles`. Si algo falla, lanza `raise exception 'invalid_access'`.
  - **Funciones públicas**, todas con `p_profile` y `p_code` como primeros parámetros y llamando primero a `check_access`:
    - `public.enter(p_profile, p_code)` → boolean. Sustituye a `profile_exists`.
    - `public.list_characters(...)` → filas del perfil.
    - `public.save_character(..., foundry_id, name, data, exported_at, portrait, toggles)` → fila insertada.
    - `public.replace_character(..., p_id, foundry_id, name, data, exported_at)` → fila actualizada.
    - `public.update_character(..., p_id, name, portrait, toggles)`: solo cambia los campos que no sean null. Para poder **quitar** el retrato, usa un parámetro booleano `p_clear_portrait`.
    - `public.delete_character(..., p_id)`.
    - `public.load_notes(..., p_id)` y `public.save_notes(..., p_id, data)`.
  - **Propiedad de las filas.** Cada función que reciba `p_id` comprueba que la fila es de `p_profile` (`where id = p_id and profile = p_profile`). Si no lo es, error.
  - `grant execute` de las funciones públicas solo a `anon`, `authenticated`. Revoca `execute` de `public` en todas y no des permisos sobre las funciones `private.*`.
- El `check` de `characters.profile` ya no puede usar una lista escrita a mano. Cámbialo por una foreign key a `private.profiles(id)`, o valídalo dentro de las funciones.
- Se mantienen los límites de tamaño de `data`, `portrait` y notas.

### Ficheros SQL

- `supabase/schema.sql` pasa a ser solo para instalaciones nuevas. El comentario de arriba dice ahora "Es seguro ejecutarlo varias veces", **y es falso**: hace `drop table` de `characters` y `notes` y borra todos los datos. Cámbialo por un aviso claro de que **borra todo**.
- Crea `supabase/migrations/002_private_access.sql` **sin ningún `drop table` de datos**, para aplicarlo al proyecto que ya está en marcha. Tiene que incluir también `alter table public.characters drop constraint if exists characters_profile_foundry_id_key;`, que estaba pendiente.
- Crea `supabase/setup-secrets.example.sql` con plantillas para que yo las rellene en el SQL Editor y **no se suban nunca**:

  ```sql
  insert into private.settings (group_code_hash) values (extensions.crypt('CAMBIA-ESTO', extensions.gen_salt('bf')))
    on conflict (id) do update set group_code_hash = excluded.group_code_hash;
  insert into private.profiles (id) values ('perfil1'), ('perfil2') on conflict do nothing;
  ```

  Añade `supabase/setup-secrets.sql` al `.gitignore`.

### Cliente

- `cloud.js` usa solo `supabase.rpc(...)`; nada de `.from('characters')` ni `.from('notes')`.
- En la pantalla de inicio se pide el nombre del personaje y el **código del grupo**. Los dos se guardan en el dispositivo (`storage.saveProfile` pasa a guardar `{ id, code }`, y los perfiles guardados con el formato antiguo se migran).
- Si cualquier llamada devuelve `invalid_access`, se borra el código guardado y se vuelve a la pantalla de inicio con el mensaje "The party code changed. Ask your DM for the new one."
- Se mantiene el modo sin conexión con la caché.
- Tests de `cloud.js` con `supabase.rpc` simulado: se pasan el perfil y el código, se mapean las filas, y `invalid_access` se trata como error de acceso.

### Documentación

- En README y MEMORY: cómo aplicar la migración, cómo poner o cambiar el código del grupo y cómo añadir perfiles.
- Recomendación para el código: tres o cuatro palabras, porque no hay límite de intentos.
- Pasos para comprobarlo a mano con la clave publishable:
  - `curl .../rest/v1/characters?select=*` tiene que devolver un error de permisos;
  - la RPC con un código incorrecto tiene que fallar;
  - con el código correcto tiene que funcionar.

## 2. El diálogo de carga pierde el archivo si falla el guardado

En `App.jsx`, `commitLoad` hace `setPending(slice(1))` antes de guardar. Si Supabase da error, el diálogo ya se ha cerrado y hay que volver a subir el JSON.

- El diálogo se queda abierto con el botón en estado "Saving…" (deshabilitado, y Cancel también) hasta que se guarda bien. Solo entonces se quita de la cola.
- Si falla, el error se muestra dentro del diálogo y se puede reintentar.
- Si el error es de clave duplicada (código `23505`, que sale si el proyecto aún tiene la restricción `unique (profile, foundry_id)`), el mensaje tiene que ser entendible y no el texto en bruto de Postgres.
- Test en `versions.test.jsx`: con un guardado que falla, el diálogo sigue abierto y muestra el error.

## 3. Imágenes rotas de los objetos

En `Icons.jsx` (alrededor de la línea 140), `<img className="item-img">` no tiene `onError`. Si cdn.5e.tools no carga (sin conexión, un bloqueador o hotlink), sale el icono de imagen rota del navegador; pasa por ejemplo en el Warhammer de Braum.

- Si la imagen falla, se muestra el icono SVG genérico del tipo de objeto. Guarda el fallo en un estado para que no vuelva a intentarlo en cada render.
- Haz lo mismo con cualquier otro `<img>` de URL externa.

## 4. "Constitution" sale cortada en las salvaciones

En escritorio, a 1440 px, la columna de salvaciones muestra "Constituti…". Arréglalo con una de estas dos opciones:

- usar la abreviatura (STR, DEX, CON...) en esa lista, con el nombre completo en `title` y `aria-label`;
- ajustar la rejilla para que quepa el nombre completo.

Comprueba que no se corta nada entre 1024 y 1600 px.

## 5. Barra superior en móviles estrechos

A 360 px, con los botones de renombrar, borrar, cargar y ajustes, el selector se queda en "Brau…" y no se lee qué ficha está seleccionada.

- Por debajo de unos 480 px, el selector ocupa una segunda fila a todo el ancho, con los botones de lápiz y papelera a su lado. Alternativa: llevar renombrar y borrar al menú de ajustes solo en móvil.
- No puede haber scroll horizontal a 320 px.

## 6. El aviso tapa los botones flotantes en móvil

El toast ("Loaded …") se superpone al botón de notas y al de dados en la esquina inferior derecha. En móvil, colócalo encima de los botones flotantes o a la izquierda, dejando libre su zona.

## 7. Copia de la rama de estilo

Sube la rama local `estilo-high-fantasy` a GitHub (`git push -u origin estilo-high-fantasy`) para que no se pierda, y quítalo de los pendientes de MEMORY.md.

## Al terminar

Resume qué has cambiado en cada punto y dime exactamente qué SQL tengo que ejecutar en Supabase y en qué orden.

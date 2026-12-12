# Character Codex

Visor de solo lectura para fichas de personaje de **Foundry VTT** (sistema **dnd5e**, reglas 2024). Sirve para consultar la ficha cuando el servidor de Foundry está apagado, sobre todo desde el móvil.

La web carga el `.json` que exporta Foundry y calcula los valores derivados igual que el sistema dnd5e: modificadores, CA, PG máximos, salvaciones, habilidades, ataques, conjuros, usos, carga…

- 100 % estática, sin backend. Se despliega en Vercel.
- Las fichas se guardan en tu navegador o, si se configura Supabase, en tu cuenta.
- No modifica nada en Foundry.

## Cómo exportar una ficha desde Foundry

1. Abre tu mundo en Foundry.
2. En la barra lateral, pestaña **Actores**, haz clic derecho sobre tu personaje.
3. Elige **Export Data**. Se descargará un archivo `fvtt-Actor-....json`.
4. En la web, arrastra ese archivo a la página o pulsa **Load**.

Puedes cargar varias fichas y cambiar entre ellas con el selector de arriba. Si vuelves a cargar el mismo personaje, se sustituye por la versión nueva. La fecha de exportación aparece bajo el nombre; si tiene más de dos semanas se marca como posiblemente desactualizada.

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
- **Sticky notes**: el botón con forma de nota (encima del de dados) crea notas libres y listas de tareas. Se arrastran por la cinta y se pegan en **cualquier parte de la ficha**: sobre las características, junto a los PG, en los márgenes… Cada nota se ancla a la sección donde la sueltas, así sigue en su sitio aunque abras la ficha en el móvil. Se pueden doblar para que no tapen, cambiar de color, ocultar todas o tirarlas a la papelera.

## Cuentas y base de datos (Supabase)

Sin configurar nada, la web guarda las fichas y las notas en el navegador. Si conectas un proyecto de [Supabase](https://supabase.com) (el plan gratuito sobra), cada jugador puede entrar con su email y tener sus fichas, retratos, estados simulados y notas en cualquier dispositivo.

- **Acceso**: email y contraseña, sin enviar ningún correo (así no hay límite de envíos).
- **Privacidad**: cada usuario solo ve y edita lo suyo. Lo garantizan las reglas de seguridad (RLS) de la base de datos, no solo la web.
- **Invitación**: al crear la cuenta se pide el código de grupo que reparte el DM. Sin él, una cuenta nueva no puede leer ni guardar nada.

### Puesta en marcha (una vez)

1. Crea un proyecto en [supabase.com](https://supabase.com) (región Europa, por ejemplo `eu-west`).
2. **SQL Editor → New query**: pega el contenido de [`supabase/schema.sql`](supabase/schema.sql). **Cambia el código de invitación** de la última línea por uno largo y difícil de adivinar, y pulsa **Run**.
3. **Authentication → Sign In / Providers → Email**: desactiva **Confirm email**. Así no se envía ningún correo al registrarse.
4. **Project Settings → API**: copia la *Project URL* y la clave *anon public*.
5. En **Vercel → Project → Settings → Environment Variables** añade:
   - `VITE_SUPABASE_URL` = la Project URL
   - `VITE_SUPABASE_ANON_KEY` = la clave anon public

   y vuelve a desplegar. Para desarrollo local, copia `.env.example` como `.env.local` con los mismos valores.

La clave *anon* es pública por diseño (va en el navegador). Lo que protege los datos son las reglas RLS del esquema. **Nunca** pongas la clave `service_role` en la web.

### Para los jugadores

Con Supabase configurado, la web abre con una pantalla de inicio. También se puede seguir sin cuenta (todo queda en ese dispositivo).

1. **Create account**: email, una contraseña de al menos 8 caracteres y el código de invitación del grupo.
2. Carga tu `.json` de Foundry. Si ya tenías fichas guardadas en ese navegador, **Account → Move … to my account** las sube con su retrato y sus notas.

### Si alguien olvida su contraseña

Sin correo no hay "recuperar contraseña". El DM la cambia desde **SQL Editor**:

```sql
update auth.users
set encrypted_password = crypt('contraseña-nueva', gen_salt('bf'))
where email = 'email@del-jugador.com';
```

### Cambiar el código de invitación

```sql
update public.app_config set value = 'NUEVO-CODIGO' where key = 'invite_code';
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
| Zatanna Misdirection | Texto manuscrito de las sticky notes |

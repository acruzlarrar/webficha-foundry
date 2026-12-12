# Grimorio de fichas

Visor de solo lectura para fichas de personaje de **Foundry VTT** (sistema **dnd5e**, reglas 2024). Sirve para consultar la ficha cuando el servidor de Foundry está apagado, sobre todo desde el móvil.

La web carga el `.json` que exporta Foundry y calcula los valores derivados igual que el sistema dnd5e: modificadores, CA, PG máximos, salvaciones, habilidades, ataques, conjuros, usos, carga…

- 100 % estática, sin backend. Se despliega en Vercel.
- Las fichas que subes se guardan solo en tu navegador (`localStorage`).
- No modifica nada en Foundry.

## Cómo exportar una ficha desde Foundry

1. Abre tu mundo en Foundry.
2. En la barra lateral, pestaña **Actores**, haz clic derecho sobre tu personaje.
3. Elige **Export Data**. Se descargará un archivo `fvtt-Actor-....json`.
4. En la web, arrastra ese archivo a la página o pulsa **Cargar**.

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

Si un jugador sube una versión más reciente de una ficha precargada, ve la suya; desde **Ajustes → Volver a la versión del grupo** puede descartarla.

## Funciones

- Ficha completa: características, salvaciones, habilidades (competencia, pericia, ventaja y desventaja), pasivas, CA, iniciativa, velocidad, PG, dados de golpe, salvaciones contra muerte, sentidos, resistencias, idiomas y competencias.
- Pestañas de Ataques, Rasgos, Conjuros, Inventario y Biografía, con buscador. En el móvil se puede cambiar de pestaña deslizando el dedo.
- Al pulsar cualquier rasgo, objeto o conjuro se abre su descripción, limpia de la sintaxis de Foundry y de 5etools.
- **Simular estado**: interruptores para efectos desactivados (Furia, Defensa sin armadura…). Recalculan la ficha sin tocar el archivo.
- **Crítico de la casa**: junto al daño se muestra el crítico (dados + mitad del máximo de los dados + modificadores). Se desactiva en Ajustes.
- Retrato propio: pulsa el retrato para subir una imagen. Se guarda redimensionada en el navegador.
- Tema claro, oscuro o automático.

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

# Proyecto: visor offline de fichas de Foundry VTT (D&D 5e 2024)

## Objetivo

Web de solo lectura para ver la ficha de personaje cuando el servidor de Foundry está cerrado. El usuario carga el `.json` que sale de **Export Data** en Foundry (actor tipo `character`, sistema `dnd5e`) y la web lo muestra como una ficha de personaje completa, con los valores calculados igual que los muestra Foundry.

Contexto técnico del mundo:
- Foundry VTT v14 (`coreVersion` 14.364), sistema dnd5e 5.3.x, reglas 2024.
- Muchos objetos vienen importados con Plutonium (5etools), así que las descripciones traen etiquetas de 5etools además de los enrichers propios de Foundry.

El JSON de ejemplo está en `fixtures/braum.json`. Léelo entero antes de empezar.

## Stack

- React + Vite, JavaScript (JSX)
- CSS propio (sin framework de componentes)
- Vitest para tests
- DOMPurify para sanear el HTML de las descripciones
- Despliegue en Vercel, como web 100 % estática y sin backend

## Requisito clave: el JSON NO trae los valores derivados

Foundry calcula en tiempo de ejecución los modificadores, la CA, los PG máximos, las salvaciones, etc. En el JSON solo están los datos base. Hay que replicar el `prepareData` de dnd5e con **funciones puras y testeadas**, separadas de la UI.

### Arquitectura

```
src/
  lib/foundry/
    normalize.js     // valida el JSON y lo pasa a una estructura interna limpia
    formula.js       // resuelve fórmulas tipo "@prof", "@scale.barbarian.rages", "max(0, @abilities.str.mod - @mod)"
    effects.js       // aplica los Active Effects
    derive.js        // calcula todos los valores derivados (pipeline de abajo)
    enrichers.js     // limpia la sintaxis de Foundry/5etools del HTML
    labels.js        // etiquetas en castellano (habilidades, tipos de daño, idiomas, propiedades...)
  components/        // UI
  __tests__/
fixtures/braum.json
```

`derive(actorJson, { activeToggles })` devuelve un objeto `sheet` con todo lo que necesita la UI. La UI nunca calcula nada.

### formula.js

- Sustituye las referencias por números: `@prof`, `@mod` (el modificador de la característica en contexto), `@abilities.X.mod`, `@abilities.X.value`, `@scale.<clase>.<id>`, `@classes.<clase>.levels`, `@details.level`, `@item.level`.
- Evalúa la expresión resultante con un **parser propio y seguro**. Nada de `eval` ni `new Function`. Soporta solo números, `+ - * /`, paréntesis y `floor ceil round min max abs`.
- Una cadena vacía cuenta como 0. Si una fórmula no se puede resolver, devuelve `null` y la UI muestra "—"; nunca debe romper la página.

### effects.js — qué efectos se aplican

- Se aplican los efectos de `actor.effects` y los de `items[].effects` que tengan `transfer: true`.
- Se ignora todo efecto con `disabled: true`. Ejemplos en Braum: Rage, Unarmored Defense y Bardic Inspiration están desactivados. Primal Knowledge tiene `transfer: false`, así que tampoco se aplica.
- Cada cambio tiene `key`, `value` y un tipo. En v14 el tipo llega como `type` en texto (`"add"`, `"override"`, `"upgrade"`, `"downgrade"`, `"multiply"`). En versiones antiguas llega como `mode` numérico (0 custom, 1 multiply, 2 add, 3 downgrade, 4 upgrade, 5 override). Hay que soportar los dos formatos.
- `add` sobre un array (p. ej. `system.traits.dr.value`) añade el elemento. `add` sobre un string de bonus (p. ej. `system.bonuses.mwak.damage`) concatena la fórmula.
- Las claves que hay que soportar como mínimo: `system.attributes.hp.bonuses.level`, `system.attributes.hp.bonuses.overall`, `system.attributes.movement.*`, `system.attributes.senses.*`, `system.attributes.ac.calc`, `system.attributes.ac.bonus`, `system.abilities.X.(check|save).roll.mode`, `system.skills.X.bonuses.check`, `system.bonuses.*`, `system.traits.(dr|di|dv|ci).value`.
- **Toggles de UI.** Algunos efectos desactivados se pueden activar a mano desde la ficha para "simular" un estado; con Braum, el de Rage. Solo cambian la vista, no se guarda nada en el JSON.

### derive.js — pipeline (mismo orden que dnd5e)

1. **Nivel y competencia.** El nivel es la suma de `system.levels` de los items `type: "class"`. Bonificador de competencia = `2 + floor((nivel - 1) / 4)`.
2. **Scale values.** Para cada advancement `ScaleValue` de las clases y subclases, se toma el valor del escalón más alto que sea ≤ al nivel de esa clase. El id es `configuration.identifier`; si está vacío, se usa el slug del `title` (`"Rages"` → `rages`, `"Brutal Strike"` → `brutal-strike`). La ruta queda como `@scale.<identifier de la clase>.<id>`.
3. **Especie.** Si `attributes.movement.walk` o los sentidos del actor vienen a null, se toman del item `type: "race"` (`system.movement`, `system.senses`).
4. **Active Effects.** Se aplican los efectos (ver arriba) más los toggles activos.
5. **Características.** Mod = `floor((valor - 10) / 2)`. El valor del JSON ya es el final: los ASI de las dotes (como el +1 FUE de Great Weapon Master) ya están aplicados, **no hay que volver a sumarlos**.
6. **Salvaciones.** Mod + competencia si `proficient` = 1. Se suman `bonuses.save` de la característica y `system.bonuses.abilities.save`. Hay que mostrar ventaja o desventaja según `save.roll.mode` (1 = ventaja, -1 = desventaja).
7. **Habilidades.**
   - Se usa `skills.X.ability` del JSON, **no** la característica por defecto: Braum hace Intimidación con FUE.
   - Total = mod + `floor(prof × value)` (value puede ser 0 / 0.5 / 1 / 2) + los bonus resueltos.
   - Pasiva = 10 + total, con +5 si hay ventaja y -5 si hay desventaja.
   - Una armadura equipada con la propiedad `stealthDisadvantage` da desventaja en Sigilo.
   - La competencia se lee de `skills.X.value`, nunca de los advancements del trasfondo o la clase.
8. **PG máximos.**
   - Si `hp.max` no es null, ese valor manda.
   - Si es null, para cada clase se recorre el advancement `HitPoints`: `"max"` = caras del dado, `"avg"` = `caras / 2 + 1`, un número = ese número.
   - A eso se suma `mod CON × nivel`, `hp.bonuses.level × nivel` y `hp.bonuses.overall`.
   - Los dados de golpe son los de cada clase (`hd.denomination`, `levels - hd.spent`).
9. **CA**, según `attributes.ac.calc`:
   - `flat`: el valor de `ac.flat`.
   - `default`: si hay armadura equipada (`type: "equipment"`, `system.type.value` light / medium / heavy), ligera = base + DES; media = base + min(DES, `armor.dex` ?? 2); pesada = base. Sin armadura = 10 + DES.
   - `unarmoredBarb`: 10 + DES + CON. `unarmoredMonk`: 10 + DES + SAB. `natural`: `ac.flat`. `custom`: la fórmula de `ac.formula`.
   - Siempre se suma el escudo equipado (`system.type.value === "shield"`), el `magicalBonus` de la armadura y el escudo, y `ac.bonus`.
   - Ojo: las armas también traen `armor.value`; solo cuentan items `equipment`.
10. **Iniciativa.** Mod DES (o `init.ability`) + `init.bonus` resuelto, y + competencia si tiene la dote Alert (identifier `alert`). Mostrar ventaja si `init.roll.mode` = 1.
11. **Ataques.** Para cada item `type: "weapon"`:
    - **Competencia:** si `system.proficient` es null, se deduce. Es competente si la categoría (`simpleM`/`simpleR` → `sim`, `martialM`/`martialR` → `mar`) o el `baseItem` está en `traits.weaponProf.value`.
    - **Característica:** se usa la de la actividad `attack.ability` si viene rellena. Si no: arma a distancia → DES; propiedad `fin` → la mayor entre FUE y DES; en el resto de casos → FUE.
    - **Ataque** = mod + prof (si es competente) + `magicalBonus` + `attack.bonus` + `system.bonuses.(mwak|rwak).attack`.
    - **Daño:** `damage.base` (`number`d`denomination`; si `custom.enabled`, la fórmula custom), sumando mod + `magicalBonus` + `base.bonus` resuelto + `system.bonuses.(mwak|rwak).damage`.
    - **Versátil:** si el arma tiene la propiedad `ver` pero `versatile.denomination` es null, se usa el dado un paso mayor (d8→d10, d10→d12).
    - **Maestría:** se muestra el nombre si `system.mastery` tiene valor.
12. **Crítico (regla de la casa).** Junto a cada daño, mostrar también el daño crítico según la regla de mesa: los dados normales + la mitad del máximo total de los dados + los modificadores. Ejemplo: 1d12+6 → crítico 1d12+12. Debe poder desactivarse con un ajuste en la configuración.
13. **Conjuros.** Items `type: "spell"`, agrupados por nivel y por `method` (`atwill`, `innate`, `pact`, `spell`...). La característica sale de `system.ability` del conjuro o de `spellcasting.ability` de la clase. CD = 8 + prof + mod; ataque = prof + mod. Espacios: `system.spells.spellN.value` como disponibles; el máximo se calcula por la progresión de la clase (`spellcasting.progression`: full, half, third, pact) con las tablas estándar.
14. **Usos limitados.** Para items con `uses.max`: max = fórmula resuelta y restantes = max - `spent`. La recuperación sale de `uses.recovery[].period` (`sr`, `lr`, `day`...).
15. **Carga.** Peso total = Σ `quantity × weight.value`. Capacidad = FUE × 15 (Mediano).

### enrichers.js — limpieza de descripciones

| Entrada | Salida |
|---|---|
| `@UUID[...]{Etiqueta}` | Etiqueta (si no tiene etiqueta, la última parte del UUID) |
| `@variantrule[Hit Points\|XPHB\|Hit Point]`, `@item[...]`, `@feat[...]`, `@action[...]`, `@status[...]`, `@itemProperty[...]` | tercer segmento si existe, si no el primero |
| `&Reference[condition=Poisoned]{X}` o `&amp;Reference[...]` | X, o el valor tras `=` |
| `[[/damage 1d4 type=piercing]]` | "1d4 perforante" |
| `[[/save ability=con dc=10]]` | "salvación de CON CD 10" |
| `[[/r 1d6]]`, `[[1d6]]` | "1d6" |

- Los `<a href>` externos de 5etools se quedan solo como texto.
- Las `<img>` con rutas relativas (p. ej. `FotosJugadores/...`) se eliminan o se sustituyen por un placeholder.
- Todo pasa por DOMPurify.

### Imágenes

- Solo cargan las URL absolutas (`https://cdn.5e.tools/...`). Las rutas `icons/...`, `modules/...` y `FotosJugadores/...` apuntan al servidor de Foundry y no funcionan con el server cerrado.
- Para esas rutas: icono genérico por tipo de item (arma, armadura, consumible, dote, conjuro, botín) hecho con SVG propio.
- **Retrato:** el usuario puede subir una imagen que se guarda en `localStorage` (redimensionada a unos 400 px para no reventar la cuota). Si no hay, se muestra un placeholder con la inicial.

## Funcionalidades

1. **Carga de fichas.**
   - Por arrastrar y soltar o con selector de archivo. Se valida que sea un actor `character` de `dnd5e`; si no, mensaje de error claro.
   - Las fichas se guardan en `localStorage`, con clave `_stats.exportSource.uuid` (o el `_id`). Se pueden tener varias guardadas, con selector de personaje y opción de borrar.
   - Además, carga automática de fichas precargadas desde `public/characters/index.json` (array de rutas). Así el DM puede subir las de todo el grupo al repo y los jugadores no tienen que exportar nada.
   - Se muestra la fecha de la exportación (`_stats.modifiedTime`) para saber si la ficha está desactualizada.
2. **Ficha.** Estructura tipo hoja de D&D:
   - Cabecera: retrato, nombre, especie, clase / subclase y nivel, trasfondo, PX.
   - Bloque de combate: CA, iniciativa, velocidad, PG actuales/máx/temporales, dados de golpe, competencia, salvaciones contra muerte.
   - Características con modificador; salvaciones; habilidades con indicador de competencia o pericia y de ventaja/desventaja; pasivas (Percepción, Perspicacia, Investigación).
   - Sentidos, resistencias / inmunidades / vulnerabilidades, idiomas y competencias (armas, armaduras, herramientas).
   - Pestañas:
     - Ataques: armas equipadas arriba y el resto debajo.
     - Rasgos: agrupados por especie, clase, subclase y dotes, con usos restantes.
     - Conjuros.
     - Inventario: agrupado por tipo, con cantidad, peso, si está equipado o sintonizado, monedas y carga.
     - Biografía.
   - Al hacer clic en cualquier rasgo, objeto o conjuro se abre un panel con la descripción limpia.
3. **Toggles de estado.** Interruptores para efectos desactivados relevantes (Furia, etc.). Al activarlos se recalcula todo.
4. **Responsive.** Tiene que verse bien en el móvil, que es donde se va a consultar casi siempre.

Fuera de alcance por ahora: editar la ficha, tirar dados, sincronizar con Foundry.

## Valores esperados para `fixtures/braum.json`

Escribe tests en `src/__tests__/derive.test.js` que comprueben **todos** estos valores. Si alguno no cuadra, revisa la lógica; no cambies el test sin decírmelo.

- **Datos generales.** Bárbaro 6 (Path of the Battlerager), Dwarf, trasfondo Farmer. Nivel 6, competencia +3, PX 14000.
- **Características.** FUE 18 (+4), DES 14 (+2), CON 16 (+3), INT 8 (-1), SAB 8 (-1), CAR 10 (+0).
- **Salvaciones.** FUE +7 (competente), DES +2 (con ventaja, por Danger Sense), CON +6 (competente), INT -1, SAB -1, CAR +0.
- **Habilidades.**
  - Competentes: Acrobacias +5, Atletismo +7, Intimidación +7 (usa FUE), Percepción +2, Interpretación +3, Juego de manos +5.
  - Sigilo +2 con desventaja (por la armadura). Trato con animales -1, Naturaleza -1 (sin competencia aunque el trasfondo la conceda). El resto, según su modificador.
  - Percepción pasiva 12.
- **Combate.**
  - CA 17 (Spiked Armor Ramstone: armadura media 15 + DES 2; Unarmored Defense está desactivado).
  - Iniciativa +2.
  - Velocidad 40 ft (30 de la especie + 10 de Fast Movement). Visión en la oscuridad 120 ft.
  - PG máx 83: d12 → 12 + 5×7 = 47, + CON 3×6 = 18, + (Tough 2 + Dwarven Toughness 1)×6 = 18. PG actuales 83. Dados de golpe 6d12.
  - Resistencias: veneno.
- **Usos.** Rage 4/4 (escala de Rages a nivel 6); Rage Damage +2; Stonecunning 3/3.
- **Ataques.**
  - Greataxe +2: +9, 1d12+6 cortante (crítico de la casa: 1d12+12).
  - Warhammer: +7, 1d8+4 contundente (versátil 1d10+4), maestría Push.
  - Dûrmangar: +7, 1d8+4 cortante (versátil 1d10+4); no tiene `magicalBonus`.
  - Unarmed Strike: +7, 5 contundente.
  - spiked armor ramnstone: +7, 1d6+4 perforante.
- **Conjuro.** Create or Destroy alcohol: a voluntad (atwill), característica CON, CD 14, 1 uso por descanso largo.
- **Inventario.** 100 po; peso total 121.1 lb, capacidad 270 lb.
- **Con el toggle de Rage activado.** Daño cuerpo a cuerpo +2 (Greataxe +2 → 1d12+8), resistencia a contundente, perforante y cortante, y ventaja en pruebas y salvaciones de FUE.

## Diseño

- Estética de ficha de manual de rol: tonos pergamino, granate y oro, títulos con tipografía con serifa. Modo oscuro opcional.
- Que no parezca una plantilla genérica hecha con IA: nada de gradientes morados, glassmorphism ni emojis.
- Jerarquía clara: los números importantes (CA, PG, mods) grandes y legibles de un vistazo.
- Interfaz en castellano. Los nombres de items, rasgos y conjuros se dejan tal y como vienen en el JSON.

## Forma de trabajar

1. Lee el JSON y este documento. Si algo de la estructura no cuadra con lo descrito, dímelo antes de programar.
2. **Fase 1:** scaffold con Vite, `normalize` + `formula` + `effects` + `derive` + `enrichers`, y los tests con Braum en verde. **Para aquí y enséñame el resumen de los tests.**
3. **Fase 2:** UI de la ficha completa con Braum cargado por defecto.
4. **Fase 3:** carga de archivos, `localStorage`, multipersonaje, fichas precargadas, retrato y toggles.
5. **Fase 4:** pulido responsive, modo oscuro, README con instrucciones (cómo exportar desde Foundry y cómo añadir fichas a `public/characters`) y despliegue en Vercel.

Código limpio y con pocos comentarios (solo donde la lógica de dnd5e no sea obvia). Commits pequeños por fase.

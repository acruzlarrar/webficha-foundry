// Máquina de estados del ritual del taller 3D. Pura (sin Three.js ni React): la escena solo la sigue.
//
// step(ritual, evento, ctx) → { ritual, actions, rejected }
//   - `actions` son las acciones de la lógica que ya existen (las mismas que usa la pestaña 2D):
//       { type: 'createProject', data }                      → store.createProject(data)
//       { type: 'updateProject', id, patch }                 → store.updateProject(id, patch)
//                                                             (id === CREATED: el proyecto recién creado)
//       { type: 'applyTimeskip', allocation, total }         → store.applyTimeskip(allocation)
//       { type: 'openTimeskip' }                              → el diálogo de reparto de días
//       { type: 'openExport', project }                       → el diálogo de Export to Foundry
//       { type: 'markClosed', id }                            → solo interfaz: ya se hizo su ritual de cierre
//   - `rejected` (texto) cuando el evento no vale en ese estado o no pasa la validación: el estado no cambia
//     y el objeto vuelve a su sitio.
// Lo continuo (mantener pulsado, el anillo que se llena o se vacía) lo lleva la escena; aquí solo llega el final.

import { projectCost, validateProject, toProject, progress } from './projects.js';
import { categoryByKey, rarityByKey } from './rules.js';
import { emptyDraft, guessCategory, suggestProjectName } from './draft.js';

export const STATES = {
  IDLE: 'idle', // banco vacío
  PLACED: 'placed', // objeto en el soporte; falta el texto del encantamiento
  DRY: 'inscribe.dry', // pergamino a la vista; la pluma está seca
  WET: 'inscribe.wet', // pluma mojada: se escribe manteniendo pulsado
  COMPONENTS: 'components', // escrito: gemas al círculo, monedas al cuenco y, al final, pergamino sobre el objeto
  CHANNEL: 'channel', // pergamino sobre el objeto: canalizar hasta llenar el anillo de runas
  TIMESKIP: 'timeskip', // reloj de arena girado: reparto de días abierto
  CLOSING: 'closing', // proyecto terminado en el soporte: trazar la runa
  FINISHED: 'finished', // runa encendida: falta sellarlo en el pergamino para el export
};

/** Id del proyecto recién creado por la acción anterior (lo resuelve quien ejecuta las acciones). */
export const CREATED = 'created';

const START_STATES = [STATES.PLACED, STATES.DRY, STATES.WET, STATES.COMPONENTS];
// Campos del borrador que se eligen en la página del libro (no tienen gesto propio)
const DETAIL_FIELDS = ['name', 'category', 'rarity', 'helpers', 'consumable', 'attunement', 'requiredSpell', 'notes'];

export function createRitual() {
  return { state: STATES.IDLE, draft: emptyDraft(), nameTouched: false, paid: false, project: null };
}

/** Coste del borrador actual (días y oro), con las mismas reglas que el diálogo 2D. */
export const ritualCost = (ritual) => projectCost(ritual.draft);

/** Texto que se escribe en el pergamino: el efecto o, si no hay (solo propiedades menores), sus nombres. */
export function inscriptionText(draft) {
  const effect = String(draft.effect ?? '').trim();
  if (effect) return effect;
  const minors = (draft.minorProperties ?? []).map((m) => m.name);
  return minors.length ? minors.join(' · ') : String(draft.name ?? '').trim();
}

/** ¿Está listo un proyecto para el ritual de cierre? (ha llegado a sus días y no se ha cerrado aún) */
export function readyToClose(project, closedIds = []) {
  return !!project && project.status !== 'abandoned' && progress(project).complete && !closedIds.includes(project.id);
}

const ok = (ritual, actions = []) => ({ ritual, actions, rejected: null });
const no = (ritual, reason) => ({ ritual, actions: [], rejected: reason });

function withDraft(ritual, patch, formulas) {
  const draft = { ...ritual.draft, ...patch };
  if (!ritual.nameTouched) draft.name = suggestProjectName(draft, formulas);
  return { ...ritual, draft };
}

/**
 * @param {object} ritual estado actual (createRitual)
 * @param {{ type: string, [k: string]: any }} event
 * @param {{ characterId?: string|null, knownSpells?: string[], formulas?: object[], activeCount?: number, closedIds?: string[] }} ctx
 */
export function step(ritual, event, ctx = {}) {
  const { formulas = [] } = ctx;
  const s = ritual.state;

  switch (event.type) {
    // ---- Ritual de inicio --------------------------------------------------------------------------------
    case 'PLACE_ITEM': {
      if (s !== STATES.IDLE && s !== STATES.PLACED) return no(ritual, 'Finish or cancel the current enchantment first.');
      const base = s === STATES.IDLE ? { ...createRitual() } : ritual;
      if (event.tattoo) return ok({ ...withDraft(base, { category: 'tattoo', baseItem: null, consumable: false }, formulas), state: STATES.PLACED });
      if (!event.item) return no(ritual, 'Choose an item from the shelf or the book.');
      const keep = base.draft.category && base.draft.category !== 'tattoo';
      const patch = { baseItem: event.item, category: keep ? base.draft.category : guessCategory(event.item) };
      return ok({ ...withDraft(base, patch, formulas), state: STATES.PLACED });
    }

    case 'SET_DETAILS': {
      if (!START_STATES.includes(s)) return no(ritual, 'Place an item on the stand first.');
      const patch = Object.fromEntries(Object.entries(event.patch ?? {}).filter(([k]) => DETAIL_FIELDS.includes(k)));
      const touched = ritual.nameTouched || 'name' in patch;
      const next = { ...ritual, nameTouched: touched, draft: { ...ritual.draft, ...patch } };
      if (!touched) next.draft.name = suggestProjectName(next.draft, formulas);
      return ok(next);
    }

    case 'OPEN_FORMULA':
    case 'TYPE_EFFECT': {
      if (![STATES.PLACED, STATES.DRY, STATES.WET].includes(s)) return no(ritual, s === STATES.IDLE ? 'Place an item on the stand first.' : 'The scroll is already written.');
      let patch;
      if (event.type === 'OPEN_FORMULA') {
        const formula = event.formula ?? formulas.find((f) => f.id === event.id);
        if (!formula) return no(ritual, 'That formula is not in the book.');
        patch = { formulaId: formula.id, effect: formula.description ?? ritual.draft.effect };
        if (formula.rarity && rarityByKey(formula.rarity)) patch.rarity = formula.rarity;
      } else {
        patch = { formulaId: null, effect: String(event.text ?? '') };
      }
      const next = withDraft(ritual, patch, formulas);
      if (!inscriptionText(next.draft)) return no(ritual, 'Write what the enchantment does.');
      // Cambiar el texto no seca la pluma si ya estaba mojada
      return ok({ ...next, state: s === STATES.WET ? STATES.WET : STATES.DRY });
    }

    case 'DIP_QUILL':
      if (s !== STATES.DRY) return no(ritual, s === STATES.WET ? 'The quill is already inked.' : 'Open a formula first.');
      return ok({ ...ritual, state: STATES.WET });

    case 'WRITE_DONE':
      if (s !== STATES.WET) return no(ritual, 'Dip the quill in the ink first.');
      return ok({ ...ritual, state: STATES.COMPONENTS });

    case 'ADD_MINOR': {
      if (!START_STATES.includes(s)) return no(ritual, 'Place an item on the stand first.');
      const prop = event.prop;
      if (!prop?.id) return no(ritual, 'That is not a minor property.');
      if (ritual.draft.minorProperties.some((m) => m.id === prop.id)) return no(ritual, `${prop.name} is already in the circle.`);
      return ok(withDraft(ritual, { minorProperties: [...ritual.draft.minorProperties, prop] }, formulas));
    }

    case 'REMOVE_MINOR':
      if (!START_STATES.includes(s)) return no(ritual, 'Nothing to remove.');
      return ok(withDraft(ritual, { minorProperties: ritual.draft.minorProperties.filter((m) => m.id !== event.id) }, formulas));

    case 'PAY_GOLD':
      if (!START_STATES.includes(s)) return no(ritual, 'Place an item on the stand first.');
      if (ritual.paid) return no(ritual, 'The gold is already in the bowl.');
      return ok({ ...ritual, paid: true });

    case 'SCROLL_ON_ITEM': {
      if (s !== STATES.COMPONENTS) return no(ritual, s === STATES.WET || s === STATES.DRY ? 'Write the scroll first.' : 'There is no written scroll yet.');
      const draft = { ...ritual.draft, characterId: ritual.draft.characterId ?? ctx.characterId ?? null };
      const { errors } = validateProject(draft, { knownSpells: ctx.knownSpells ?? [] });
      if (errors.length) return no(ritual, errors[0]);
      return ok({ ...ritual, draft, state: STATES.CHANNEL });
    }

    case 'CHANNEL_FULL': {
      if (s !== STATES.CHANNEL) return no(ritual, 'Lay the written scroll on the item first.');
      const data = toProject(ritual.draft);
      // El oro va pagado entero si se echaron las monedas al cuenco (nunca más que el total)
      const patch = { status: 'in_progress', goldPaid: ritual.paid ? data.goldTotal : 0 };
      return ok(createRitual(), [
        { type: 'createProject', data },
        { type: 'updateProject', id: CREATED, patch },
      ]);
    }

    // ---- Tiempo ------------------------------------------------------------------------------------------
    case 'TURN_HOURGLASS':
      if (s !== STATES.IDLE) return no(ritual, 'Finish the ritual on the bench first.');
      if (!ctx.activeCount) return no(ritual, 'No project is waiting for work.');
      return ok({ ...ritual, state: STATES.TIMESKIP }, [{ type: 'openTimeskip' }]);

    case 'APPLY_SKIP': {
      if (s !== STATES.TIMESKIP) return no(ritual, 'Turn the hourglass first.');
      const allocation = event.allocation ?? {};
      return ok({ ...ritual, state: STATES.IDLE }, [{ type: 'applyTimeskip', allocation, total: event.total ?? null }]);
    }

    // ---- Ritual de cierre --------------------------------------------------------------------------------
    case 'PLACE_FINISHED':
      if (s !== STATES.IDLE) return no(ritual, 'Clear the bench first.');
      if (!readyToClose(event.project, ctx.closedIds)) return no(ritual, 'That project still needs work.');
      return ok({ ...createRitual(), state: STATES.CLOSING, project: event.project });

    case 'RUNE_TRACED':
    case 'HOLD_FULL': {
      if (s !== STATES.CLOSING) return no(ritual, 'Place a finished project on the stand first.');
      const project = ritual.project;
      const actions = [];
      // Normalmente ya está 'done' (el salto de tiempo lo marca); si no, lo mismo que "Mark as finished"
      if (project.status !== 'done') actions.push({ type: 'updateProject', id: project.id, patch: { status: 'done', daysDone: project.daysTotal } });
      actions.push({ type: 'markClosed', id: project.id });
      return ok({ ...ritual, state: STATES.FINISHED, project: { ...project, status: 'done', daysDone: project.daysTotal } }, actions);
    }

    case 'STAMP_SEAL':
      if (s !== STATES.FINISHED) return no(ritual, 'Trace the rune first.');
      return ok(createRitual(), [{ type: 'openExport', project: ritual.project }]);

    // ---- Salir -------------------------------------------------------------------------------------------
    case 'CANCEL':
      if (s === STATES.CHANNEL) return ok({ ...ritual, state: STATES.COMPONENTS });
      if (s === STATES.FINISHED) return ok(createRitual()); // ya está cerrado: el export queda en la estantería
      return ok(createRitual());

    default:
      return no(ritual, `Unknown step: ${event.type}`);
  }
}

/**
 * Qué toca ahora: la línea de ayuda de abajo y el evento del botón que hace ese paso sin gestos.
 * `button.event` es null cuando el paso necesita elegir algo (se hace en el libro).
 * `ctx.readyProject`: un proyecto terminado que espera su ritual de cierre (tiembla en la estantería).
 */
export function nextHint(ritual, ctx = {}) {
  const d = ritual.draft;
  switch (ritual.state) {
    case STATES.IDLE:
      if (ctx.readyProject)
        return {
          text: `${ctx.readyProject.name} trembles on the top shelf: bring it to the stand`,
          button: { label: 'Bring it down', event: { type: 'PLACE_FINISHED', project: ctx.readyProject } },
        };
      return { text: 'Bring an item from the shelf or the book to the stand', button: null };
    case STATES.PLACED:
      return { text: 'Open a formula in the book, or write the effect', button: null };
    case STATES.DRY:
      return { text: 'Dip the quill in the ink', button: { label: 'Dip the quill', event: { type: 'DIP_QUILL' } } };
    case STATES.WET:
      return { text: 'Hold on the scroll to write', button: { label: 'Write it', event: { type: 'WRITE_DONE' } } };
    case STATES.COMPONENTS: {
      const minorOnly = categoryByKey(d.category)?.rarity === false;
      if (minorOnly && !d.minorProperties.length) return { text: 'Place the gems in the circle', button: null };
      if (!ritual.paid) return { text: 'Place the gems in the circle, pour the gold in the bowl, then lay the scroll on the item', button: { label: 'Lay the scroll', event: { type: 'SCROLL_ON_ITEM' } } };
      return { text: 'Lay the scroll on the item', button: { label: 'Lay the scroll', event: { type: 'SCROLL_ON_ITEM' } } };
    }
    case STATES.CHANNEL:
      return { text: 'Hold on the item to channel', button: { label: 'Seal it', event: { type: 'CHANNEL_FULL' } } };
    case STATES.TIMESKIP:
      return { text: 'Share out the days', button: null };
    case STATES.CLOSING:
      return { text: 'Trace the rune on the circle', button: { label: 'Light the rune', event: { type: 'HOLD_FULL' } } };
    case STATES.FINISHED:
      return { text: 'Seal it in the scroll for Foundry', button: { label: 'Seal for Foundry', event: { type: 'STAMP_SEAL' } } };
    default:
      return { text: '', button: null };
  }
}

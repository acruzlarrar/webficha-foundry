// Proyectos del taller: coste, progreso, reparto de días de un salto de tiempo y validación.
import {
  HOURS_PER_DAY,
  CONSUMABLE_FACTOR,
  MAX_HELPERS,
  MINOR_PROPERTY,
  EXCLUDED_CATEGORIES,
  rarityByKey,
  categoryByKey,
} from './rules.js';

export const STATUSES = ['planned', 'in_progress', 'done', 'abandoned'];

const normalize = (s) =>
  String(s ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
    .toLowerCase();

/**
 * Días y oro de un proyecto. El oro no se reparte con los ayudantes; el tiempo (base + propiedades menores) sí.
 * Los días se redondean hacia arriba: un día empezado cuenta entero.
 */
export function projectCost({ rarity, category, consumable = false, helpers = 0, minorProperties = [] }) {
  const cat = categoryByKey(category);
  const tier = cat?.rarity === false ? null : rarityByKey(rarity);
  const factor = consumable ? CONSUMABLE_FACTOR : 1;
  const baseDays = tier ? tier.days * factor : 0;
  const baseGold = tier ? tier.gold * factor : 0;
  const minors = minorProperties.length;
  const minorDays = minors * MINOR_PROPERTY.days;
  const minorGold = minors * MINOR_PROPERTY.gold;
  const workers = 1 + Math.max(0, Math.floor(helpers));
  const workDays = baseDays + minorDays;
  const daysTotal = Math.ceil(workDays / workers);
  return {
    baseDays,
    baseGold,
    minorDays,
    minorGold,
    workDays,
    workers,
    daysTotal,
    hoursTotal: daysTotal * HOURS_PER_DAY,
    goldTotal: Math.round(baseGold + minorGold),
  };
}

/** Progreso de un proyecto guardado ({ daysDone, daysTotal }). */
export function progress({ daysDone = 0, daysTotal = 0 }) {
  const done = Math.min(daysDone, daysTotal);
  const remaining = Math.max(0, daysTotal - done);
  return { done, total: daysTotal, remaining, percent: daysTotal ? Math.round((done / daysTotal) * 100) : 0, complete: daysTotal > 0 && remaining === 0 };
}

/** ¿Admite días de trabajo? (no los terminados ni los abandonados) */
export const isActive = (p) => p.status !== 'done' && p.status !== 'abandoned' && progress(p).remaining > 0;

/**
 * Aplica un salto de tiempo. `allocation` es { [id]: días }. Ningún proyecto pasa de su total; lo que no cabe se devuelve.
 * Con `totalDays` (los días del salto), lo que queda sin repartir también cuenta como sobrante.
 * Devuelve { projects, applied: { [id]: días }, used, leftover, finished: [ids] }.
 */
export function applyTimeskip(projects, allocation, totalDays = null, now = Date.now()) {
  const applied = {};
  const finished = [];
  let asked = 0;
  const updated = projects.map((p) => {
    const want = Math.max(0, Math.floor(Number(allocation[p.id]) || 0));
    asked += want;
    if (!want || !isActive(p)) return p;
    const give = Math.min(want, progress(p).remaining);
    applied[p.id] = give;
    const daysDone = p.daysDone + give;
    const complete = daysDone >= p.daysTotal;
    if (complete) finished.push(p.id);
    return {
      ...p,
      daysDone,
      status: complete ? 'done' : 'in_progress',
      finishedAt: complete ? now : p.finishedAt ?? null,
    };
  });
  const used = Object.values(applied).reduce((a, b) => a + b, 0);
  const budget = totalDays == null ? asked : Math.max(0, Math.floor(totalDays));
  return { projects: updated, applied, used, leftover: Math.max(0, budget - used), finished };
}

/** Reparte `days` a partes iguales entre los proyectos activos; lo que no cabe en uno pasa a los demás. */
export function splitEvenly(projects, days) {
  const active = projects.filter(isActive);
  const out = Object.fromEntries(projects.map((p) => [p.id, 0]));
  let left = Math.max(0, Math.floor(days));
  let open = active.map((p) => ({ id: p.id, room: progress(p).remaining }));
  while (left > 0 && open.length) {
    const share = Math.max(1, Math.floor(left / open.length));
    for (const slot of open) {
      if (!left) break;
      const give = Math.min(share, slot.room - out[slot.id], left);
      out[slot.id] += give;
      left -= give;
    }
    open = open.filter((slot) => out[slot.id] < slot.room);
  }
  return out;
}

/** Todos los días a un proyecto (hasta su total). */
export function allToOne(projects, id, days) {
  const out = Object.fromEntries(projects.map((p) => [p.id, 0]));
  const target = projects.find((p) => p.id === id);
  if (target && isActive(target)) out[id] = Math.min(Math.max(0, Math.floor(days)), progress(target).remaining);
  return out;
}

/** ¿Está el conjuro en la lista? (sin distinguir mayúsculas ni tildes) */
export function knowsSpell(spellName, knownSpells = []) {
  const want = normalize(spellName);
  return !!want && knownSpells.some((s) => normalize(typeof s === 'string' ? s : s.name) === want);
}

/**
 * Valida un borrador de proyecto. Devuelve { errors, warnings } (listas de textos para la interfaz).
 * Los errores impiden guardarlo; los avisos no (p. ej. no conocer el conjuro que lanza el objeto).
 */
export function validateProject(draft, { knownSpells = [], maxHelpers = MAX_HELPERS } = {}) {
  const errors = [];
  const warnings = [];
  if (EXCLUDED_CATEGORIES.includes(draft.category)) errors.push("Enchanter's Supplies can't make potions or scrolls.");
  const cat = categoryByKey(draft.category);
  if (!cat && !EXCLUDED_CATEGORIES.includes(draft.category)) errors.push('Choose a category.');
  if (!String(draft.name ?? '').trim()) errors.push('Give the project a name.');
  if (cat && cat.base !== false && !draft.baseItem) errors.push('Choose the item to enchant from the inventory.');
  if (cat && cat.rarity !== false && !rarityByKey(draft.rarity)) errors.push('Choose a rarity.');
  if (cat?.rarity === false && !(draft.minorProperties ?? []).length) errors.push('Add at least one minor property.');
  const helpers = Number(draft.helpers ?? 0);
  if (!Number.isInteger(helpers) || helpers < 0) errors.push('Helpers must be a whole number.');
  else if (helpers > maxHelpers) errors.push(`At most ${maxHelpers} helper${maxHelpers === 1 ? '' : 's'}.`);
  if (draft.requiredSpell && !knowsSpell(draft.requiredSpell, knownSpells)) {
    warnings.push(`The enchanter must know ${draft.requiredSpell}, and it isn't on this sheet.`);
  }
  return { errors, warnings };
}

/** Borrador validado → proyecto listo para guardar (con días y oro calculados). */
export function toProject(draft) {
  const cost = projectCost(draft);
  return {
    name: draft.name.trim(),
    characterId: draft.characterId ?? null,
    baseItem: categoryByKey(draft.category)?.base === false ? null : draft.baseItem,
    category: draft.category,
    rarity: categoryByKey(draft.category)?.rarity === false ? null : draft.rarity,
    consumable: !!draft.consumable,
    helpers: Math.max(0, Math.floor(draft.helpers ?? 0)),
    minorProperties: draft.minorProperties ?? [],
    effect: draft.effect ?? '',
    requiredSpell: draft.requiredSpell ?? '',
    attunement: !!draft.attunement,
    daysTotal: cost.daysTotal,
    daysDone: 0,
    goldTotal: cost.goldTotal,
    goldPaid: 0,
    status: 'planned',
    notes: draft.notes ?? '',
    finishedAt: null,
  };
}

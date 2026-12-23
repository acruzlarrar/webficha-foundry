import { supabase } from './supabase.js';
import { storage } from './storage.js';

/**
 * Acceso a Supabase solo mediante funciones (RPC): las tablas están cerradas y cada llamada
 * lleva el perfil y el código del grupo (`auth = { id, code }`). Ver supabase/migrations/002_private_access.sql.
 */

/** El código del grupo o el perfil no son válidos (o el código ha cambiado). */
export class AccessError extends Error {
  constructor() {
    super('invalid_access');
    this.name = 'AccessError';
  }
}

export const isAccessError = (e) => e instanceof AccessError;

/** El perfil no tiene activada esa función (p. ej. la baraja). No echa al usuario: solo se oculta. */
export class FeatureError extends Error {
  constructor() {
    super('feature_denied');
    this.name = 'FeatureError';
  }
}

export const isFeatureError = (e) => e instanceof FeatureError;

const DUPLICATE_MESSAGE =
  'This profile still allows only one sheet per character. Choose "Replace", or ask your DM to run the latest database update.';

function fail(error) {
  if (!error) return;
  if (/invalid_access/.test(error.message ?? '')) throw new AccessError();
  if (/feature_denied/.test(error.message ?? '')) throw new FeatureError();
  if (/rate_limited/.test(error.message ?? '')) throw new Error('The oracle needs a rest: too many interpretations this hour.');
  if (error.code === '23505') throw new Error(DUPLICATE_MESSAGE);
  if (/not_found/.test(error.message ?? '')) throw new Error('That item no longer exists. Reload the page.');
  throw new Error(error.message);
}

async function call(fn, auth, args = {}) {
  const { data, error } = await supabase.rpc(fn, { p_profile: auth.id, p_code: auth.code, ...args });
  fail(error);
  return data;
}

const toEntry = (row) => ({
  id: row.id,
  rowId: row.id,
  foundryId: row.foundry_id,
  name: row.name,
  json: row.data,
  exportedAt: row.exported_at ? new Date(row.exported_at).getTime() : null,
  portrait: row.portrait,
  toggles: row.toggles ?? [],
  appearance: row.appearance ?? {},
  source: 'cloud',
});

const sheetArgs = ({ foundryId, name, json, exportedAt }) => ({
  p_foundry_id: foundryId,
  p_name: name,
  p_data: json,
  p_exported_at: exportedAt ? new Date(exportedAt).toISOString() : null,
});

/** Comprueba perfil + código. Lanza AccessError si no son válidos. */
export async function enter(id, code) {
  return !!(await call('enter', { id, code }));
}

/** Fichas de un perfil. Sin conexión devuelve la última copia guardada (pero nunca si falla el acceso). */
export async function listCharacters(auth) {
  try {
    const rows = await call('list_characters', auth);
    const entries = (rows ?? []).map(toEntry);
    storage.saveCloudCache(auth.id, entries);
    return { entries, offline: false };
  } catch (err) {
    if (isAccessError(err)) throw err;
    const cached = storage.cloudCache(auth.id);
    if (cached) return { entries: cached, offline: true };
    throw err;
  }
}

/** Guarda una ficha nueva; un mismo personaje puede tener varias (p. ej. una por sesión). */
export async function saveCharacter(auth, sheet, { portrait = null, toggles = [] } = {}) {
  return toEntry(await call('save_character', auth, { ...sheetArgs(sheet), p_portrait: portrait, p_toggles: toggles }));
}

/** Sustituye el JSON y el nombre de una ficha existente; conserva retrato, estados y notas. */
export async function replaceCharacter(auth, rowId, sheet) {
  return toEntry(await call('replace_character', auth, { p_id: rowId, ...sheetArgs(sheet) }));
}

/** Cambia nombre, retrato o estados. `portrait: null` quita el retrato. */
export async function updateCharacter(auth, rowId, patch) {
  await call('update_character', auth, {
    p_id: rowId,
    p_name: patch.name ?? null,
    p_portrait: patch.portrait ?? null,
    p_toggles: patch.toggles ?? null,
    p_clear_portrait: 'portrait' in patch && patch.portrait == null,
  });
}

export async function deleteCharacter(auth, rowId) {
  await call('delete_character', auth, { p_id: rowId });
}

export async function loadNotes(auth, rowId) {
  return (await call('load_notes', auth, { p_id: rowId })) ?? {};
}

export async function saveNotes(auth, rowId, notes) {
  await call('save_notes', auth, { p_id: rowId, p_data: notes });
}

/** Funciones extra activadas para el perfil, p. ej. ['tarot']. */
export async function myFeatures(auth) {
  return (await call('my_features', auth)) ?? [];
}

// ---------- Baraja de Muchas Cosas: historial de lecturas ----------

const toReading = (row) => ({
  id: row.id,
  createdAt: row.created_at ? Date.parse(row.created_at) : Date.now(),
  question: row.question,
  context: row.context ?? '',
  spread: row.spread,
  focus: row.focus,
  cards: row.cards ?? [],
  interpretation: row.interpretation ?? '',
  outcome: row.outcome ?? '',
});

export async function listReadings(auth) {
  return ((await call('list_readings', auth)) ?? []).map(toReading);
}

export async function saveReading(auth, reading) {
  return toReading(
    await call('save_reading', auth, {
      p_question: reading.question,
      p_context: reading.context ?? '',
      p_spread: reading.spread,
      p_focus: reading.focus,
      p_cards: reading.cards,
      p_interpretation: reading.interpretation ?? '',
      p_outcome: reading.outcome ?? '',
    }),
  );
}

export async function updateReadingOutcome(auth, id, outcome) {
  return toReading(await call('update_reading_outcome', auth, { p_id: id, p_outcome: outcome }));
}

export async function deleteReading(auth, id) {
  await call('delete_reading', auth, { p_id: id });
}

// ---------- Taller de encantamiento ----------

const toProject = (row) => ({
  id: row.id,
  characterId: row.character_id,
  name: row.name,
  baseItem: row.base_item,
  category: row.category,
  rarity: row.rarity,
  consumable: row.consumable,
  helpers: row.helpers,
  minorProperties: row.minor_properties ?? [],
  effect: row.effect ?? '',
  requiredSpell: row.required_spell ?? '',
  attunement: !!row.attunement,
  daysTotal: row.days_total,
  daysDone: row.days_done,
  goldTotal: row.gold_total,
  goldPaid: row.gold_paid,
  status: row.status,
  notes: row.notes ?? '',
  createdAt: row.created_at ? Date.parse(row.created_at) : null,
  updatedAt: row.updated_at ? Date.parse(row.updated_at) : null,
  finishedAt: row.finished_at ? Date.parse(row.finished_at) : null,
});

const PROJECT_COLUMNS = {
  characterId: 'character_id',
  name: 'name',
  baseItem: 'base_item',
  category: 'category',
  rarity: 'rarity',
  consumable: 'consumable',
  helpers: 'helpers',
  minorProperties: 'minor_properties',
  effect: 'effect',
  requiredSpell: 'required_spell',
  attunement: 'attunement',
  daysTotal: 'days_total',
  daysDone: 'days_done',
  goldTotal: 'gold_total',
  goldPaid: 'gold_paid',
  status: 'status',
  notes: 'notes',
};

/** Solo los campos presentes, con los nombres de la base de datos. */
const projectPatch = (p) =>
  Object.fromEntries(Object.entries(PROJECT_COLUMNS).filter(([k]) => k in p).map(([k, col]) => [col, p[k] ?? null]));

const toFormula = (row) => ({
  id: row.id,
  kind: row.kind,
  name: row.name,
  rarity: row.rarity,
  description: row.description ?? '',
  source: row.source ?? '',
  createdAt: row.created_at ? Date.parse(row.created_at) : null,
});

const formulaPatch = (f) =>
  Object.fromEntries(['kind', 'name', 'rarity', 'description', 'source'].filter((k) => k in f).map((k) => [k, f[k] ?? null]));

export async function listEnchantProjects(auth) {
  return ((await call('list_enchant_projects', auth)) ?? []).map(toProject);
}

export async function createEnchantProject(auth, project) {
  return toProject(await call('create_enchant_project', auth, { p_project: projectPatch(project) }));
}

export async function updateEnchantProject(auth, id, patch) {
  return toProject(await call('update_enchant_project', auth, { p_id: id, p_patch: projectPatch(patch) }));
}

export async function deleteEnchantProject(auth, id) {
  await call('delete_enchant_project', auth, { p_id: id });
}

/** Guarda un reparto de días ({ id: días }) de una vez y devuelve todos los proyectos actualizados. */
export async function applyTimeskipRemote(auth, allocation) {
  return ((await call('apply_timeskip', auth, { p_allocation: allocation })) ?? []).map(toProject);
}

export async function listEnchantFormulas(auth) {
  return ((await call('list_enchant_formulas', auth)) ?? []).map(toFormula);
}

export async function createEnchantFormula(auth, formula) {
  return toFormula(await call('create_enchant_formula', auth, { p_formula: formulaPatch(formula) }));
}

export async function updateEnchantFormula(auth, id, patch) {
  return toFormula(await call('update_enchant_formula', auth, { p_id: id, p_patch: formulaPatch(patch) }));
}

export async function deleteEnchantFormula(auth, id) {
  await call('delete_enchant_formula', auth, { p_id: id });
}

/** El tema visual de una ficha: { skin, variant, dice }. */
export async function updateAppearance(auth, rowId, appearance) {
  return toEntry(await call('update_appearance', auth, { p_id: rowId, p_appearance: appearance ?? {} }));
}

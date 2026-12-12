import { supabase } from './supabase.js';
import { storage } from './storage.js';

const fail = (error) => {
  if (error) throw new Error(error.message);
};

const COLUMNS = 'id, foundry_id, name, data, exported_at, portrait, toggles';

export async function profileExists(id) {
  const { data, error } = await supabase.rpc('profile_exists', { name: id });
  fail(error);
  return !!data;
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
  source: 'cloud',
});

/** Fichas de un perfil. Si no hay conexión, devuelve la última copia guardada en el navegador. */
export async function listCharacters(profile) {
  try {
    const { data, error } = await supabase.from('characters').select(COLUMNS).eq('profile', profile).order('name');
    fail(error);
    const entries = data.map(toEntry);
    storage.saveCloudCache(profile, entries);
    return { entries, offline: false };
  } catch (err) {
    const cached = storage.cloudCache(profile);
    if (cached) return { entries: cached, offline: true };
    throw err;
  }
}

const sheetColumns = ({ foundryId, name, json, exportedAt }) => ({
  foundry_id: foundryId,
  name,
  data: json,
  exported_at: exportedAt ? new Date(exportedAt).toISOString() : null,
});

/** Guarda una ficha nueva; un mismo personaje puede tener varias (p. ej. una por sesión). */
export async function saveCharacter(profile, sheet, { portrait = null, toggles = [] } = {}) {
  const { data, error } = await supabase
    .from('characters')
    .insert({ profile, ...sheetColumns(sheet), portrait, toggles })
    .select(COLUMNS)
    .single();
  fail(error);
  return toEntry(data);
}

/** Sustituye el JSON y el nombre de una ficha existente; conserva retrato, estados y notas. */
export async function replaceCharacter(rowId, sheet) {
  const { data, error } = await supabase.from('characters').update(sheetColumns(sheet)).eq('id', rowId).select(COLUMNS).single();
  fail(error);
  return toEntry(data);
}

export async function updateCharacter(rowId, patch) {
  const { error } = await supabase.from('characters').update(patch).eq('id', rowId);
  fail(error);
}

export async function deleteCharacter(rowId) {
  const { error } = await supabase.from('characters').delete().eq('id', rowId);
  fail(error);
}

export async function loadNotes(rowId) {
  const { data, error } = await supabase.from('notes').select('data').eq('character_id', rowId).maybeSingle();
  fail(error);
  return data?.data ?? {};
}

export async function saveNotes(rowId, notes) {
  const { error } = await supabase.from('notes').upsert({ character_id: rowId, data: notes }, { onConflict: 'character_id' });
  fail(error);
}

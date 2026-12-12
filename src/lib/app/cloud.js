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
  id: row.foundry_id,
  rowId: row.id,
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

export async function saveCharacter(profile, { foundryId, name, json, exportedAt }) {
  const { data, error } = await supabase
    .from('characters')
    .upsert(
      { profile, foundry_id: foundryId, name, data: json, exported_at: exportedAt ? new Date(exportedAt).toISOString() : null },
      { onConflict: 'profile,foundry_id' },
    )
    .select(COLUMNS)
    .single();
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

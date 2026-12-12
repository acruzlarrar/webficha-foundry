import { supabase } from './supabase.js';
import { storage } from './storage.js';

const fail = (error) => {
  if (error) throw new Error(error.message);
};

export async function isMember() {
  const { data, error } = await supabase.rpc('is_member');
  fail(error);
  return !!data;
}

export async function redeemInvite(code) {
  const { data, error } = await supabase.rpc('redeem_invite', { code });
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

/** Fichas del usuario. Si no hay conexión, devuelve la última copia guardada en el navegador. */
export async function listCharacters(userId) {
  try {
    const { data, error } = await supabase
      .from('characters')
      .select('id, foundry_id, name, data, exported_at, portrait, toggles')
      .order('name');
    fail(error);
    const entries = data.map(toEntry);
    storage.saveCloudCache(userId, entries);
    return { entries, offline: false };
  } catch (err) {
    const cached = storage.cloudCache(userId);
    if (cached) return { entries: cached, offline: true };
    throw err;
  }
}

export async function saveCharacter({ foundryId, name, json, exportedAt }) {
  const { data, error } = await supabase
    .from('characters')
    .upsert(
      { foundry_id: foundryId, name, data: json, exported_at: exportedAt ? new Date(exportedAt).toISOString() : null },
      { onConflict: 'owner,foundry_id' },
    )
    .select('id, foundry_id, name, data, exported_at, portrait, toggles')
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

const AUTH_ERRORS = [
  [/invalid login credentials/i, 'Wrong email or password.'],
  [/already registered|already exists/i, 'That email already has an account. Sign in instead.'],
  [/password should be at least|weak password/i, 'Choose a longer password (at least 8 characters).'],
  [/email not confirmed/i, 'This account is waiting for email confirmation. Ask your DM to turn off "Confirm email" in Supabase.'],
  [/rate limit/i, 'Too many attempts. Wait a minute and try again.'],
];

const authFail = (error) => {
  if (!error) return;
  const match = AUTH_ERRORS.find(([re]) => re.test(error.message));
  throw new Error(match ? match[1] : error.message);
};

export async function signIn(email, password) {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  authFail(error);
}

/** Crea la cuenta y canjea el código de invitación. Requiere "Confirm email" desactivado en Supabase. */
export async function signUp(email, password, code) {
  const { data, error } = await supabase.auth.signUp({ email, password });
  authFail(error);
  if (!data.session) {
    throw new Error('Account created, but it needs email confirmation. Ask your DM to turn off "Confirm email" in Supabase.');
  }
  return redeemInvite(code);
}

export const signOut = () => supabase.auth.signOut();

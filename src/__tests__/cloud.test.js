import { describe, it, expect, vi, beforeEach } from 'vitest';

const memory = new Map();
vi.stubGlobal('localStorage', {
  getItem: (k) => (memory.has(k) ? memory.get(k) : null),
  setItem: (k, v) => memory.set(k, String(v)),
  removeItem: (k) => memory.delete(k),
  clear: () => memory.clear(),
});

const rpc = vi.fn();
vi.mock('../lib/app/supabase.js', () => ({ supabase: { rpc: (...args) => rpc(...args) } }));

const cloud = await import('../lib/app/cloud.js');
const { storage } = await import('../lib/app/storage.js');

const auth = { id: 'braum', code: 'moss lantern' };
const row = {
  id: 'row-1',
  profile: 'braum',
  foundry_id: 'abc',
  name: 'Braum',
  data: { name: 'Braum' },
  exported_at: '2026-12-11T20:00:00Z',
  portrait: null,
  toggles: ['rage'],
};

beforeEach(() => {
  rpc.mockReset();
  localStorage.clear();
});

describe('cloud (solo RPC)', () => {
  it('pasa perfil y código en cada llamada y convierte las filas', async () => {
    rpc.mockResolvedValue({ data: [row], error: null });
    const { entries, offline } = await cloud.listCharacters(auth);
    expect(rpc).toHaveBeenCalledWith('list_characters', { p_profile: 'braum', p_code: 'moss lantern' });
    expect(offline).toBe(false);
    expect(entries[0]).toMatchObject({ id: 'row-1', rowId: 'row-1', foundryId: 'abc', name: 'Braum', toggles: ['rage'], source: 'cloud' });
    expect(entries[0].exportedAt).toBe(Date.parse('2026-12-11T20:00:00Z'));
    expect(storage.cloudCache('braum')).toHaveLength(1);
  });

  it('guarda, sustituye y borra con los parámetros de la función', async () => {
    rpc.mockResolvedValue({ data: row, error: null });
    const sheet = { foundryId: 'abc', name: 'Braum', json: { name: 'Braum' }, exportedAt: Date.parse('2026-12-11T20:00:00Z') };
    await cloud.saveCharacter(auth, sheet, { portrait: 'data:x', toggles: ['rage'] });
    expect(rpc).toHaveBeenLastCalledWith('save_character', {
      p_profile: 'braum',
      p_code: 'moss lantern',
      p_foundry_id: 'abc',
      p_name: 'Braum',
      p_data: { name: 'Braum' },
      p_exported_at: '2026-12-11T20:00:00.000Z',
      p_portrait: 'data:x',
      p_toggles: ['rage'],
    });
    await cloud.replaceCharacter(auth, 'row-1', sheet);
    expect(rpc.mock.lastCall[0]).toBe('replace_character');
    expect(rpc.mock.lastCall[1]).toMatchObject({ p_id: 'row-1', p_name: 'Braum' });
    await cloud.deleteCharacter(auth, 'row-1');
    expect(rpc).toHaveBeenLastCalledWith('delete_character', { p_profile: 'braum', p_code: 'moss lantern', p_id: 'row-1' });
  });

  it('update solo manda lo que cambia y quitar el retrato usa p_clear_portrait', async () => {
    rpc.mockResolvedValue({ data: row, error: null });
    await cloud.updateCharacter(auth, 'row-1', { name: 'Braum, session 4' });
    expect(rpc.mock.lastCall[1]).toMatchObject({ p_name: 'Braum, session 4', p_portrait: null, p_toggles: null, p_clear_portrait: false });
    await cloud.updateCharacter(auth, 'row-1', { portrait: null });
    expect(rpc.mock.lastCall[1]).toMatchObject({ p_portrait: null, p_clear_portrait: true });
    await cloud.updateCharacter(auth, 'row-1', { portrait: 'data:y' });
    expect(rpc.mock.lastCall[1]).toMatchObject({ p_portrait: 'data:y', p_clear_portrait: false });
  });

  it('invalid_access se convierte en AccessError y no usa la caché', async () => {
    storage.saveCloudCache('braum', [{ id: 'cached' }]);
    rpc.mockResolvedValue({ data: null, error: { message: 'invalid_access', code: 'P0001' } });
    const err = await cloud.listCharacters(auth).catch((e) => e);
    expect(cloud.isAccessError(err)).toBe(true);
    await expect(cloud.enter('braum', 'nope')).rejects.toBeInstanceOf(cloud.AccessError);
  });

  it('sin conexión devuelve la última copia guardada', async () => {
    storage.saveCloudCache('braum', [{ id: 'cached' }]);
    rpc.mockRejectedValue(new TypeError('Failed to fetch'));
    expect(await cloud.listCharacters(auth)).toEqual({ entries: [{ id: 'cached' }], offline: true });
  });

  it('una clave duplicada da un mensaje entendible', async () => {
    rpc.mockResolvedValue({ data: null, error: { message: 'duplicate key value violates unique constraint', code: '23505' } });
    const err = await cloud.saveCharacter(auth, { foundryId: 'abc', name: 'Braum', json: {} }).catch((e) => e);
    expect(err.message).toMatch(/only one sheet per character/);
    expect(err.message).not.toMatch(/duplicate key/);
  });

  it('las notas pasan por load_notes y save_notes', async () => {
    rpc.mockResolvedValue({ data: { stickies: [] }, error: null });
    expect(await cloud.loadNotes(auth, 'row-1')).toEqual({ stickies: [] });
    await cloud.saveNotes(auth, 'row-1', { stickies: [] });
    expect(rpc).toHaveBeenLastCalledWith('save_notes', { p_profile: 'braum', p_code: 'moss lantern', p_id: 'row-1', p_data: { stickies: [] } });
  });
});

describe('perfil guardado en el dispositivo', () => {
  it('migra el formato antiguo (solo el nombre) a { id, code }', () => {
    localStorage.setItem('fichas:profile', JSON.stringify('braum'));
    expect(storage.profile()).toEqual({ id: 'braum', code: null });
    storage.saveProfile({ id: 'braum', code: 'moss lantern' });
    expect(storage.profile()).toEqual({ id: 'braum', code: 'moss lantern' });
  });
});

describe('baraja en la nube', () => {
  const readingRow = {
    id: 'r1',
    profile: 'braum',
    created_at: '2026-12-20T21:00:00Z',
    question: '¿Dónde está la cripta?',
    context: '',
    spread: 'three',
    focus: 'lugar',
    cards: [{ id: 'equilibrio', reversed: true }],
    interpretation: '## Síntesis\nAl norte.',
    outcome: '',
  };

  it('my_features devuelve las funciones del perfil', async () => {
    rpc.mockResolvedValue({ data: ['tarot'], error: null });
    expect(await cloud.myFeatures(auth)).toEqual(['tarot']);
    expect(rpc).toHaveBeenLastCalledWith('my_features', { p_profile: 'braum', p_code: 'moss lantern' });
  });

  it('feature_denied es un FeatureError, no un AccessError', async () => {
    rpc.mockResolvedValue({ data: null, error: { message: 'feature_denied', code: 'P0001' } });
    const err = await cloud.listReadings(auth).catch((e) => e);
    expect(cloud.isFeatureError(err)).toBe(true);
    expect(cloud.isAccessError(err)).toBe(false);
  });

  it('guarda y lista lecturas con los parámetros de la función', async () => {
    rpc.mockResolvedValue({ data: readingRow, error: null });
    const saved = await cloud.saveReading(auth, {
      question: '¿Dónde está la cripta?',
      spread: 'three',
      focus: 'lugar',
      cards: [{ id: 'equilibrio', reversed: true }],
    });
    expect(rpc.mock.lastCall[0]).toBe('save_reading');
    expect(rpc.mock.lastCall[1]).toMatchObject({ p_spread: 'three', p_focus: 'lugar', p_context: '', p_interpretation: '', p_outcome: '' });
    expect(saved).toMatchObject({ id: 'r1', createdAt: Date.parse('2026-12-20T21:00:00Z'), cards: [{ id: 'equilibrio', reversed: true }] });
    rpc.mockResolvedValue({ data: [readingRow], error: null });
    expect((await cloud.listReadings(auth))[0].interpretation).toMatch(/Al norte/);
    rpc.mockResolvedValue({ data: { ...readingRow, outcome: 'Sí' }, error: null });
    expect((await cloud.updateReadingOutcome(auth, 'r1', 'Sí')).outcome).toBe('Sí');
    expect(rpc.mock.lastCall[1]).toMatchObject({ p_id: 'r1', p_outcome: 'Sí' });
  });

  it('rate_limited da un mensaje entendible', async () => {
    rpc.mockResolvedValue({ data: null, error: { message: 'rate_limited', code: 'P0001' } });
    await expect(cloud.myFeatures(auth)).rejects.toThrow(/too many interpretations/);
  });
});

describe('taller en la nube', () => {
  const projectRow = {
    id: 'p1',
    character_id: 'row-1',
    name: 'Ring of Quiet Steps',
    base_item: { name: 'Silver Ring' },
    category: 'ring',
    rarity: 'uncommon',
    consumable: false,
    helpers: 1,
    minor_properties: ['hums'],
    effect: 'Your steps make no sound.',
    required_spell: '',
    attunement: true,
    days_total: 6,
    days_done: 2,
    gold_total: 225,
    gold_paid: 100,
    status: 'in_progress',
    notes: '',
    created_at: '2026-12-20T10:00:00Z',
    updated_at: '2026-12-21T10:00:00Z',
    finished_at: null,
  };

  it('crea un proyecto con los nombres de columna de la base de datos', async () => {
    rpc.mockResolvedValue({ data: projectRow, error: null });
    const saved = await cloud.createEnchantProject(auth, {
      characterId: 'row-1',
      name: 'Ring of Quiet Steps',
      baseItem: { name: 'Silver Ring' },
      category: 'ring',
      rarity: 'uncommon',
      helpers: 1,
      minorProperties: ['hums'],
      daysTotal: 6,
      goldTotal: 225,
    });
    expect(rpc.mock.lastCall[0]).toBe('create_enchant_project');
    expect(rpc.mock.lastCall[1].p_project).toMatchObject({ character_id: 'row-1', base_item: { name: 'Silver Ring' }, minor_properties: ['hums'], days_total: 6, gold_total: 225 });
    expect(saved).toMatchObject({ id: 'p1', characterId: 'row-1', daysDone: 2, goldPaid: 100, attunement: true, minorProperties: ['hums'] });
  });

  it('update solo manda lo que cambia y el salto de tiempo va de una vez', async () => {
    rpc.mockResolvedValue({ data: projectRow, error: null });
    await cloud.updateEnchantProject(auth, 'p1', { goldPaid: 150 });
    expect(rpc.mock.lastCall[1]).toMatchObject({ p_id: 'p1', p_patch: { gold_paid: 150 } });
    expect(Object.keys(rpc.mock.lastCall[1].p_patch)).toEqual(['gold_paid']);
    rpc.mockResolvedValue({ data: [projectRow], error: null });
    const list = await cloud.applyTimeskipRemote(auth, { p1: 3 });
    expect(rpc).toHaveBeenLastCalledWith('apply_timeskip', { p_profile: 'braum', p_code: 'moss lantern', p_allocation: { p1: 3 } });
    expect(list[0].id).toBe('p1');
  });

  it('las fórmulas del libro', async () => {
    rpc.mockResolvedValue({ data: { id: 'f1', kind: 'quirk', name: 'Hums softly', rarity: null, description: '', source: 'DM' }, error: null });
    const f = await cloud.createEnchantFormula(auth, { kind: 'quirk', name: 'Hums softly', source: 'DM' });
    expect(rpc.mock.lastCall[1].p_formula).toEqual({ kind: 'quirk', name: 'Hums softly', source: 'DM' });
    expect(f).toMatchObject({ id: 'f1', kind: 'quirk' });
  });
});

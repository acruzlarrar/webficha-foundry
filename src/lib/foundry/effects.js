const LEGACY_MODES = { 0: 'custom', 1: 'multiply', 2: 'add', 3: 'downgrade', 4: 'upgrade', 5: 'override' };
const MODE_PRIORITY = { custom: 0, multiply: 10, add: 20, downgrade: 30, upgrade: 40, override: 50 };

const EQUIPPABLE = new Set(['weapon', 'equipment', 'consumable', 'tool', 'loot', 'container', 'backpack']);

export function changeType(change) {
  if (typeof change.type === 'string' && MODE_PRIORITY[change.type] !== undefined) return change.type;
  if (change.mode !== undefined) return LEGACY_MODES[Number(change.mode)] ?? 'add';
  return 'add';
}

export function effectChanges(effect) {
  return effect.system?.changes ?? effect.changes ?? [];
}

// En dnd5e los efectos de objetos sin equipar o que requieren sintonía y no la
// tienen quedan suprimidos aunque estén activos.
function isSuppressed(item) {
  if (!EQUIPPABLE.has(item.type)) return false;
  if (item.system?.equipped === false) return true;
  if (item.system?.attunement === 'required' && !item.system?.attuned) return true;
  return false;
}

/** Efectos aplicables: los del actor y los de items con transfer, sin desactivar. */
export function collectEffects(actor) {
  const list = [];
  for (const effect of actor.effects ?? []) {
    if (!effect.disabled) list.push({ effect, source: null });
  }
  for (const item of actor.items ?? []) {
    if (isSuppressed(item)) continue;
    for (const effect of item.effects ?? []) {
      if (effect.transfer && !effect.disabled) list.push({ effect, source: item });
    }
  }
  return list;
}

/** Efectos desactivados con cambios, que se pueden activar desde la ficha. Únicos por nombre. */
export function collectToggles(actor) {
  const byName = new Map();
  const consider = (effect, source) => {
    if (!effect.disabled || !effectChanges(effect).length) return;
    if (!byName.has(effect.name)) byName.set(effect.name, { id: effect.name, name: effect.name, img: effect.img, effect, source });
  };
  for (const item of actor.items ?? []) {
    for (const effect of item.effects ?? []) if (effect.transfer) consider(effect, item);
  }
  for (const effect of actor.effects ?? []) consider(effect, null);
  return [...byName.values()];
}

// v14 guarda los sentidos en senses.ranges.*, pero muchos efectos siguen
// apuntando a senses.darkvision.
function normalizeKey(key, target) {
  const m = key.match(/^system\.attributes\.senses\.(\w+)$/);
  if (m && !['units', 'special', 'ranges'].includes(m[1]) && target.attributes?.senses?.ranges) {
    return `system.attributes.senses.ranges.${m[1]}`;
  }
  return key;
}

const isNumeric = (v) => typeof v === 'number' || (typeof v === 'string' && v.trim() !== '' && !Number.isNaN(Number(v)));

function castLike(current, value) {
  if (typeof current === 'number') return isNumeric(value) ? Number(value) : value;
  if (typeof current === 'boolean') return value === true || value === 'true';
  if (current == null && isNumeric(value)) return Number(value);
  return value;
}

function concatFormula(current, value) {
  const v = String(value).trim();
  if (!current || String(current).trim() === '') return v;
  return /^[-+]/.test(v) ? `${current} ${v}` : `${current} + ${v}`;
}

function applyOne(current, type, value) {
  switch (type) {
    case 'add':
      if (Array.isArray(current)) return current.includes(value) ? current : [...current, value];
      if (current instanceof Set) return new Set([...current, value]);
      if (typeof current === 'string') {
        if (isNumeric(current) && isNumeric(value)) return String(Number(current) + Number(value));
        return concatFormula(current, value);
      }
      if (typeof current === 'number') return isNumeric(value) ? current + Number(value) : concatFormula(String(current), value);
      return castLike(current, value);
    case 'multiply':
      return isNumeric(value) && isNumeric(current) ? Number(current) * Number(value) : current;
    case 'upgrade':
      if (!isNumeric(value)) return current;
      return current == null || !isNumeric(current) ? Number(value) : Math.max(Number(current), Number(value));
    case 'downgrade':
      if (!isNumeric(value)) return current;
      return current == null || !isNumeric(current) ? Number(value) : Math.min(Number(current), Number(value));
    case 'override':
      return castLike(current, value);
    default:
      return current;
  }
}

function setPath(root, path, updater) {
  const keys = path.split('.');
  let obj = root;
  for (const k of keys.slice(0, -1)) {
    if (obj[k] == null || typeof obj[k] !== 'object') obj[k] = {};
    obj = obj[k];
  }
  const last = keys[keys.length - 1];
  obj[last] = updater(obj[last]);
}

/** Aplica los cambios de una lista de efectos sobre `actorData` ({ system }), mutándolo. */
export function applyEffects(actorData, entries) {
  const changes = [];
  for (const { effect } of entries) {
    for (const change of effectChanges(effect)) {
      if (!change?.key) continue;
      const type = changeType(change);
      changes.push({ ...change, type, priority: change.priority ?? MODE_PRIORITY[type] });
    }
  }
  changes.sort((a, b) => a.priority - b.priority);
  const applied = [];
  for (const change of changes) {
    const key = normalizeKey(change.key, actorData.system);
    if (!key.startsWith('system.')) continue;
    setPath(actorData, key, (current) => applyOne(current, change.type, change.value));
    applied.push({ ...change, key });
  }
  return applied;
}

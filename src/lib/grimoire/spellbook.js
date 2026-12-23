// El grimorio: filtros, páginas del libro y la calculadora de copiar conjuros (reglas en src/lib/enchant/rules.js).
import { HOURS_PER_DAY, SPELL_COPY } from '../enchant/rules.js';

export const SCHOOLS = [
  { key: 'abj', label: 'Abjuration' },
  { key: 'con', label: 'Conjuration' },
  { key: 'div', label: 'Divination' },
  { key: 'enc', label: 'Enchantment' },
  { key: 'evo', label: 'Evocation' },
  { key: 'ill', label: 'Illusion' },
  { key: 'nec', label: 'Necromancy' },
  { key: 'trs', label: 'Transmutation' },
];

export const LEVEL_TITLES = ['Cantrips', 'First Circle', 'Second Circle', 'Third Circle', 'Fourth Circle', 'Fifth Circle', 'Sixth Circle', 'Seventh Circle', 'Eighth Circle', 'Ninth Circle'];
export const levelLabel = (level) => (level === 0 ? 'Cantrip' : `Level ${level}`);

const normalize = (s) =>
  String(s ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
    .toLowerCase();

/** ¿La ficha tiene la clase Wizard? (por el identificador de dnd5e o, si falta, por el nombre) */
export function isWizard(sheet) {
  return (sheet?.header?.classes ?? []).some((c) => c.identifier === 'wizard' || /^(wizard|mago|maga)$/i.test(c.name ?? ''));
}

export const hasSpells = (sheet) => (sheet?.spells?.list?.length ?? 0) > 0;

/** Preparado de verdad: los trucos no cuentan (siempre lo están). dnd5e: prepared 1 = preparado, 2 = siempre preparado. */
export const isPrepared = (spell) => spell.level > 0 && (spell.prepared ?? 0) > 0;

/** Conjuros del libro (sin repetir por nombre si vienen de dos sitios), ordenados por nivel y nombre. */
export function bookSpells(sheet) {
  const seen = new Map();
  for (const s of sheet?.spells?.list ?? []) {
    const key = normalize(s.name);
    const prev = seen.get(key);
    if (!prev || (isPrepared(s) && !isPrepared(prev))) seen.set(key, s);
  }
  return [...seen.values()].sort((a, b) => a.level - b.level || a.name.localeCompare(b.name));
}

/** Filtros: escuela, nivel, preparados, rituales, concentración y texto. */
export function filterSpells(spells, { school = null, level = null, prepared = false, ritual = false, concentration = false, query = '' } = {}) {
  const q = normalize(query);
  return spells.filter(
    (s) =>
      (!school || s.schoolKey === school) &&
      (level == null || s.level === level) &&
      (!prepared || isPrepared(s)) &&
      (!ritual || s.ritual) &&
      (!concentration || s.concentration) &&
      (!q || normalize(`${s.name} ${s.school ?? ''}`).includes(q)),
  );
}

/**
 * Páginas del libro: cada nivel empieza en su página con un pequeño índice; después, sus conjuros de `perPage` en `perPage`.
 * Devuelve [{ kind: 'chapter', level, entries: [{ name, page }] } | { kind: 'spells', level, spells }], con el número de página.
 */
export function buildPages(spells, perPage = 3) {
  const pages = [];
  const levels = [...new Set(spells.map((s) => s.level))].sort((a, b) => a - b);
  for (const level of levels) {
    const ofLevel = spells.filter((s) => s.level === level);
    const chapter = { kind: 'chapter', level, entries: [] };
    pages.push(chapter);
    for (let i = 0; i < ofLevel.length; i += perPage) {
      const chunk = ofLevel.slice(i, i + perPage);
      const page = pages.length + 1;
      pages.push({ kind: 'spells', level, spells: chunk });
      chunk.forEach((s) => chapter.entries.push({ name: s.name, page, prepared: isPrepared(s), schoolKey: s.schoolKey }));
    }
  }
  return pages.map((p, i) => ({ ...p, number: i + 1 }));
}

// ---------- Calculadora de copiar conjuros ----------

const LEVEL_WORDS = { cantrip: 0, truco: 0 };

/**
 * Lista pegada → [{ name, level }]. Acepta una línea por conjuro con el nivel delante o detrás:
 * "Fireball, 3", "Fireball (3)", "Fireball - level 3", "3 Fireball", "Fireball\t3", "Fireball 3rd", "Light (cantrip)".
 * Las líneas sin nivel se devuelven con level: null para completarlas a mano.
 */
export function parseSpellList(text) {
  return String(text ?? '')
    .split(/\r?\n/)
    .map((line) => line.replace(/^[\s*•\-–]+/, '').trim())
    .filter(Boolean)
    .map((line) => {
      const word = line.match(/\b(cantrip|truco)\b/i);
      if (word) return { name: line.replace(/[\s,;:\-–(]*\b(cantrip|truco)\b[)\s]*$/i, '').replace(/^\b(cantrip|truco)\b[\s,;:\-–)]*/i, '').trim(), level: LEVEL_WORDS[word[1].toLowerCase()] };
      const after = line.match(/^(.*?)[\s,;:\-–(]*(?:level|lvl|nivel|lv)?\s*(\d)(?:st|nd|rd|th|º)?(?:\s*level)?\)?$/i);
      if (after && after[1].trim()) return { name: after[1].trim(), level: Number(after[2]) };
      const before = line.match(/^(?:level|lvl|nivel)?\s*(\d)(?:st|nd|rd|th|º)?[\s,;:\-–.)]+(.+)$/i);
      if (before) return { name: before[2].trim(), level: Number(before[1]) };
      return { name: line, level: null };
    })
    .filter((s) => s.name);
}

/**
 * Coste de copiar conjuros al libro (PHB 2024): `mode` 'new' (2 h y 50 GP por nivel) o 'replace' (1 h y 10 GP por nivel).
 * Los que ya están en el libro se marcan y no cuentan. Los trucos no se copian (nivel 0 = coste 0).
 */
export function copyCost(list, known = [], mode = 'new') {
  const rate = mode === 'replace' ? SPELL_COPY.replaceBook : SPELL_COPY.newSpell;
  const knownSet = new Set(known.map((k) => normalize(typeof k === 'string' ? k : k.name)));
  const items = list.map((s) => {
    const level = Math.max(0, Number(s.level) || 0);
    const isKnown = mode === 'new' && knownSet.has(normalize(s.name));
    const counts = !isKnown && level > 0;
    return { ...s, level, known: isKnown, hours: counts ? rate.hours * level : 0, gold: counts ? rate.gold * level : 0 };
  });
  const hours = items.reduce((a, s) => a + s.hours, 0);
  const gold = items.reduce((a, s) => a + s.gold, 0);
  return { items, hours, days: Math.ceil(hours / HOURS_PER_DAY), gold, perLevel: rate };
}

/** Rehacer el libro si se pierde: copiar todos los conjuros con nivel que ya tiene (1 h y 10 GP por nivel). */
export function rebuildCost(spells) {
  return copyCost(
    spells.filter((s) => s.level > 0).map((s) => ({ name: s.name, level: s.level })),
    [],
    'replace',
  );
}

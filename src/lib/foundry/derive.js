import { normalize } from './normalize.js';
import { resolveFormula, evaluateDice, formatDice } from './formula.js';
import { applyEffects, collectEffects, collectToggles } from './effects.js';
import {
  ABILITIES,
  ABILITY_ORDER,
  SKILLS,
  DAMAGE_TYPES,
  CONDITIONS,
  LANGUAGES,
  WEAPON_PROF,
  ARMOR_PROF,
  BASE_WEAPONS,
  TOOLS,
  WEAPON_PROPERTIES,
  MASTERIES,
  RECOVERY,
  SENSES,
  MOVEMENT,
  SIZES,
  ACTIVATION,
  SPELL_METHODS,
  SPELL_SCHOOLS,
  ITEM_TYPES,
  FEATURE_GROUPS,
  label,
} from './labels.js';

const FULL_CASTER_SLOTS = [
  [],
  [2], [3], [4, 2], [4, 3], [4, 3, 2], [4, 3, 3], [4, 3, 3, 1], [4, 3, 3, 2], [4, 3, 3, 3, 1], [4, 3, 3, 3, 2],
  [4, 3, 3, 3, 2, 1], [4, 3, 3, 3, 2, 1], [4, 3, 3, 3, 2, 1, 1], [4, 3, 3, 3, 2, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1, 1], [4, 3, 3, 3, 3, 1, 1, 1, 1], [4, 3, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 3, 2, 2, 1, 1],
];

const PACT_SLOTS = [
  null,
  { slots: 1, level: 1 }, { slots: 2, level: 1 }, { slots: 2, level: 2 }, { slots: 2, level: 2 }, { slots: 2, level: 3 },
  { slots: 2, level: 3 }, { slots: 2, level: 4 }, { slots: 2, level: 4 }, { slots: 2, level: 5 }, { slots: 2, level: 5 },
  { slots: 3, level: 5 }, { slots: 3, level: 5 }, { slots: 3, level: 5 }, { slots: 3, level: 5 }, { slots: 3, level: 5 },
  { slots: 3, level: 5 }, { slots: 4, level: 5 }, { slots: 4, level: 5 }, { slots: 4, level: 5 }, { slots: 4, level: 5 },
];

const SIZE_CARRY = { tiny: 0.5, sm: 1, med: 1, lg: 2, huge: 4, grg: 8 };
const ARMOR_TYPES = new Set(['light', 'medium', 'heavy']);
const DIE_STEP = { 4: 6, 6: 8, 8: 10, 10: 12, 12: 12 };
const WEAPON_CATEGORY = { simpleM: 'sim', simpleR: 'sim', martialM: 'mar', martialR: 'mar' };

const num = (v, fallback = 0) => {
  if (v == null || v === '') return fallback;
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
};
const sign = (n) => (n > 0 ? 1 : n < 0 ? -1 : 0);
const slugify = (s) =>
  String(s ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

export const isAbsoluteUrl = (src) => typeof src === 'string' && /^(https?:)?\/\//i.test(src);

function scaleValueOf(adv, level) {
  const steps = Object.keys(adv.configuration?.scale ?? {})
    .map(Number)
    .filter((l) => l <= level)
    .sort((a, b) => b - a);
  if (!steps.length) return null;
  const entry = adv.configuration.scale[steps[0]];
  if (adv.configuration.type === 'dice') {
    if (!entry.faces) return null;
    return `${entry.number ?? 1}d${entry.faces}`;
  }
  return entry.value ?? null;
}

function buildClasses(items) {
  const classes = items.filter((i) => i.type === 'class');
  const subclasses = items.filter((i) => i.type === 'subclass');
  return classes.map((cls) => {
    const identifier = cls.system.identifier || slugify(cls.name);
    const subclass = subclasses.find((s) => s.system.classIdentifier === identifier) ?? null;
    return {
      item: cls,
      identifier,
      name: cls.name,
      levels: num(cls.system.levels, 1),
      subclass,
      subclassIdentifier: subclass ? subclass.system.identifier || slugify(subclass.name) : null,
    };
  });
}

function buildScale(classes) {
  const scale = {};
  for (const cls of classes) {
    const sources = [[cls.identifier, cls.item]];
    if (cls.subclass) sources.push([cls.subclassIdentifier, cls.subclass]);
    for (const [ident, item] of sources) {
      for (const adv of item.system.advancement) {
        if (adv.type !== 'ScaleValue') continue;
        const id = adv.configuration?.identifier || slugify(adv.title);
        const value = scaleValueOf(adv, cls.levels);
        if (value == null) continue;
        scale[ident] ??= {};
        scale[ident][id] = value;
        // dnd5e registra las de subclase bajo su propio identificador; se
        // replican en la clase por si alguna fórmula las busca ahí.
        if (ident !== cls.identifier) {
          scale[cls.identifier] ??= {};
          scale[cls.identifier][id] ??= value;
        }
      }
    }
  }
  return scale;
}

function applySpeciesDefaults(system, race) {
  const attrs = system.attributes;
  attrs.movement ??= {};
  attrs.senses ??= {};
  const rm = race?.system?.movement ?? {};
  for (const key of Object.keys(MOVEMENT)) {
    if (attrs.movement[key] == null || attrs.movement[key] === '') {
      attrs.movement[key] = rm[key] != null && rm[key] !== '' ? num(rm[key], null) : null;
    } else {
      attrs.movement[key] = num(attrs.movement[key], null);
    }
  }
  attrs.movement.units ??= rm.units ?? 'ft';

  const rs = race?.system?.senses ?? {};
  const raceRanges = rs.ranges ?? rs;
  if (attrs.senses.ranges) {
    for (const key of Object.keys(SENSES)) {
      if (attrs.senses.ranges[key] == null) attrs.senses.ranges[key] = raceRanges[key] ?? null;
    }
  } else {
    const ranges = {};
    for (const key of Object.keys(SENSES)) ranges[key] = attrs.senses[key] ?? raceRanges[key] ?? null;
    attrs.senses = { units: attrs.senses.units, special: attrs.senses.special ?? '', ranges };
  }
  attrs.senses.units ??= rs.units ?? 'ft';
  if (!attrs.senses.special && rs.special) attrs.senses.special = rs.special;
}

function rollMode(...values) {
  return sign(values.reduce((a, v) => a + num(v), 0));
}

function recoveryLabel(recovery = []) {
  return recovery
    .map((r) => label(RECOVERY, r.period))
    .filter(Boolean)
    .filter((v, i, arr) => arr.indexOf(v) === i)
    .join(' / ');
}

function computeUses(uses, rollData) {
  if (!uses || uses.max == null || String(uses.max).trim() === '') return null;
  const max = resolveFormula(uses.max, rollData);
  const spent = num(uses.spent);
  return {
    max,
    spent,
    value: max == null ? null : Math.max(0, max - spent),
    recovery: recoveryLabel(uses.recovery),
  };
}

function partFormula(part, rollData) {
  if (!part) return null;
  let dice = '';
  if (part.custom?.enabled) dice = part.custom.formula || '';
  else if (part.number && part.denomination) dice = `${part.number}d${part.denomination}`;
  const terms = [dice, part.bonus ?? ''].map((t) => String(t).trim()).filter(Boolean);
  if (!terms.length) return null;
  const parts = evaluateDice(terms.map((t) => (/^[-+]/.test(t) ? `0 ${t}` : t)).map((t) => `(${t})`).join(' + '), rollData);
  if (!parts || (!parts.dice.length && parts.flat === 0)) return null;
  return formatDice(parts);
}

// Tiradas que ofrecen las actividades de un objeto, rasgo o conjuro (ataque, daño, curación...).
function activityRolls(item, { abilities, prof, rollData, ability }) {
  const rolls = [];
  const seen = new Set();
  const push = (roll) => {
    const key = `${roll.kind}:${roll.formula ?? roll.dc}:${roll.types ?? ''}`;
    if (seen.has(key)) return;
    seen.add(key);
    rolls.push(roll);
  };
  for (const act of item.system.activities ?? []) {
    const actAbility = act.attack?.ability || ability || 'dex';
    const mod = abilities[actAbility]?.mod ?? 0;
    const ctxRoll = { ...rollData, mod };
    if (act.type === 'attack' && item.type !== 'weapon') {
      const bonus = mod + prof + (resolveFormula(act.attack?.bonus ?? '', ctxRoll) ?? 0);
      push({ kind: 'attack', label: act.name || 'Attack', bonus, formula: bonus ? `1d20 ${bonus > 0 ? '+' : '-'} ${Math.abs(bonus)}` : '1d20' });
    }
    if (act.type === 'save' && act.save) {
      const saveAbilities = [].concat(act.save.ability ?? []).filter(Boolean);
      let dc = resolveFormula(act.save.dc?.formula ?? '', ctxRoll);
      if (!dc && act.save.dc?.calculation && abilities[act.save.dc.calculation]) dc = 8 + prof + abilities[act.save.dc.calculation].mod;
      if (!dc && item.type === 'spell' && ability) dc = 8 + prof + mod;
      if (dc) push({ kind: 'dc', label: `${saveAbilities.map((a) => ABILITIES[a]?.abbr ?? a).join('/')} save`, dc });
    }
    for (const part of act.damage?.parts ?? []) {
      const formula = partFormula(part, ctxRoll);
      if (formula) push({ kind: 'damage', label: act.name && act.type === 'damage' ? act.name : 'Damage', formula, types: (part.types ?? []).length > 4 ? "weapon's damage type" : damageTypesLabel(part.types) });
    }
    if (act.healing) {
      const formula = partFormula(act.healing, ctxRoll);
      if (formula) push({ kind: 'healing', label: 'Healing', formula, types: (act.healing.types ?? []).includes('temphp') ? 'temp HP' : 'HP' });
    }
    if (act.roll?.formula) {
      const parts = evaluateDice(act.roll.formula, ctxRoll);
      if (parts) push({ kind: 'custom', label: act.roll.name || 'Roll', formula: formatDice(parts) });
    }
  }
  return rolls;
}

function itemImg(item) {
  return isAbsoluteUrl(item.img) ? item.img : null;
}

export function iconKind(item) {
  if (item.type === 'weapon') return 'weapon';
  if (item.type === 'equipment') return ARMOR_TYPES.has(item.system.type?.value) || item.system.type?.value === 'shield' ? 'armor' : 'gear';
  if (item.type === 'consumable') return 'consumable';
  if (item.type === 'spell') return 'spell';
  if (item.type === 'feat') return 'feat';
  if (item.type === 'tool') return 'tool';
  if (item.type === 'container' || item.type === 'backpack') return 'container';
  return 'loot';
}

function damageTypesLabel(types) {
  return (types ?? []).map((t) => label(DAMAGE_TYPES, t)).join(' or ');
}

function critFormula(parts) {
  const maxDice = parts.dice.reduce((acc, d) => acc + d.n * d.d, 0);
  return formatDice({ dice: parts.dice, flat: parts.flat + Math.floor(maxDice / 2) });
}

function activationLabel(item) {
  const act = item.system.activation ?? item.system.activities?.[0]?.activation;
  if (!act?.type) return null;
  const base = label(ACTIVATION, act.type);
  return act.value > 1 ? `${act.value} ${base}` : base;
}

// Duración de un conjuro en texto (dnd5e: system.duration = { value, units }).
const DURATION_UNITS = { turn: 'turn', round: 'round', minute: 'minute', hour: 'hour', day: 'day', month: 'month', year: 'year' };
const DURATION_WORDS = { inst: 'Instantaneous', perm: 'Permanent', spec: 'Special', disp: 'Until dispelled', dstr: 'Until dispelled or triggered' };
export function durationLabel(duration) {
  if (!duration?.units) return null;
  if (DURATION_WORDS[duration.units]) return DURATION_WORDS[duration.units];
  const unit = DURATION_UNITS[duration.units];
  if (!unit) return null;
  const n = num(duration.value);
  return n ? `${n} ${unit}${n === 1 ? '' : 's'}` : unit.charAt(0).toUpperCase() + unit.slice(1);
}

function baseDetail(item, extra = {}) {
  return {
    id: item._id ?? item.name,
    name: item.name,
    type: item.type,
    img: itemImg(item),
    icon: iconKind(item),
    description: item.system?.description?.value ?? '',
    ...extra,
  };
}

function hitPointsMax(system, classes, conMod, level, rollData) {
  const hp = system.attributes.hp ?? {};
  if (hp.max != null && hp.max !== '') return num(hp.max);
  let base = 0;
  for (const cls of classes) {
    const faces = num(String(cls.item.system.hd?.denomination ?? '').replace('d', ''), 0);
    const adv = cls.item.system.advancement.find((a) => a.type === 'HitPoints');
    for (const v of Object.values(adv?.value ?? {})) {
      if (v === 'max') base += faces;
      else if (v === 'avg') base += faces / 2 + 1;
      else base += num(v);
    }
  }
  const perLevel = resolveFormula(hp.bonuses?.level ?? '', rollData) ?? 0;
  const overall = resolveFormula(hp.bonuses?.overall ?? '', rollData) ?? 0;
  return base + conMod * level + perLevel * level + overall;
}

function armorClass(system, items, abilities, rollData) {
  const ac = system.attributes.ac ?? {};
  const equipped = items.filter((i) => i.type === 'equipment' && i.system.equipped);
  const armor = equipped.find((i) => ARMOR_TYPES.has(i.system.type?.value)) ?? null;
  const shield = equipped.find((i) => i.system.type?.value === 'shield') ?? null;
  const dex = abilities.dex.mod;
  const calc = ac.calc || 'default';
  let base;
  let source;
  switch (calc) {
    case 'flat':
    case 'natural':
      base = num(ac.flat, 10);
      source = calc === 'flat' ? 'Flat' : 'Natural armor';
      break;
    case 'unarmoredBarb':
      base = 10 + dex + abilities.con.mod;
      source = 'Unarmored Defense (CON)';
      break;
    case 'unarmoredMonk':
      base = 10 + dex + abilities.wis.mod;
      source = 'Unarmored Defense (WIS)';
      break;
    case 'custom':
      base = resolveFormula(ac.formula ?? '', rollData);
      source = 'Custom formula';
      break;
    default:
      if (armor) {
        const armorBase = num(armor.system.armor?.value, 10);
        const type = armor.system.type.value;
        if (type === 'light') base = armorBase + dex;
        else if (type === 'medium') base = armorBase + Math.min(dex, num(armor.system.armor?.dex, 2));
        else base = armorBase;
        source = armor.name;
      } else {
        base = 10 + dex;
        source = 'Unarmored';
      }
  }
  if (base == null) return { value: null, source, calc };
  const magical = (armor ? num(armor.system.magicalBonus) : 0) + (shield ? num(shield.system.magicalBonus) : 0);
  const shieldBonus = shield ? num(shield.system.armor?.value, 2) : 0;
  const bonus = resolveFormula(ac.bonus ?? '', rollData) ?? 0;
  return {
    value: base + shieldBonus + magical + bonus,
    source,
    calc,
    armor: armor?.name ?? null,
    shield: shield?.name ?? null,
  };
}

function buildAttack(item, ctx) {
  const { system, abilities, prof, weaponProf, rollData, houseCrit } = ctx;
  const sys = item.system;
  const category = sys.type?.value ?? '';
  const properties = sys.properties ?? [];
  const activity = sys.activities.find((a) => a.type === 'attack') ?? null;
  const isRanged = category.endsWith('R') || activity?.attack?.type?.value === 'ranged';

  let proficient;
  if (sys.proficient != null) proficient = num(sys.proficient) > 0;
  else proficient = weaponProf.includes(WEAPON_CATEGORY[category]) || (!!sys.type?.baseItem && weaponProf.includes(sys.type.baseItem));

  let ability = activity?.attack?.ability || '';
  if (!ability || !abilities[ability]) {
    if (isRanged) ability = 'dex';
    else if (properties.includes('fin')) ability = abilities.dex.mod > abilities.str.mod ? 'dex' : 'str';
    else ability = 'str';
  }
  const mod = abilities[ability].mod;
  const itemRoll = { ...rollData, mod };
  const magical = num(sys.magicalBonus);
  const kind = isRanged ? 'rwak' : 'mwak';
  const globalBonus = system.bonuses?.[kind] ?? {};

  const attackBonus =
    mod +
    (proficient ? prof : 0) +
    magical +
    (resolveFormula(activity?.attack?.bonus ?? '', itemRoll) ?? 0) +
    (resolveFormula(globalBonus.attack ?? '', itemRoll) ?? 0);

  const damageFor = (part) => {
    if (!part) return null;
    let dice;
    if (part.custom?.enabled) dice = part.custom.formula || '0';
    else if (part.number && part.denomination) dice = `${part.number}d${part.denomination}`;
    else return null;
    const bonus = part.bonus ?? '';
    // dnd5e solo añade @mod al daño base si la fórmula no lo incluye ya.
    const hasMod = /@mod\b/.test(`${dice} ${bonus}`);
    const terms = [dice, bonus, hasMod ? '' : '@mod', magical ? String(magical) : '', globalBonus.damage ?? '']
      .map((t) => String(t).trim())
      .filter(Boolean)
      .map((t) => (/^[-+]/.test(t) ? `0 ${t}` : t));
    const parts = evaluateDice(terms.map((t) => `(${t})`).join(' + '), itemRoll);
    if (!parts) return { formula: null, crit: null };
    return {
      formula: formatDice(parts),
      crit: houseCrit ? critFormula(parts) : null,
      critRoll: houseCrit ? critFormula(parts) : formatDice({ dice: parts.dice.map((d) => ({ ...d, n: d.n * 2 })), flat: parts.flat }),
      types: damageTypesLabel(part.types),
    };
  };

  const base = sys.damage?.base;
  const damage = damageFor(base);
  let versatile = null;
  if (properties.includes('ver') && base) {
    const v = sys.damage?.versatile ?? {};
    const vPart = v.denomination
      ? { ...base, ...v, number: v.number ?? base.number, types: v.types?.length ? v.types : base.types }
      : { ...base, custom: { enabled: false }, denomination: DIE_STEP[base.denomination] ?? base.denomination };
    versatile = damageFor(vPart);
  }

  const range = sys.range ?? {};
  let rangeLabel;
  if (isRanged || range.long) rangeLabel = `${range.value ?? '—'}${range.long ? `/${range.long}` : ''} ${range.units ?? 'ft'}`;
  else rangeLabel = `${range.reach ?? (properties.includes('rch') ? 10 : 5)} ft`;

  return baseDetail(item, {
    equipped: !!sys.equipped,
    proficient,
    ability,
    attack: attackBonus,
    damage,
    versatile,
    mastery: sys.mastery ? label(MASTERIES, sys.mastery) : null,
    range: rangeLabel,
    properties: properties.filter((p) => p !== 'mgc' || magical).map((p) => label(WEAPON_PROPERTIES, p)),
    magicalBonus: magical || null,
    uses: computeUses(sys.uses, itemRoll),
  });
}

function spellSlots(system, classes) {
  let casterLevel = 0;
  let pactLevel = 0;
  const casters = classes.filter((c) => {
    const p = (c.subclass?.system.spellcasting?.progression && c.subclass.system.spellcasting.progression !== 'none')
      ? c.subclass.system.spellcasting.progression
      : c.item.system.spellcasting?.progression;
    return p && p !== 'none';
  });
  for (const cls of casters) {
    const sub = cls.subclass?.system.spellcasting?.progression;
    const prog = sub && sub !== 'none' ? sub : cls.item.system.spellcasting.progression;
    const single = casters.length === 1;
    if (prog === 'full') casterLevel += cls.levels;
    else if (prog === 'half') casterLevel += single ? Math.ceil(cls.levels / 2) : Math.floor(cls.levels / 2);
    else if (prog === 'third') casterLevel += Math.floor(cls.levels / 3);
    else if (prog === 'artificer') casterLevel += Math.ceil(cls.levels / 2);
    else if (prog === 'pact') pactLevel += cls.levels;
  }
  const table = FULL_CASTER_SLOTS[Math.min(casterLevel, 20)] ?? [];
  const slots = [];
  for (let lvl = 1; lvl <= 9; lvl++) {
    const data = system.spells?.[`spell${lvl}`] ?? {};
    const max = data.override != null && data.override !== '' ? num(data.override) : table[lvl - 1] ?? 0;
    if (max > 0) slots.push({ key: `spell${lvl}`, level: lvl, value: Math.min(num(data.value), max), max });
  }
  if (pactLevel > 0) {
    const pact = PACT_SLOTS[Math.min(pactLevel, 20)];
    const data = system.spells?.pact ?? {};
    const max = data.override != null && data.override !== '' ? num(data.override) : pact.slots;
    slots.push({ key: 'pact', level: pact.level, pact: true, value: Math.min(num(data.value), max), max });
  }
  return slots;
}

function buildSpells(items, ctx) {
  const { abilities, prof, classes, system, rollData } = ctx;
  const defaultAbility =
    classes.map((c) => c.item.system.spellcasting?.ability).find(Boolean) || system.attributes.spellcasting || null;
  const dcBonus = resolveFormula(system.bonuses?.spell?.dc ?? '', rollData) ?? 0;
  const spells = items
    .filter((i) => i.type === 'spell')
    .map((item) => {
      const sys = item.system;
      const ability = sys.ability || defaultAbility;
      const mod = ability && abilities[ability] ? abilities[ability].mod : null;
      const itemRoll = { ...rollData, mod: mod ?? 0, item: { level: num(sys.level) } };
      return baseDetail(item, {
        level: num(sys.level),
        method: sys.method || sys.preparation?.mode || 'spell',
        methodLabel: label(SPELL_METHODS, sys.method || sys.preparation?.mode || 'spell'),
        school: label(SPELL_SCHOOLS, sys.school),
        schoolKey: sys.school || null,
        duration: durationLabel(sys.duration),
        ability,
        dc: mod == null ? null : 8 + prof + mod + dcBonus,
        attack: mod == null ? null : prof + mod,
        prepared: sys.prepared,
        concentration: (sys.properties ?? []).includes('concentration') || !!sys.duration?.concentration,
        ritual: (sys.properties ?? []).includes('ritual'),
        components: (sys.properties ?? [])
          .filter((p) => ['vocal', 'somatic', 'material'].includes(p))
          .map((p) => label(WEAPON_PROPERTIES, p))
          .join(', '),
        materials: sys.materials?.value || null,
        activation: activationLabel(item),
        range: sys.range?.value ? `${sys.range.value} ${sys.range.units ?? ''}`.trim() : sys.range?.units === 'self' ? 'self' : sys.range?.units === 'touch' ? 'touch' : null,
        uses: computeUses(sys.uses, itemRoll),
        rolls: activityRolls(item, { abilities, prof, rollData: itemRoll, ability }),
      });
    })
    .sort((a, b) => a.level - b.level || a.name.localeCompare(b.name));

  const groups = [];
  for (const spell of spells) {
    const key = `${spell.method}:${spell.level}`;
    let group = groups.find((g) => g.key === key);
    if (!group) {
      group = { key, level: spell.level, method: spell.method, methodLabel: spell.methodLabel, spells: [] };
      groups.push(group);
    }
    group.spells.push(spell);
  }
  const methodOrder = ['atwill', 'innate', 'pact', 'spell', 'prepared', 'always', 'ritual'];
  groups.sort(
    (a, b) =>
      (methodOrder.indexOf(a.method) + 1 || 99) - (methodOrder.indexOf(b.method) + 1 || 99) || a.level - b.level,
  );

  const abilitiesUsed = [...new Set(spells.map((s) => s.ability).filter(Boolean))];
  const casting = abilitiesUsed.map((ab) => ({
    ability: ab,
    abbr: ABILITIES[ab].abbr,
    dc: 8 + prof + abilities[ab].mod + dcBonus,
    attack: prof + abilities[ab].mod,
  }));
  return { list: spells, groups, casting, slots: spellSlots(system, classes) };
}

function buildFeatures(items, ctx) {
  const { rollData } = ctx;
  const byId = new Map(items.map((i) => [i._id, i]));
  const groups = {};
  for (const item of items.filter((i) => i.type === 'feat')) {
    const featType = item.system.type?.value;
    let group;
    if (featType === 'feat') group = 'feat';
    else {
      const origin = item.flags?.dnd5e?.advancementOrigin?.split('.')[0];
      const originType = origin ? byId.get(origin)?.type : null;
      group = originType && FEATURE_GROUPS[originType] ? originType : FEATURE_GROUPS[featType] ? featType : 'other';
    }
    groups[group] ??= [];
    groups[group].push(
      baseDetail(item, {
        uses: computeUses(item.system.uses, rollData),
        activation: activationLabel(item),
        requirements: item.system.requirements || null,
        rolls: activityRolls(item, ctx),
      }),
    );
  }
  return ['race', 'class', 'subclass', 'feat', 'background', 'other']
    .filter((k) => groups[k]?.length)
    .map((k) => ({ key: k, label: FEATURE_GROUPS[k], features: groups[k] }));
}

function buildInventory(items, { system, abilities, prof, rollData, attacks }) {
  const attackById = new Map(attacks.map((a) => [a.id, a]));
  const inventoryTypes = ['weapon', 'equipment', 'consumable', 'tool', 'container', 'backpack', 'loot'];
  const groups = {};
  let totalWeight = 0;
  for (const item of items.filter((i) => inventoryTypes.includes(i.type))) {
    const sys = item.system;
    const quantity = num(sys.quantity, 1);
    const weight = num(sys.weight?.value ?? sys.weight);
    totalWeight += quantity * weight;
    const key = item.type === 'backpack' ? 'container' : item.type;
    groups[key] ??= [];
    groups[key].push(
      baseDetail(item, {
        ...(attackById.get(item._id ?? item.name) ?? { rolls: activityRolls(item, { abilities, prof, rollData }) }),
        quantity,
        weight,
        equipped: sys.equipped ?? null,
        attuned: sys.attunement ? !!sys.attuned : null,
        rarity: sys.rarity || null,
        subtype: sys.type?.value || null,
        uses: computeUses(sys.uses, rollData),
      }),
    );
  }
  const size = system.traits?.size ?? 'med';
  const capacity = abilities.str.value * 15 * (SIZE_CARRY[size] ?? 1);
  totalWeight = Math.round(totalWeight * 100) / 100;
  return {
    groups: inventoryTypes
      .filter((k) => k !== 'backpack' && groups[k]?.length)
      .map((k) => ({ key: k, label: ITEM_TYPES[k], items: groups[k] })),
    currency: { pp: 0, gp: 0, ep: 0, sp: 0, cp: 0, ...system.currency },
    weight: totalWeight,
    capacity,
    encumbrance: capacity ? Math.min(1, totalWeight / capacity) : 0,
  };
}

function traitList(trait, map) {
  if (!trait) return [];
  const values = Array.isArray(trait.value) ? trait.value : trait.value instanceof Set ? [...trait.value] : [];
  const out = values.map((v) => label(map, v));
  if (trait.custom) out.push(...String(trait.custom).split(';').map((s) => s.trim()).filter(Boolean));
  return [...new Set(out)];
}

/**
 * Calcula todos los valores derivados de un export de actor dnd5e.
 * @param {object} actorJson export de Foundry ("Export Data")
 * @param {{ activeToggles?: string[], houseCrit?: boolean }} options
 */
export function derive(actorJson, { activeToggles = [], houseCrit = true } = {}) {
  const actor = normalize(actorJson);
  const items = actor.items;
  const data = { system: structuredClone(actor.system) };
  const system = data.system;
  system.attributes ??= {};
  system.bonuses ??= {};
  system.traits ??= {};

  // 1. Nivel y competencia
  const classes = buildClasses(items);
  const level = classes.reduce((acc, c) => acc + c.levels, 0) || num(system.details?.level, 1);
  const prof = 2 + Math.floor((level - 1) / 4);

  // 2. Scale values
  const scale = buildScale(classes);

  // 3. Especie
  const race = items.find((i) => i.type === 'race') ?? null;
  applySpeciesDefaults(system, race);

  // 4. Active Effects (+ toggles de la UI)
  const toggles = collectToggles(actor);
  const entries = collectEffects(actor);
  for (const t of toggles) if (activeToggles.includes(t.id)) entries.push({ effect: t.effect, source: t.source });
  applyEffects(data, entries);

  // 5. Características
  const abilities = {};
  for (const key of ABILITY_ORDER) {
    const a = system.abilities[key] ?? {};
    const value = num(a.value, 10);
    abilities[key] = { key, ...ABILITIES[key], value, mod: Math.floor((value - 10) / 2) };
  }

  const rollData = {
    prof,
    abilities,
    scale,
    classes: Object.fromEntries(classes.map((c) => [c.identifier, { levels: c.levels }])),
    details: { level },
    attributes: { prof },
  };

  // 6. Salvaciones
  const globalSave = system.bonuses.abilities?.save ?? '';
  const globalCheck = system.bonuses.abilities?.check ?? '';
  const saves = ABILITY_ORDER.map((key) => {
    const a = system.abilities[key] ?? {};
    const mod = abilities[key].mod;
    const ctxRoll = { ...rollData, mod };
    const proficient = num(a.proficient) > 0;
    const bonus = (resolveFormula(a.bonuses?.save ?? '', ctxRoll) ?? 0) + (resolveFormula(globalSave, ctxRoll) ?? 0);
    return {
      key,
      ...ABILITIES[key],
      proficient,
      total: mod + (proficient ? prof * num(a.proficient) : 0) + bonus,
      mode: rollMode(a.save?.roll?.mode),
    };
  });
  for (const key of ABILITY_ORDER) {
    abilities[key].save = saves.find((s) => s.key === key);
    abilities[key].checkMode = rollMode(system.abilities[key]?.check?.roll?.mode);
    const ctxRoll = { ...rollData, mod: abilities[key].mod };
    abilities[key].check =
      abilities[key].mod +
      (resolveFormula(system.abilities[key]?.bonuses?.check ?? '', ctxRoll) ?? 0) +
      (resolveFormula(globalCheck, ctxRoll) ?? 0);
  }

  // 7. Habilidades
  const equippedArmor = items.find(
    (i) => i.type === 'equipment' && i.system.equipped && (i.system.properties ?? []).includes('stealthDisadvantage'),
  );
  const globalSkill = system.bonuses.abilities?.skill ?? '';
  const skills = Object.entries(SKILLS)
    .map(([key, def]) => {
      const s = system.skills?.[key] ?? {};
      const ability = s.ability && abilities[s.ability] ? s.ability : def.ability;
      const mod = abilities[ability].mod;
      const ctxRoll = { ...rollData, mod };
      const value = num(s.value);
      const bonus =
        (resolveFormula(s.bonuses?.check ?? '', ctxRoll) ?? 0) +
        (resolveFormula(system.abilities[ability]?.bonuses?.check ?? '', ctxRoll) ?? 0) +
        (resolveFormula(globalCheck, ctxRoll) ?? 0) +
        (resolveFormula(globalSkill, ctxRoll) ?? 0);
      const total = mod + Math.floor(prof * value) + bonus;
      const mode = rollMode(
        s.roll?.mode,
        system.abilities[ability]?.check?.roll?.mode,
        key === 'ste' && equippedArmor ? -1 : 0,
      );
      const passiveBonus = resolveFormula(s.bonuses?.passive ?? '', ctxRoll) ?? 0;
      return {
        key,
        name: def.name,
        ability,
        abilityAbbr: ABILITIES[ability].abbr,
        value,
        total,
        mode,
        passive: 10 + total + passiveBonus + mode * 5,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'es'));
  const skill = (k) => skills.find((s) => s.key === k);

  // 8. PG
  const hpData = system.attributes.hp ?? {};
  const hpMax = hitPointsMax(system, classes, abilities.con.mod, level, rollData) + num(hpData.tempmax);
  const hp = {
    value: hpData.value == null ? hpMax : num(hpData.value),
    max: hpMax,
    temp: num(hpData.temp),
    tempmax: num(hpData.tempmax),
  };
  const hitDice = classes.map((c) => {
    const denomination = c.item.system.hd?.denomination ?? 'd8';
    return { class: c.name, denomination, max: c.levels, value: c.levels - num(c.item.system.hd?.spent) };
  });

  // 9. CA
  const ac = armorClass(system, items, abilities, rollData);

  // 10. Iniciativa
  const init = system.attributes.init ?? {};
  const initAbility = init.ability && abilities[init.ability] ? init.ability : 'dex';
  const hasAlert = items.some((i) => i.type === 'feat' && i.system.identifier === 'alert');
  const initRoll = { ...rollData, mod: abilities[initAbility].mod };
  const initiative = {
    total:
      abilities[initAbility].mod +
      (resolveFormula(init.bonus ?? '', initRoll) ?? 0) +
      (resolveFormula(system.abilities[initAbility]?.bonuses?.check ?? '', initRoll) ?? 0) +
      (resolveFormula(globalCheck, initRoll) ?? 0) +
      (hasAlert ? prof : 0),
    ability: initAbility,
    mode: rollMode(init.roll?.mode, system.abilities[initAbility]?.check?.roll?.mode),
  };

  // 11-12. Ataques
  const weaponProf = [...(system.traits.weaponProf?.value ?? [])];
  const attackCtx = { system, abilities, prof, weaponProf, rollData, houseCrit };
  const attacks = items
    .filter((i) => i.type === 'weapon')
    .map((i) => buildAttack(i, attackCtx))
    .sort((a, b) => Number(b.equipped) - Number(a.equipped));

  // 13. Conjuros
  const spells = buildSpells(items, { abilities, prof, classes, system, rollData });

  // 14. Rasgos y usos
  const features = buildFeatures(items, { rollData, abilities, prof });

  // 15. Inventario y carga
  const inventory = buildInventory(items, { system, abilities, prof, rollData, attacks });

  const movementUnits = system.attributes.movement.units ?? 'ft';
  const movement = Object.keys(MOVEMENT)
    .filter((k) => num(system.attributes.movement[k]) > 0)
    .map((k) => ({ key: k, label: MOVEMENT[k], value: num(system.attributes.movement[k]), units: movementUnits }));
  const senseUnits = system.attributes.senses.units ?? 'ft';
  const senses = Object.keys(SENSES)
    .filter((k) => num(system.attributes.senses.ranges?.[k]) > 0)
    .map((k) => ({ key: k, label: SENSES[k], value: num(system.attributes.senses.ranges[k]), units: senseUnits }));
  if (system.attributes.senses.special) senses.push({ key: 'special', label: system.attributes.senses.special });

  const background = items.find((i) => i.type === 'background') ?? null;
  const details = system.details ?? {};
  const toolProfs = Object.entries(system.tools ?? {})
    .filter(([, t]) => num(t.value) > 0)
    .map(([k, t]) => ({ key: k, name: label(TOOLS, k), expertise: num(t.value) >= 2 }));

  return {
    id: actor.id,
    name: actor.name,
    img: isAbsoluteUrl(actor.img) ? actor.img : null,
    exportedAt: actor.exportedAt,
    versions: { core: actor.coreVersion, system: actor.systemVersion },
    header: {
      species: race?.name ?? null,
      speciesDetail: race ? baseDetail(race) : null,
      classes: classes.map((c) => ({
        name: c.name,
        identifier: c.item.system?.identifier || null,
        levels: c.levels,
        subclass: c.subclass?.name ?? null,
        detail: baseDetail(c.item),
        subclassDetail: c.subclass ? baseDetail(c.subclass) : null,
      })),
      background: background?.name ?? null,
      backgroundDetail: background ? baseDetail(background) : null,
      level,
      xp: num(details.xp?.value),
      alignment: details.alignment || null,
      size: label(SIZES, system.traits.size ?? 'med'),
    },
    level,
    prof,
    abilities,
    saves,
    skills,
    passives: {
      perception: skill('prc').passive,
      insight: skill('ins').passive,
      investigation: skill('inv').passive,
    },
    hp,
    hitDice,
    death: {
      success: num(system.attributes.death?.success),
      failure: num(system.attributes.death?.failure),
    },
    inspiration: !!system.attributes.inspiration,
    exhaustion: num(system.attributes.exhaustion),
    ac,
    initiative,
    movement,
    senses,
    traits: {
      dr: traitList(system.traits.dr, DAMAGE_TYPES),
      di: traitList(system.traits.di, DAMAGE_TYPES),
      dv: traitList(system.traits.dv, DAMAGE_TYPES),
      ci: traitList(system.traits.ci, CONDITIONS),
      languages: traitList(system.traits.languages, LANGUAGES),
      weapons: traitList(system.traits.weaponProf, { ...WEAPON_PROF, ...BASE_WEAPONS }),
      armor: traitList(system.traits.armorProf, ARMOR_PROF),
      tools: toolProfs,
    },
    attacks,
    spells,
    features,
    inventory,
    scale,
    toggles: toggles.map((t) => ({ id: t.id, name: t.name, source: t.source?.name ?? null, active: activeToggles.includes(t.id) })),
    biography: {
      value: details.biography?.value ?? '',
      appearance: details.appearance || '',
      trait: details.trait || '',
      ideal: details.ideal || '',
      bond: details.bond || '',
      flaw: details.flaw || '',
      faith: details.faith || '',
      physical: [
        ['Age', details.age],
        ['Height', details.height],
        ['Weight', details.weight],
        ['Eyes', details.eyes],
        ['Hair', details.hair],
        ['Skin', details.skin],
        ['Gender', details.gender],
      ].filter(([, v]) => v),
    },
  };
}

export const ABILITIES = {
  str: { abbr: 'STR', name: 'Strength' },
  dex: { abbr: 'DEX', name: 'Dexterity' },
  con: { abbr: 'CON', name: 'Constitution' },
  int: { abbr: 'INT', name: 'Intelligence' },
  wis: { abbr: 'WIS', name: 'Wisdom' },
  cha: { abbr: 'CHA', name: 'Charisma' },
};

export const ABILITY_ORDER = ['str', 'dex', 'con', 'int', 'wis', 'cha'];

export const SKILLS = {
  acr: { name: 'Acrobatics', ability: 'dex' },
  ani: { name: 'Animal Handling', ability: 'wis' },
  arc: { name: 'Arcana', ability: 'int' },
  ath: { name: 'Athletics', ability: 'str' },
  dec: { name: 'Deception', ability: 'cha' },
  his: { name: 'History', ability: 'int' },
  ins: { name: 'Insight', ability: 'wis' },
  itm: { name: 'Intimidation', ability: 'cha' },
  inv: { name: 'Investigation', ability: 'int' },
  med: { name: 'Medicine', ability: 'wis' },
  nat: { name: 'Nature', ability: 'int' },
  prc: { name: 'Perception', ability: 'wis' },
  prf: { name: 'Performance', ability: 'cha' },
  per: { name: 'Persuasion', ability: 'cha' },
  rel: { name: 'Religion', ability: 'int' },
  slt: { name: 'Sleight of Hand', ability: 'dex' },
  ste: { name: 'Stealth', ability: 'dex' },
  sur: { name: 'Survival', ability: 'wis' },
};

export const DAMAGE_TYPES = {
  acid: 'acid',
  bludgeoning: 'bludgeoning',
  cold: 'cold',
  fire: 'fire',
  force: 'force',
  lightning: 'lightning',
  necrotic: 'necrotic',
  piercing: 'piercing',
  poison: 'poison',
  psychic: 'psychic',
  radiant: 'radiant',
  slashing: 'slashing',
  thunder: 'thunder',
  healing: 'healing',
  temphp: 'temporary HP',
  physical: 'nonmagical physical',
};

export const CONDITIONS = {
  blinded: 'blinded',
  charmed: 'charmed',
  deafened: 'deafened',
  diseased: 'diseased',
  exhaustion: 'exhaustion',
  frightened: 'frightened',
  grappled: 'grappled',
  incapacitated: 'incapacitated',
  invisible: 'invisible',
  paralyzed: 'paralyzed',
  petrified: 'petrified',
  poisoned: 'poisoned',
  prone: 'prone',
  restrained: 'restrained',
  stunned: 'stunned',
  unconscious: 'unconscious',
};

export const LANGUAGES = {
  common: 'Common',
  'common-sign': 'Common Sign Language',
  draconic: 'Draconic',
  dwarvish: 'Dwarvish',
  elvish: 'Elvish',
  giant: 'Giant',
  gnomish: 'Gnomish',
  goblin: 'Goblin',
  halfling: 'Halfling',
  orc: 'Orc',
  abyssal: 'Abyssal',
  celestial: 'Celestial',
  deep: 'Deep Speech',
  infernal: 'Infernal',
  primordial: 'Primordial',
  aquan: 'Aquan',
  auran: 'Auran',
  ignan: 'Ignan',
  terran: 'Terran',
  sylvan: 'Sylvan',
  undercommon: 'Undercommon',
  druidic: 'Druidic',
  cant: "Thieves' Cant",
  thieves: "Thieves' Cant",
};

export const WEAPON_PROF = {
  sim: 'Simple weapons',
  mar: 'Martial weapons',
  firearm: 'Firearms',
  improv: 'Improvised weapons',
};

export const ARMOR_PROF = {
  lgt: 'Light armor',
  med: 'Medium armor',
  hvy: 'Heavy armor',
  shl: 'Shields',
};

export const BASE_WEAPONS = {
  club: 'Club',
  dagger: 'Dagger',
  greatclub: 'Greatclub',
  handaxe: 'Handaxe',
  javelin: 'Javelin',
  lighthammer: 'Light hammer',
  mace: 'Mace',
  quarterstaff: 'Quarterstaff',
  sickle: 'Sickle',
  spear: 'Spear',
  lightcrossbow: 'Light crossbow',
  dart: 'Dart',
  shortbow: 'Shortbow',
  sling: 'Sling',
  battleaxe: 'Battleaxe',
  flail: 'Flail',
  glaive: 'Glaive',
  greataxe: 'Greataxe',
  greatsword: 'Greatsword',
  halberd: 'Halberd',
  lance: 'Lance',
  longsword: 'Longsword',
  maul: 'Maul',
  morningstar: 'Morningstar',
  pike: 'Pike',
  rapier: 'Rapier',
  scimitar: 'Scimitar',
  shortsword: 'Shortsword',
  trident: 'Trident',
  warpick: 'War pick',
  warhammer: 'Warhammer',
  whip: 'Whip',
  blowgun: 'Blowgun',
  handcrossbow: 'Hand crossbow',
  heavycrossbow: 'Heavy crossbow',
  longbow: 'Longbow',
  musket: 'Musket',
  pistol: 'Pistol',
};

export const TOOLS = {
  herb: 'Herbalism kit',
  alchemist: "Alchemist's supplies",
  brewer: "Brewer's supplies",
  calligrapher: "Calligrapher's supplies",
  carpenter: "Carpenter's tools",
  cartographer: "Cartographer's tools",
  cobbler: "Cobbler's tools",
  cook: "Cook's utensils",
  glassblower: "Glassblower's tools",
  jeweler: "Jeweler's tools",
  leatherworker: "Leatherworker's tools",
  mason: "Mason's tools",
  painter: "Painter's supplies",
  potter: "Potter's tools",
  smith: "Smith's tools",
  tinker: "Tinker's tools",
  weaver: "Weaver's tools",
  woodcarver: "Woodcarver's tools",
  disg: 'Disguise kit',
  forg: 'Forgery kit',
  navg: "Navigator's tools",
  pois: "Poisoner's kit",
  thief: "Thieves' tools",
  dice: 'Dice set',
  card: 'Playing cards',
  chess: 'Dragonchess set',
  playing: 'Playing cards',
  bagpipes: 'Bagpipes',
  drum: 'Drum',
  flute: 'Flute',
  lute: 'Lute',
  lyre: 'Lyre',
  horn: 'Horn',
  panflute: 'Pan flute',
  shawm: 'Shawm',
  viol: 'Viol',
  dulcimer: 'Dulcimer',
  land: 'Land vehicles',
  water: 'Water vehicles',
};

export const WEAPON_PROPERTIES = {
  amm: 'ammunition',
  fin: 'finesse',
  fir: 'firearm',
  foc: 'focus',
  hvy: 'heavy',
  lgt: 'light',
  lod: 'loading',
  mgc: 'magical',
  rch: 'reach',
  rel: 'reload',
  ret: 'returning',
  sil: 'silvered',
  spc: 'special',
  thr: 'thrown',
  two: 'two-handed',
  ver: 'versatile',
  stealthDisadvantage: 'Stealth disadvantage',
  concentration: 'concentration',
  vocal: 'V',
  somatic: 'S',
  material: 'M',
  ritual: 'ritual',
};

export const MASTERIES = {
  cleave: 'Cleave',
  graze: 'Graze',
  nick: 'Nick',
  push: 'Push',
  sap: 'Sap',
  slow: 'Slow',
  topple: 'Topple',
  vex: 'Vex',
};

export const RECOVERY = {
  sr: 'short rest',
  lr: 'long rest',
  day: 'day',
  dawn: 'dawn',
  dusk: 'dusk',
  turn: 'turn',
  turnStart: 'start of turn',
  turnEnd: 'end of turn',
  round: 'round',
  charges: 'charges',
  recharge: 'recharge',
  initiative: 'initiative',
};

export const ITEM_TYPES = {
  weapon: 'Weapons',
  equipment: 'Equipment',
  consumable: 'Consumables',
  tool: 'Tools',
  loot: 'Loot',
  container: 'Containers',
  backpack: 'Containers',
};

export const SPELL_METHODS = {
  spell: 'Spellcasting',
  prepared: 'Prepared',
  always: 'Always prepared',
  pact: 'Pact Magic',
  atwill: 'At will',
  innate: 'Innate',
  ritual: 'Rituals',
};

export const SPELL_SCHOOLS = {
  abj: 'Abjuration',
  con: 'Conjuration',
  div: 'Divination',
  enc: 'Enchantment',
  evo: 'Evocation',
  ill: 'Illusion',
  nec: 'Necromancy',
  trs: 'Transmutation',
};

export const SPELL_LEVELS = ['Cantrips', '1st level', '2nd level', '3rd level', '4th level', '5th level', '6th level', '7th level', '8th level', '9th level'];

export const SENSES = {
  darkvision: 'Darkvision',
  blindsight: 'Blindsight',
  tremorsense: 'Tremorsense',
  truesight: 'Truesight',
};

export const MOVEMENT = {
  walk: 'Walk',
  burrow: 'Burrow',
  climb: 'Climb',
  fly: 'Fly',
  swim: 'Swim',
};

export const SIZES = {
  tiny: 'Tiny',
  sm: 'Small',
  med: 'Medium',
  lg: 'Large',
  huge: 'Huge',
  grg: 'Gargantuan',
};

export const ACTIVATION = {
  action: 'action',
  bonus: 'bonus action',
  reaction: 'reaction',
  minute: 'minute',
  hour: 'hour',
  day: 'day',
  special: 'special',
  legendary: 'legendary action',
};

export const FEATURE_GROUPS = {
  race: 'Species',
  class: 'Class',
  subclass: 'Subclass',
  feat: 'Feats',
  background: 'Background',
  other: 'Other features',
};

export const label = (map, key) => map[key] ?? key;

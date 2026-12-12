export const ABILITIES = {
  str: { abbr: 'FUE', name: 'Fuerza' },
  dex: { abbr: 'DES', name: 'Destreza' },
  con: { abbr: 'CON', name: 'Constitución' },
  int: { abbr: 'INT', name: 'Inteligencia' },
  wis: { abbr: 'SAB', name: 'Sabiduría' },
  cha: { abbr: 'CAR', name: 'Carisma' },
};

export const ABILITY_ORDER = ['str', 'dex', 'con', 'int', 'wis', 'cha'];

export const SKILLS = {
  acr: { name: 'Acrobacias', ability: 'dex' },
  ani: { name: 'Trato con animales', ability: 'wis' },
  arc: { name: 'Conocimiento arcano', ability: 'int' },
  ath: { name: 'Atletismo', ability: 'str' },
  dec: { name: 'Engaño', ability: 'cha' },
  his: { name: 'Historia', ability: 'int' },
  ins: { name: 'Perspicacia', ability: 'wis' },
  itm: { name: 'Intimidación', ability: 'cha' },
  inv: { name: 'Investigación', ability: 'int' },
  med: { name: 'Medicina', ability: 'wis' },
  nat: { name: 'Naturaleza', ability: 'int' },
  prc: { name: 'Percepción', ability: 'wis' },
  prf: { name: 'Interpretación', ability: 'cha' },
  per: { name: 'Persuasión', ability: 'cha' },
  rel: { name: 'Religión', ability: 'int' },
  slt: { name: 'Juego de manos', ability: 'dex' },
  ste: { name: 'Sigilo', ability: 'dex' },
  sur: { name: 'Supervivencia', ability: 'wis' },
};

export const DAMAGE_TYPES = {
  acid: 'ácido',
  bludgeoning: 'contundente',
  cold: 'frío',
  fire: 'fuego',
  force: 'fuerza',
  lightning: 'relámpago',
  necrotic: 'necrótico',
  piercing: 'perforante',
  poison: 'veneno',
  psychic: 'psíquico',
  radiant: 'radiante',
  slashing: 'cortante',
  thunder: 'trueno',
  healing: 'curación',
  temphp: 'PG temporales',
  physical: 'físico no mágico',
};

export const CONDITIONS = {
  blinded: 'cegado',
  charmed: 'hechizado',
  deafened: 'ensordecido',
  diseased: 'enfermo',
  exhaustion: 'agotamiento',
  frightened: 'asustado',
  grappled: 'agarrado',
  incapacitated: 'incapacitado',
  invisible: 'invisible',
  paralyzed: 'paralizado',
  petrified: 'petrificado',
  poisoned: 'envenenado',
  prone: 'derribado',
  restrained: 'apresado',
  stunned: 'aturdido',
  unconscious: 'inconsciente',
};

export const LANGUAGES = {
  common: 'común',
  'common-sign': 'lengua de signos común',
  draconic: 'dracónico',
  dwarvish: 'enano',
  elvish: 'élfico',
  giant: 'gigante',
  gnomish: 'gnomo',
  goblin: 'goblin',
  halfling: 'mediano',
  orc: 'orco',
  abyssal: 'abisal',
  celestial: 'celestial',
  deep: 'habla profunda',
  infernal: 'infernal',
  primordial: 'primordial',
  aquan: 'acuano',
  auran: 'aurano',
  ignan: 'ígneo',
  terran: 'terrano',
  sylvan: 'silvano',
  undercommon: 'infracomún',
  druidic: 'druídico',
  cant: 'jerga de ladrones',
  thieves: 'jerga de ladrones',
};

export const WEAPON_PROF = {
  sim: 'armas sencillas',
  mar: 'armas marciales',
  firearm: 'armas de fuego',
  improv: 'armas improvisadas',
};

export const ARMOR_PROF = {
  lgt: 'armaduras ligeras',
  med: 'armaduras medias',
  hvy: 'armaduras pesadas',
  shl: 'escudos',
};

export const BASE_WEAPONS = {
  club: 'garrote',
  dagger: 'daga',
  greatclub: 'gran garrote',
  handaxe: 'hacha de mano',
  javelin: 'jabalina',
  lighthammer: 'martillo ligero',
  mace: 'maza',
  quarterstaff: 'bastón',
  sickle: 'hoz',
  spear: 'lanza',
  lightcrossbow: 'ballesta ligera',
  dart: 'dardo',
  shortbow: 'arco corto',
  sling: 'honda',
  battleaxe: 'hacha de guerra',
  flail: 'mangual',
  glaive: 'guja',
  greataxe: 'gran hacha',
  greatsword: 'espadón',
  halberd: 'alabarda',
  lance: 'lanza de caballería',
  longsword: 'espada larga',
  maul: 'mazo',
  morningstar: 'lucero del alba',
  pike: 'pica',
  rapier: 'estoque',
  scimitar: 'cimitarra',
  shortsword: 'espada corta',
  trident: 'tridente',
  warpick: 'pico de guerra',
  warhammer: 'martillo de guerra',
  whip: 'látigo',
  blowgun: 'cerbatana',
  handcrossbow: 'ballesta de mano',
  heavycrossbow: 'ballesta pesada',
  longbow: 'arco largo',
  musket: 'mosquete',
  pistol: 'pistola',
};

export const TOOLS = {
  herb: 'útiles de herborista',
  alchemist: 'útiles de alquimista',
  brewer: 'útiles de cervecero',
  calligrapher: 'útiles de calígrafo',
  carpenter: 'herramientas de carpintero',
  cartographer: 'herramientas de cartógrafo',
  cobbler: 'herramientas de zapatero',
  cook: 'utensilios de cocinero',
  glassblower: 'herramientas de soplador de vidrio',
  jeweler: 'herramientas de joyero',
  leatherworker: 'herramientas de peletero',
  mason: 'herramientas de albañil',
  painter: 'útiles de pintor',
  potter: 'herramientas de alfarero',
  smith: 'herramientas de herrero',
  tinker: 'herramientas de chapucero',
  weaver: 'herramientas de tejedor',
  woodcarver: 'herramientas de tallador',
  disg: 'útiles para disfrazarse',
  forg: 'útiles de falsificador',
  navg: 'herramientas de navegante',
  pois: 'útiles de envenenador',
  thief: 'herramientas de ladrón',
  dice: 'dados',
  card: 'naipes',
  chess: 'ajedrez de dragón',
  playing: 'naipes',
  bagpipes: 'gaita',
  drum: 'tambor',
  flute: 'flauta',
  lute: 'laúd',
  lyre: 'lira',
  horn: 'cuerno',
  panflute: 'flauta de pan',
  shawm: 'chirimía',
  viol: 'viola',
  dulcimer: 'dulcémele',
  land: 'vehículos terrestres',
  water: 'vehículos acuáticos',
};

export const WEAPON_PROPERTIES = {
  amm: 'munición',
  fin: 'sutil',
  fir: 'arma de fuego',
  foc: 'canalizador',
  hvy: 'pesada',
  lgt: 'ligera',
  lod: 'recarga',
  mgc: 'mágica',
  rch: 'alcance',
  rel: 'reliquia',
  ret: 'retornable',
  sil: 'plateada',
  spc: 'especial',
  thr: 'arrojadiza',
  two: 'a dos manos',
  ver: 'versátil',
  stealthDisadvantage: 'desventaja en Sigilo',
  concentration: 'concentración',
  vocal: 'V',
  somatic: 'S',
  material: 'M',
  ritual: 'ritual',
};

export const MASTERIES = {
  cleave: 'Hendir',
  graze: 'Rozar',
  nick: 'Mellar',
  push: 'Empujar',
  sap: 'Debilitar',
  slow: 'Ralentizar',
  topple: 'Derribar',
  vex: 'Molestar',
};

export const RECOVERY = {
  sr: 'descanso corto',
  lr: 'descanso largo',
  day: 'día',
  dawn: 'amanecer',
  dusk: 'anochecer',
  turn: 'turno',
  turnStart: 'inicio del turno',
  turnEnd: 'fin del turno',
  round: 'asalto',
  charges: 'cargas',
  recharge: 'recarga',
  initiative: 'iniciativa',
};

export const ITEM_TYPES = {
  weapon: 'Armas',
  equipment: 'Equipo',
  consumable: 'Consumibles',
  tool: 'Herramientas',
  loot: 'Botín',
  container: 'Contenedores',
  backpack: 'Contenedores',
};

export const SPELL_METHODS = {
  spell: 'Lanzamiento normal',
  prepared: 'Preparados',
  always: 'Siempre preparados',
  pact: 'Magia de pacto',
  atwill: 'A voluntad',
  innate: 'Innatos',
  ritual: 'Rituales',
};

export const SPELL_SCHOOLS = {
  abj: 'abjuración',
  con: 'conjuración',
  div: 'adivinación',
  enc: 'encantamiento',
  evo: 'evocación',
  ill: 'ilusión',
  nec: 'nigromancia',
  trs: 'transmutación',
};

export const SPELL_LEVELS = ['Trucos', 'Nivel 1', 'Nivel 2', 'Nivel 3', 'Nivel 4', 'Nivel 5', 'Nivel 6', 'Nivel 7', 'Nivel 8', 'Nivel 9'];

export const SENSES = {
  darkvision: 'Visión en la oscuridad',
  blindsight: 'Vista ciega',
  tremorsense: 'Sentido de la vibración',
  truesight: 'Visión verdadera',
};

export const MOVEMENT = {
  walk: 'Caminar',
  burrow: 'Excavar',
  climb: 'Trepar',
  fly: 'Volar',
  swim: 'Nadar',
};

export const SIZES = {
  tiny: 'Diminuto',
  sm: 'Pequeño',
  med: 'Mediano',
  lg: 'Grande',
  huge: 'Enorme',
  grg: 'Gargantuesco',
};

export const ACTIVATION = {
  action: 'acción',
  bonus: 'acción adicional',
  reaction: 'reacción',
  minute: 'minuto',
  hour: 'hora',
  day: 'día',
  special: 'especial',
  legendary: 'acción legendaria',
};

export const FEATURE_GROUPS = {
  race: 'Especie',
  class: 'Clase',
  subclass: 'Subclase',
  feat: 'Dotes',
  background: 'Trasfondo',
  other: 'Otros rasgos',
};

export const label = (map, key) => map[key] ?? key;

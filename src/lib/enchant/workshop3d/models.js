// Qué modelo 3D representa cada objeto del inventario (y cada proyecto), sin Three.js: se puede probar.
// Se decide por el nombre (en inglés o español) y, si no dice nada, por el tipo de objeto de dnd5e.

const normalize = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// [expresión sobre el nombre, modelo, postura en el soporte]
// Posturas: 'long' (tumbado, armas y bastones), 'ring' (de pie, mirando a cámara), 'small' (de pie).
const BY_NAME = [
  [/crossbow|ballesta/, 'crossbow', 'long'],
  [/greatsword|great sword|mandoble|espadon/, 'greatsword', 'long'],
  [/dagger|daga|punal|knife|cuchillo/, 'dagger', 'long'],
  [/sword|espada|rapier|estoque|scimitar|cimitarra|sable/, 'sword', 'long'],
  [/greataxe|great axe|hacha a dos manos|halberd|alabarda/, 'greataxe', 'long'],
  [/axe|hacha/, 'axe', 'long'],
  [/hammer|martillo|maul|mazo|mace|maza|flail|mangual/, 'warhammer', 'long'],
  [/bow|arco/, 'bow', 'long'],
  [/staff|baston|quarterstaff/, 'staff', 'long'],
  [/wand|varita|rod|cetro/, 'wand', 'long'],
  [/shield|escudo/, 'shield_round', 'small'],
  [/ring mail|chain mail|scale mail|splint|cota de/, 'armor', 'small'],
  [/ring|anillo|sortija/, 'ring', 'ring'],
  [/amulet|amuleto|necklace|collar|pendant|colgante|medallion|medallon|talisman/, 'amulet', 'small'],
  [/crown|corona|circlet|diadema|tiara/, 'crown', 'small'],
  [/glove|guante|gauntlet|bracer|brazal/, 'glove', 'small'],
  [/book|libro|tome|tomo|grimoire|grimorio/, 'book', 'small'],
  [/key|llave/, 'key', 'small'],
  [/chalice|caliz|cup|copa|goblet/, 'chalice', 'small'],
  [/lantern|linterna|farol|lamp|lampara/, 'lantern', 'small'],
  [/crystal|cristal|gem|gema|orb|orbe|jewel|joya/, 'gem_round', 'small'],
  [/bag|bolsa|pouch|saquito|sack|saco/, 'pouch', 'small'],
  [/chest|cofre|box|caja/, 'chest_small', 'small'],
  [/leather|cuero|hide|piel|padded|acolchad/, 'armor_leather', 'small'],
  [/armor|armour|armadura|mail|malla|plate|placas|breastplate|coraza|cota/, 'armor', 'small'],
];

/**
 * Modelo para un objeto del inventario o un objeto base de Foundry ({ name, type, system }).
 * Devuelve { id, kind }. Los tatuajes llevan un frasquito de tinta.
 */
export function modelFor(item, { tattoo = false } = {}) {
  if (tattoo) return { id: 'vial_alt', kind: 'small' };
  if (!item) return { id: 'pouch', kind: 'small' };
  const name = normalize(item.name);
  for (const [re, id, kind] of BY_NAME) if (re.test(name)) return { id, kind };
  const type = item.type;
  const armorType = item.system?.type?.value ?? item.subtype; // objeto de Foundry o de la ficha calculada
  if (type === 'weapon') return { id: 'sword', kind: 'long' };
  if (type === 'equipment' && armorType === 'shield') return { id: 'shield_round', kind: 'small' };
  if (type === 'equipment' && armorType === 'light') return { id: 'armor_leather', kind: 'small' };
  if (type === 'equipment' && ['medium', 'heavy'].includes(armorType)) return { id: 'armor', kind: 'small' };
  if (type === 'equipment' && armorType === 'ring') return { id: 'ring', kind: 'ring' };
  if (type === 'container') return { id: 'pouch', kind: 'small' };
  return { id: 'amulet', kind: 'small' };
}

/** Modelo de un proyecto: el de su objeto base (o el frasquito de tinta si es un tatuaje). */
export const projectModel = (project) => modelFor(project?.baseItem, { tattoo: project?.category === 'tattoo' });

// Lo que más se suele encantar va primero en la estantería
const SHELF_ORDER = ['weapon', 'equipment', 'tool', 'container', 'loot', 'consumable'];

/**
 * Objetos del inventario que caben en la estantería (los demás están en la página del libro).
 * Se quitan los consumibles (pociones, munición…) y se ordena por tipo y por nombre.
 */
export function shelfItems(items = [], limit = 6) {
  return items
    .filter((i) => i.type !== 'consumable')
    .slice()
    .sort((a, b) => SHELF_ORDER.indexOf(a.type) - SHELF_ORDER.indexOf(b.type) || String(a.name).localeCompare(String(b.name)))
    .slice(0, limit);
}

// Color de la gema de cada propiedad menor: fijo para cada una (así se reconoce de una vez a otra).
const GEM_COLORS = ['#e98aa0', '#8fc7ff', '#9be0b4', '#f2c46b', '#c7a3ff', '#ff9e6b', '#7fe3e0', '#f6e27a', '#d68ad8', '#a6d86e', '#ffb3c9', '#9fb4ff', '#ffd28a', '#b8f0a0'];

/** Color estable para una propiedad menor (por su id). */
export function gemColor(id) {
  let h = 0;
  for (const ch of String(id)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return GEM_COLORS[h % GEM_COLORS.length];
}

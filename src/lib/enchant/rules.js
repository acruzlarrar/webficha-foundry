// Reglas del taller de encantamiento y del grimorio. Son reglas de la mesa: si el DM cambia algo, se cambia aquí.
// Solo números (sin textos de la DMG ni del PHB). Las propiedades, peculiaridades y efectos los escribe el usuario.

/** Horas de trabajo que cuenta un día. */
export const HOURS_PER_DAY = 8;

/** DMG 2024: tiempo y coste de crear un objeto mágico según su rareza. */
export const RARITIES = [
  { key: 'common', label: 'Common', days: 5, gold: 50 },
  { key: 'uncommon', label: 'Uncommon', days: 10, gold: 200 },
  { key: 'rare', label: 'Rare', days: 50, gold: 2000 },
  { key: 'veryRare', label: 'Very Rare', days: 125, gold: 20000 },
  { key: 'legendary', label: 'Legendary', days: 250, gold: 100000 },
];

/** Un objeto consumible cuesta esta fracción del tiempo y del oro. */
export const CONSUMABLE_FACTOR = 0.5;

/** Ayudantes: el tiempo se reparte entre el encantador y ellos. Lo normal es uno; el DM puede permitir más. */
export const MAX_HELPERS = 1;

/**
 * Reglas de la casa para las Enchanter's Supplies:
 *  · solo se encantan objetos que ya existen (el objeto base no se paga: se elige del inventario);
 *  · la herramienta usa Inteligencia; el ayudante no necesita competencia en Arcana;
 *  · mismo tiempo y coste que la tabla de la DMG;
 *  · nada de pociones ni pergaminos;
 *  · los tatuajes mágicos son una categoría propia: el "objeto base" es la piel.
 */
export const TOOL = { name: "Enchanter's Supplies", ability: 'int', helperNeedsArcana: false };

/**
 * Categorías que se pueden encantar. `base: false` → no hace falta elegir objeto del inventario.
 * `rarity: false` → no tiene rareza (solo propiedades menores sobre un objeto existente).
 */
export const CATEGORIES = [
  { key: 'armor', label: 'Armor' },
  { key: 'weapon', label: 'Weapon' },
  { key: 'ring', label: 'Ring' },
  { key: 'rod', label: 'Rod' },
  { key: 'staff', label: 'Staff' },
  { key: 'wand', label: 'Wand' },
  { key: 'wondrous', label: 'Wondrous item' },
  { key: 'tattoo', label: 'Magic tattoo', base: false },
  { key: 'minor', label: 'Minor enchantment only', rarity: false },
];

/** Categorías de la DMG que estas herramientas no hacen: ni siquiera se ofrecen. */
export const EXCLUDED_CATEGORIES = ['potion', 'scroll'];

/** Encantamiento menor (propiedad menor): por cada una, en un objeto existente o dentro de un proyecto. */
export const MINOR_PROPERTY = { days: 1, gold: 25 };

/**
 * PHB 2024, mago: copiar conjuros al libro.
 *  · Un conjuro nuevo: 2 horas y 50 GP por nivel.
 *  · Rehacer el libro (copiar los que ya conoces a uno nuevo): 1 hora y 10 GP por nivel.
 *  · En 2024 ninguna subclase lo abarata (el Illusionist recibe conjuros gratis, no un descuento).
 */
export const SPELL_COPY = {
  newSpell: { hours: 2, gold: 50 },
  replaceBook: { hours: 1, gold: 10 },
};

export const rarityByKey = (key) => RARITIES.find((r) => r.key === key) ?? null;
export const categoryByKey = (key) => CATEGORIES.find((c) => c.key === key) ?? null;

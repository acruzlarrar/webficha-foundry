// Utilidades del taller sobre la ficha: objetos del inventario, el objeto original de Foundry y el oro.
import { iconKind } from '../foundry/derive.js';

// Tipos de objeto de dnd5e que se pueden encantar (los conjuros, rasgos, clases… no son objetos).
const ITEM_TYPES = ['weapon', 'equipment', 'consumable', 'tool', 'loot', 'container'];

const isAbsoluteUrl = (s) => typeof s === 'string' && /^(https?:|data:)/.test(s);

/** Objetos del inventario de la ficha calculada, en una lista (con su icono e imagen de la web). */
export function inventoryItems(sheet) {
  return (sheet?.inventory?.groups ?? []).flatMap((g) => g.items).filter((i) => ITEM_TYPES.includes(i.type));
}

/** El objeto tal cual viene en el JSON de Foundry (es lo que se guarda como objeto base y se exporta después). */
export function rawItem(actorJson, id) {
  const items = Array.isArray(actorJson?.items) ? actorJson.items : Object.values(actorJson?.items ?? {});
  const found = items.find((i) => i._id === id);
  return found ? structuredClone(found) : null;
}

/** Para pintar un objeto base guardado: el mismo icono que en la ficha, e imagen solo si es una URL que el navegador puede cargar. */
export function baseItemView(baseItem) {
  if (!baseItem) return null;
  return { name: baseItem.name, img: isAbsoluteUrl(baseItem.img) ? baseItem.img : null, icon: iconKind({ ...baseItem, system: baseItem.system ?? {} }) };
}

/** Oro total en GP (referencia: la ficha es de solo lectura y no se descuenta nada). */
export function purseInGold(currency = {}) {
  const { pp = 0, gp = 0, ep = 0, sp = 0, cp = 0 } = currency;
  return Math.round((pp * 10 + gp + ep * 0.5 + sp * 0.1 + cp * 0.01) * 100) / 100;
}

/** La herramienta de encantar de la ficha, si la tiene (por nombre o por objeto base de dnd5e). */
export function enchanterTool(actorJson) {
  const items = Array.isArray(actorJson?.items) ? actorJson.items : Object.values(actorJson?.items ?? {});
  return items.find((i) => i.type === 'tool' && (/enchant/i.test(i.name) || /enchant/i.test(i.system?.type?.baseItem ?? ''))) ?? null;
}

export const formatGold = (n) => `${new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(n)} gp`;

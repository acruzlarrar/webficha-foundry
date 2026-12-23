// Borrador de un proyecto nuevo: lo comparten el diálogo 2D y el ritual 3D, para que los dos creen lo mismo.

const normalize = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Borrador vacío (los mismos campos que espera toProject). */
export function emptyDraft() {
  return { name: '', category: '', rarity: 'uncommon', consumable: false, helpers: 0, effect: '', minorProperties: [], requiredSpell: '', attunement: false, baseItem: null, notes: '' };
}

/** Categoría más probable para un objeto del inventario. */
export function guessCategory(raw) {
  if (!raw) return 'wondrous';
  const name = normalize(raw.name ?? '');
  if (raw.type === 'weapon') return /staff|baston|bastón/.test(name) ? 'staff' : 'weapon';
  if (raw.type === 'equipment' && ['light', 'medium', 'heavy', 'shield'].includes(raw.system?.type?.value)) return 'armor';
  if (/ring|anillo/.test(name)) return 'ring';
  if (/wand|varita/.test(name)) return 'wand';
  if (/staff|baston/.test(name)) return 'staff';
  if (/rod|cetro|vara/.test(name)) return 'rod';
  return 'wondrous';
}

/** Nombre propuesto a partir del objeto y la fórmula ("Ring of Quiet Steps", "Enchanted Ring", "Tattoo of …"). */
export function suggestProjectName(draft, formulas = []) {
  const formula = formulas.find((f) => f.id === draft.formulaId);
  const baseName = draft.category === 'tattoo' ? 'Tattoo' : draft.baseItem?.name;
  if (formula) return baseName ? `${baseName} of ${formula.name}` : formula.name;
  return baseName ? `Enchanted ${baseName}` : '';
}

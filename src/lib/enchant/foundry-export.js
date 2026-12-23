// Export de un proyecto terminado como objeto de Foundry (dnd5e), listo para "Import Data".
//
// Formato comprobado con un actor exportado de Foundry v14 + dnd5e 6.0.6:
//   · rareza: system.rarities = ["uncommon"] (lista). Las versiones 5.x usaban system.rarity = "uncommon"; se respeta
//     el campo que traiga el objeto base.
//   · objeto mágico: "mgc" dentro de system.properties (lista).
//   · sintonía: system.attunement = "required" ("" si no hace falta) y system.attuned.
//   · descripción: system.description.value (HTML).

const MODULE = 'character-codex';

const escapeHtml = (s) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const paragraphs = (text) =>
  String(text ?? '')
    .trim()
    .split(/\n{2,}/)
    .filter(Boolean)
    .map((p) => `<p>${escapeHtml(p).replace(/\n/g, '<br>')}</p>`)
    .join('');

const dateLabel = (date) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(date));

/** Un tatuaje no tiene objeto base: se crea un objeto maravilloso vacío con la forma de dnd5e. */
function tattooBase() {
  return {
    name: 'Magic Tattoo',
    type: 'equipment',
    img: 'icons/svg/aura.svg',
    system: {
      description: { value: '', chat: '' },
      quantity: 1,
      weight: { value: 0, units: 'lb' },
      price: { value: 0, denomination: 'gp' },
      identified: true,
      type: { value: 'trinket', baseItem: '' },
      properties: [],
      rarities: [],
      attunement: '',
      attuned: false,
      equipped: true,
    },
    effects: [],
    flags: {},
  };
}

/** El bloque que se añade a la descripción original: efecto, propiedades menores y quién lo encantó. */
export function enchantmentBlock(project, { enchanter = '', date = new Date() } = {}) {
  const parts = ['<hr>', '<h3>Enchantment</h3>'];
  if (project.effect?.trim()) parts.push(paragraphs(project.effect));
  const minors = project.minorProperties ?? [];
  if (minors.length) {
    parts.push('<h4>Minor properties</h4><ul>');
    for (const m of minors) {
      const name = typeof m === 'string' ? m : m.name;
      const desc = typeof m === 'string' ? '' : m.description;
      parts.push(`<li><strong>${escapeHtml(name)}</strong>${desc ? `: ${escapeHtml(desc)}` : ''}</li>`);
    }
    parts.push('</ul>');
  }
  parts.push(`<p><em>Enchanted by ${escapeHtml(enchanter || 'an unknown hand')}, ${dateLabel(date)}.</em></p>`);
  return parts.join('');
}

/**
 * Objeto de Foundry a partir de un proyecto terminado. Parte de la copia del objeto base (con su formato de dnd5e),
 * quita lo que identifica al original (_id, _stats, ownership…) y cambia nombre, rareza, "mgc", sintonía y descripción.
 */
export function exportItem(project, { enchanter = '', date = project.finishedAt ?? new Date() } = {}) {
  const item = structuredClone(project.baseItem ?? tattooBase());
  delete item._id;
  delete item._stats;
  delete item.ownership;
  delete item.folder;
  delete item.sort;
  item.effects = (item.effects ?? []).map((e) => {
    const copy = { ...e };
    delete copy._id;
    delete copy._stats;
    return copy;
  });

  const system = (item.system ??= {});
  item.name = project.name;

  // Sin rareza (solo propiedades menores): se queda la del objeto o, si no tenía, común.
  const current = Array.isArray(system.rarities) ? system.rarities[0] : system.rarity;
  const rarity = project.rarity ?? (current || 'common');
  if ('rarities' in system || !('rarity' in system)) system.rarities = [rarity];
  else system.rarity = rarity;

  const properties = Array.isArray(system.properties) ? system.properties : [];
  system.properties = properties.includes('mgc') ? properties : [...properties, 'mgc'];

  if (project.attunement) {
    system.attunement = 'required';
    system.attuned = false;
  }
  system.identified = true;

  system.description ??= {};
  system.description.value = `${system.description.value ?? ''}${enchantmentBlock(project, { enchanter, date })}`;

  item.flags = { ...(item.flags ?? {}), [MODULE]: { projectId: project.id, enchantedAt: new Date(date).toISOString() } };
  return item;
}

/** Nombre de archivo al estilo de los exports de Foundry. */
export function exportFileName(project) {
  const slug = String(project.name)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase();
  return `fvtt-Item-${slug || 'enchanted-item'}.json`;
}

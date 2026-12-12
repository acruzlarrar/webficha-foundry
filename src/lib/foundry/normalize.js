export class SheetError extends Error {}

const asArray = (v) => (Array.isArray(v) ? v : v && typeof v === 'object' ? Object.values(v) : []);

/** Valida un export de Foundry y lo pasa a una estructura limpia. Lanza SheetError si no sirve. */
export function normalize(json) {
  let data = json;
  if (typeof data === 'string') {
    try {
      data = JSON.parse(data);
    } catch {
      throw new SheetError('El archivo no es un JSON válido.');
    }
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new SheetError('El archivo no contiene un actor de Foundry.');
  }
  const systemId = data._stats?.systemId ?? data._stats?.exportSource?.systemId;
  if (systemId && systemId !== 'dnd5e') {
    throw new SheetError(`Este actor es del sistema "${systemId}"; solo se admite dnd5e.`);
  }
  if (data.type !== 'character') {
    throw new SheetError(
      data.type
        ? `Este actor es de tipo "${data.type}"; solo se admiten personajes (character).`
        : 'El archivo no parece un actor exportado desde Foundry (falta "type").',
    );
  }
  if (!data.system?.abilities) {
    throw new SheetError('Al actor le faltan las características; ¿es un export de dnd5e?');
  }

  const clone = structuredClone(data);
  const items = asArray(clone.items).map((item) => ({
    ...item,
    system: {
      ...item.system,
      advancement: asArray(item.system?.advancement),
      activities: asArray(item.system?.activities),
    },
    effects: asArray(item.effects),
  }));

  return {
    id: clone._stats?.exportSource?.uuid ?? clone._id ?? clone.name,
    name: clone.name ?? 'Sin nombre',
    img: clone.img ?? null,
    tokenImg: clone.prototypeToken?.texture?.src ?? null,
    system: clone.system,
    items,
    effects: asArray(clone.effects),
    exportedAt: clone._stats?.modifiedTime ?? null,
    coreVersion: clone._stats?.coreVersion ?? null,
    systemVersion: clone._stats?.systemVersion ?? null,
  };
}

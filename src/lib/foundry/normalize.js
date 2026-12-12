export class SheetError extends Error {}

const asArray = (v) => (Array.isArray(v) ? v : v && typeof v === 'object' ? Object.values(v) : []);

/** Valida un export de Foundry y lo pasa a una estructura limpia. Lanza SheetError si no sirve. */
export function normalize(json) {
  let data = json;
  if (typeof data === 'string') {
    try {
      data = JSON.parse(data);
    } catch {
      throw new SheetError('That file is not valid JSON.');
    }
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new SheetError('That file does not contain a Foundry actor.');
  }
  const systemId = data._stats?.systemId ?? data._stats?.exportSource?.systemId;
  if (systemId && systemId !== 'dnd5e') {
    throw new SheetError(`This actor uses the "${systemId}" system; only dnd5e is supported.`);
  }
  if (data.type !== 'character') {
    throw new SheetError(
      data.type
        ? `This actor is of type "${data.type}"; only player characters are supported.`
        : 'This does not look like an actor exported from Foundry (missing "type").',
    );
  }
  if (!data.system?.abilities) {
    throw new SheetError('This actor has no ability scores. Is it a dnd5e export?');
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
    name: clone.name ?? 'Unnamed',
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

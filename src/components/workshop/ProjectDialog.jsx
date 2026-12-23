import { useEffect, useMemo, useRef, useState } from 'react';
import { ItemImage } from '../Icons.jsx';
import { TattooMark } from './ProjectCard.jsx';
import { RARITIES, CATEGORIES, MAX_HELPERS, MINOR_PROPERTY, CONSUMABLE_FACTOR, HOURS_PER_DAY, TOOL, rarityByKey, categoryByKey } from '../../lib/enchant/rules.js';
import { projectCost, validateProject, toProject, knowsSpell } from '../../lib/enchant/projects.js';
import { inventoryItems, rawItem, formatGold, purseInGold } from '../../lib/enchant/items.js';
import { OFFICIAL_MINOR_PROPERTIES, asMinorProperty, rollMinorProperty } from '../../lib/enchant/minor-properties.js';

const normalize = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Categoría más probable para un objeto del inventario. */
function guessCategory(raw) {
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

function fromProject(project) {
  if (!project) {
    return { name: '', category: '', rarity: 'uncommon', consumable: false, helpers: 0, effect: '', minorProperties: [], requiredSpell: '', attunement: false, baseItem: null, notes: '' };
  }
  return { ...project, minorProperties: project.minorProperties ?? [] };
}

/** Nuevo proyecto (o editar uno): objeto base, categoría, rareza, efecto, propiedades menores y conjuro, con el coste en vivo. */
export default function ProjectDialog({ sheet, actorJson, characterId, formulas, project, onSave, onClose }) {
  const [draft, setDraft] = useState(() => fromProject(project));
  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [nameTouched, setNameTouched] = useState(!!project);
  const [rolled, setRolled] = useState(null); // última tirada en la tabla de propiedades menores
  const firstRef = useRef(null);
  const set = (patch) => setDraft((d) => ({ ...d, ...patch }));

  useEffect(() => {
    firstRef.current?.focus();
    const onKey = (e) => e.key === 'Escape' && !saving && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, saving]);

  const items = useMemo(() => inventoryItems(sheet), [sheet]);
  const shown = useMemo(() => {
    const q = normalize(search.trim());
    return q ? items.filter((i) => normalize(i.name).includes(q)) : items;
  }, [items, search]);
  const knownSpells = useMemo(() => (sheet?.spells?.list ?? []).map((s) => s.name), [sheet]);
  const isTattoo = draft.category === 'tattoo';
  const effectFormulas = formulas.filter((f) => f.kind === (isTattoo ? 'tattoo' : 'enchantment'));
  const minorFormulas = formulas.filter((f) => f.kind === 'minor_property');
  const cost = projectCost(draft);
  const check = validateProject(draft, { knownSpells });
  const rarity = rarityByKey(draft.rarity);
  const category = categoryByKey(draft.category);

  const suggestName = (patch) => {
    if (nameTouched) return {};
    const next = { ...draft, ...patch };
    const formula = formulas.find((f) => f.id === next.formulaId);
    const baseName = next.category === 'tattoo' ? 'Tattoo' : next.baseItem?.name;
    const name = formula ? (baseName ? `${baseName} of ${formula.name}` : formula.name) : baseName ? `Enchanted ${baseName}` : '';
    return { name };
  };

  const pickItem = (item) => {
    const raw = rawItem(actorJson, item.id) ?? { _id: item.id, name: item.name, type: item.type, img: item.img, system: {} };
    const patch = { baseItem: raw, category: draft.category && draft.category !== 'tattoo' ? draft.category : guessCategory(raw) };
    set({ ...patch, ...suggestName(patch) });
  };

  const pickTattoo = () => {
    const patch = { category: 'tattoo', baseItem: null, consumable: false };
    set({ ...patch, ...suggestName(patch) });
  };

  const pickFormula = (id) => {
    const formula = formulas.find((f) => f.id === id);
    const patch = { formulaId: id || null, effect: formula?.description ?? draft.effect };
    if (formula?.rarity && rarityByKey(formula.rarity)) patch.rarity = formula.rarity;
    set({ ...patch, ...suggestName(patch) });
  };

  // Propiedades menores: las de la tabla de la DMG y las propias del libro de fórmulas, guardadas como { id, name, description }.
  const toggleMinor = (prop) => {
    const has = draft.minorProperties.some((m) => m.id === prop.id);
    set({ minorProperties: has ? draft.minorProperties.filter((m) => m.id !== prop.id) : [...draft.minorProperties, prop] });
  };

  const rollMinor = () => {
    const { rolls, properties } = rollMinorProperty();
    setRolled(rolls);
    const add = properties.map(asMinorProperty).filter((p) => !draft.minorProperties.some((m) => m.id === p.id));
    if (add.length) set({ minorProperties: [...draft.minorProperties, ...add] });
  };

  const submit = async (e) => {
    e.preventDefault();
    if (check.errors.length || saving) return;
    setSaving(true);
    setError(null);
    try {
      const fresh = toProject({ ...draft, characterId: draft.characterId ?? characterId });
      if (project) {
        // Al editar se recalculan días y oro, pero se conserva lo hecho y lo pagado.
        const daysDone = Math.min(project.daysDone, fresh.daysTotal);
        const done = fresh.daysTotal > 0 && daysDone >= fresh.daysTotal;
        await onSave({
          ...fresh,
          daysDone,
          goldPaid: Math.min(project.goldPaid, fresh.goldTotal),
          status: project.status === 'abandoned' ? 'abandoned' : done ? 'done' : daysDone ? 'in_progress' : 'planned',
          notes: draft.notes ?? '',
        });
      } else {
        await onSave(fresh);
      }
    } catch (err) {
      setError(err.message || "Couldn't save the project.");
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" onPointerDown={(e) => e.target === e.currentTarget && !saving && onClose()}>
      <form className="modal card wk-dialog" role="dialog" aria-modal="true" aria-labelledby="wk-project-title" onSubmit={submit}>
        <header className="wk-dialog__head">
          <h2 id="wk-project-title" className="modal__title">
            {project ? 'Edit project' : 'New enchantment'}
          </h2>
          <p className="modal__meta">
            {TOOL.name} · Intelligence · only items you already own
          </p>
        </header>

        <div className="wk-dialog__body">
          <div className="wk-dialog__form">
            <section className="wk-step">
              <h3>
                <span>1</span> The item
              </h3>
              <button type="button" className={`wk-tattoo-pick ${isTattoo ? 'is-active' : ''}`} onClick={pickTattoo} aria-pressed={isTattoo}>
                <TattooMark size={34} />
                <span>
                  <strong>Magic tattoo</strong>
                  <small>The skin is the canvas: no item needed</small>
                </span>
              </button>
              <input
                ref={firstRef}
                className="wk-input"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search the inventory…"
                aria-label="Search the inventory"
              />
              <ul className="wk-items" aria-label="Inventory">
                {shown.map((item) => {
                  const selected = !isTattoo && draft.baseItem?._id === item.id;
                  return (
                    <li key={item.id}>
                      <button type="button" className={selected ? 'is-active' : ''} aria-pressed={selected} onClick={() => pickItem(item)}>
                        <ItemImage item={item} size={30} />
                        <span>{item.name}</span>
                      </button>
                    </li>
                  );
                })}
                {!shown.length && <li className="wk-empty">Nothing in the inventory matches.</li>}
              </ul>
            </section>

            <section className="wk-step">
              <h3>
                <span>2</span> Kind of magic item
              </h3>
              <div className="wk-pills" role="group" aria-label="Category">
                {CATEGORIES.filter((c) => c.key !== 'tattoo').map((c) => (
                  <button
                    type="button"
                    key={c.key}
                    className={draft.category === c.key ? 'is-active' : ''}
                    aria-pressed={draft.category === c.key}
                    disabled={isTattoo}
                    onClick={() => set({ category: c.key })}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
              <p className="wk-hint">Potions and scrolls can't be made with {TOOL.name}.</p>
              {category?.rarity !== false && (
                <div className="wk-rarities" role="group" aria-label="Rarity">
                  {RARITIES.map((r) => (
                    <button
                      type="button"
                      key={r.key}
                      className={`wk-rarity-pick wk-rarity--${r.key} ${draft.rarity === r.key ? 'is-active' : ''}`}
                      aria-pressed={draft.rarity === r.key}
                      onClick={() => set({ rarity: r.key })}
                    >
                      <strong>{r.label}</strong>
                      <small>
                        {r.days} days · {formatGold(r.gold)}
                      </small>
                    </button>
                  ))}
                </div>
              )}
              <div className="wk-row">
                <label className="wk-check">
                  <input type="checkbox" checked={!!draft.consumable} disabled={isTattoo} onChange={(e) => set({ consumable: e.target.checked })} />
                  <span>Consumable (half time and gold)</span>
                </label>
                <label className="wk-check">
                  <input type="checkbox" checked={!!draft.attunement} onChange={(e) => set({ attunement: e.target.checked })} />
                  <span>Requires attunement</span>
                </label>
              </div>
              <div className="wk-stepper">
                <span>Helpers</span>
                <button type="button" onClick={() => set({ helpers: Math.max(0, draft.helpers - 1) })} disabled={draft.helpers <= 0} aria-label="One helper less">
                  −
                </button>
                <output aria-live="polite">{draft.helpers}</output>
                <button type="button" onClick={() => set({ helpers: Math.min(MAX_HELPERS, draft.helpers + 1) })} disabled={draft.helpers >= MAX_HELPERS} aria-label="One more helper">
                  +
                </button>
                <small>Splits the time. A helper doesn't need Arcana.</small>
              </div>
            </section>

            <section className="wk-step">
              <h3>
                <span>3</span> The enchantment
              </h3>
              {effectFormulas.length > 0 && (
                <select className="wk-input" value={draft.formulaId ?? ''} onChange={(e) => pickFormula(e.target.value)} aria-label="Formula from the book">
                  <option value="">Write it freely…</option>
                  {effectFormulas.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                      {f.rarity ? ` (${rarityByKey(f.rarity)?.label ?? f.rarity})` : ''}
                    </option>
                  ))}
                </select>
              )}
              <textarea className="wk-input" rows={3} value={draft.effect} maxLength={20000} onChange={(e) => set({ effect: e.target.value })} placeholder="What does the magic do?" aria-label="Effect" />
            </section>

            <section className="wk-step">
              <h3>
                <span>4</span> Minor properties
                <small>
                  +{MINOR_PROPERTY.days} day · +{formatGold(MINOR_PROPERTY.gold)} each
                </small>
              </h3>
              <div className="wk-minor__bar">
                <span className="wk-hint">From the Dungeon Master's Guide (d20). Works on a new item or one that is already magic.</span>
                <button type="button" className="wk-btn wk-btn--small" onClick={rollMinor}>
                  Roll d20
                </button>
                {rolled && (
                  <span className="wk-minor__rolled" aria-live="polite">
                    Rolled {rolled.join(', ')}
                    {rolled[0] === 20 ? ' (20: roll twice)' : ''}
                  </span>
                )}
              </div>
              <ul className="wk-minors" role="group" aria-label="Minor properties from the DMG">
                {OFFICIAL_MINOR_PROPERTIES.map((p) => {
                  const prop = asMinorProperty(p);
                  const on = draft.minorProperties.some((m) => m.id === prop.id);
                  return (
                    <li key={p.id}>
                      <button type="button" className={on ? 'is-active' : ''} aria-pressed={on} onClick={() => toggleMinor(prop)}>
                        <span className="wk-minors__roll">{p.roll[0] === p.roll[1] ? p.roll[0] : `${p.roll[0]}–${p.roll[1]}`}</span>
                        <strong>{p.name}</strong>
                        <small>{p.summary}</small>
                      </button>
                    </li>
                  );
                })}
              </ul>
              {minorFormulas.length > 0 && (
                <>
                  <span className="wk-hint">From your formula book</span>
                  <div className="wk-pills" role="group" aria-label="Minor properties from your book">
                    {minorFormulas.map((f) => {
                      const on = draft.minorProperties.some((m) => m.id === f.id);
                      return (
                        <button
                          type="button"
                          key={f.id}
                          className={on ? 'is-active' : ''}
                          aria-pressed={on}
                          onClick={() => toggleMinor({ id: f.id, name: f.name, description: f.description })}
                          title={f.description || undefined}
                        >
                          {f.name}
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </section>

            <section className="wk-step">
              <h3>
                <span>5</span> Spell it casts <small>optional</small>
              </h3>
              <input className="wk-input" list="wk-spells" value={draft.requiredSpell} onChange={(e) => set({ requiredSpell: e.target.value })} placeholder="e.g. Invisibility" aria-label="Spell it casts" />
              <datalist id="wk-spells">
                {knownSpells.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
              {draft.requiredSpell && (
                <p className={`wk-spell ${knowsSpell(draft.requiredSpell, knownSpells) ? 'is-known' : 'is-missing'}`}>
                  {knowsSpell(draft.requiredSpell, knownSpells) ? '✓ Known — it is on this sheet' : '! The enchanter must know it, and it is not on this sheet'}
                </p>
              )}
            </section>

            <section className="wk-step">
              <h3>
                <span>6</span> Name
              </h3>
              <input
                className="wk-input wk-input--name"
                value={draft.name}
                maxLength={200}
                onChange={(e) => {
                  setNameTouched(true);
                  set({ name: e.target.value });
                }}
                placeholder="Ring of Quiet Steps"
                aria-label="Project name"
              />
              {project && <textarea className="wk-input" rows={2} value={draft.notes ?? ''} maxLength={10000} onChange={(e) => set({ notes: e.target.value })} placeholder="Notes" aria-label="Notes" />}
            </section>
          </div>

          <aside className="wk-summary" aria-live="polite">
            <span className="wk-summary__label">Cost of the work</span>
            <p className="wk-summary__big">
              <strong>{cost.daysTotal}</strong> days
            </p>
            <p className="wk-summary__sub">
              {cost.hoursTotal} hours at {HOURS_PER_DAY} h a day
            </p>
            <p className="wk-summary__gold">{formatGold(cost.goldTotal)}</p>
            <ul className="wk-summary__lines">
              {rarity && category?.rarity !== false && (
                <li>
                  {rarity.label}: {rarity.days} days, {formatGold(rarity.gold)}
                </li>
              )}
              {draft.consumable && rarity && <li>Consumable: × {CONSUMABLE_FACTOR}</li>}
              {draft.minorProperties.length > 0 && (
                <li>
                  {draft.minorProperties.length} minor propert{draft.minorProperties.length === 1 ? 'y' : 'ies'}: +{cost.minorDays} day{cost.minorDays === 1 ? '' : 's'}, +{formatGold(cost.minorGold)}
                </li>
              )}
              {cost.workers > 1 && (
                <li>
                  With {cost.workers - 1} helper{cost.workers > 2 ? 's' : ''}: {cost.workDays} → {cost.daysTotal} days
                </li>
              )}
              <li className="wk-summary__purse">Purse on the sheet: {formatGold(purseInGold(sheet?.inventory?.currency))}</li>
            </ul>
            {check.errors.length > 0 && (
              <ul className="wk-summary__errors">
                {check.errors.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
            )}
            {check.warnings.map((m) => (
              <p key={m} className="wk-summary__warn">
                {m}
              </p>
            ))}
            {error && (
              <p className="modal__error" role="alert">
                {error}
              </p>
            )}
            <div className="modal__actions">
              <button type="button" className="button button--ghost" onClick={onClose} disabled={saving}>
                Cancel
              </button>
              <button type="submit" className="button button--accent" disabled={saving || check.errors.length > 0}>
                {saving ? 'Saving…' : project ? 'Save changes' : 'Start project'}
              </button>
            </div>
          </aside>
        </div>
      </form>
    </div>
  );
}


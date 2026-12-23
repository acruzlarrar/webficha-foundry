import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '../Icons.jsx';
import { RARITIES, rarityByKey } from '../../lib/enchant/rules.js';
import { OFFICIAL_MINOR_PROPERTIES } from '../../lib/enchant/minor-properties.js';

export const KINDS = [
  { key: 'enchantment', label: 'Enchantments', one: 'Enchantment', rarity: true },
  { key: 'minor_property', label: 'Minor properties', one: 'Minor property' },
  { key: 'tattoo', label: 'Tattoos', one: 'Tattoo', rarity: true },
  { key: 'quirk', label: 'Quirks', one: 'Quirk' },
];

const normalize = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

function FormulaForm({ formula, kind, onSave, onClose }) {
  const [draft, setDraft] = useState(() => formula ?? { kind, name: '', rarity: '', description: '', source: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const nameRef = useRef(null);
  const set = (patch) => setDraft((d) => ({ ...d, ...patch }));
  const kindInfo = KINDS.find((k) => k.key === draft.kind);

  useEffect(() => {
    nameRef.current?.focus();
    const onKey = (e) => e.key === 'Escape' && !saving && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, saving]);

  const submit = async (e) => {
    e.preventDefault();
    if (!draft.name.trim() || saving) return;
    setSaving(true);
    try {
      await onSave({ kind: draft.kind, name: draft.name.trim(), rarity: kindInfo?.rarity ? draft.rarity || null : null, description: draft.description, source: draft.source });
    } catch (err) {
      setError(err.message || "Couldn't save the formula.");
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" onPointerDown={(e) => e.target === e.currentTarget && !saving && onClose()}>
      <form className="modal card wk-dialog wk-dialog--formula" role="dialog" aria-modal="true" aria-labelledby="wk-formula-title" onSubmit={submit}>
        <h2 id="wk-formula-title" className="modal__title">
          {formula ? 'Edit formula' : `New ${kindInfo?.one.toLowerCase() ?? 'formula'}`}
        </h2>
        <div className="wk-pills" role="group" aria-label="Kind">
          {KINDS.map((k) => (
            <button type="button" key={k.key} className={draft.kind === k.key ? 'is-active' : ''} aria-pressed={draft.kind === k.key} onClick={() => set({ kind: k.key })}>
              {k.one}
            </button>
          ))}
        </div>
        <input ref={nameRef} className="wk-input wk-input--name" value={draft.name} maxLength={200} onChange={(e) => set({ name: e.target.value })} placeholder="Name" aria-label="Name" required />
        {kindInfo?.rarity && (
          <select className="wk-input" value={draft.rarity ?? ''} onChange={(e) => set({ rarity: e.target.value })} aria-label="Rarity">
            <option value="">Any rarity</option>
            {RARITIES.map((r) => (
              <option key={r.key} value={r.key}>
                {r.label}
              </option>
            ))}
          </select>
        )}
        <textarea className="wk-input" rows={6} value={draft.description} maxLength={20000} onChange={(e) => set({ description: e.target.value })} placeholder="What it does, in your own words." aria-label="Description" />
        <input className="wk-input" value={draft.source} maxLength={200} onChange={(e) => set({ source: e.target.value })} placeholder="Source (where you learned it, the DM…)" aria-label="Source" />
        {error && (
          <p className="modal__error" role="alert">
            {error}
          </p>
        )}
        <div className="modal__actions">
          <button type="button" className="button button--ghost" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" className="button button--accent" disabled={saving || !draft.name.trim()}>
            {saving ? 'Saving…' : 'Save to the book'}
          </button>
        </div>
      </form>
    </div>
  );
}

/** El libro de fórmulas: encantamientos, propiedades menores, tatuajes y peculiaridades escritos por el jugador. */
export default function FormulaBook({ formulas, onCreate, onUpdate, onDelete }) {
  const [kind, setKind] = useState('enchantment');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState(null); // null | 'new' | formula
  const [openId, setOpenId] = useState(null);

  const counts = useMemo(() => Object.fromEntries(KINDS.map((k) => [k.key, formulas.filter((f) => f.kind === k.key).length])), [formulas]);
  const shown = useMemo(() => {
    const q = normalize(search.trim());
    return formulas
      .filter((f) => f.kind === kind)
      .filter((f) => !q || normalize(`${f.name} ${f.description} ${f.source}`).includes(q))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [formulas, kind, search]);

  return (
    <section className="wk-book" aria-label="Formula book">
      <div className="wk-book__tabs" role="tablist">
        {KINDS.map((k) => (
          <button key={k.key} role="tab" aria-selected={kind === k.key} className={kind === k.key ? 'is-active' : ''} onClick={() => setKind(k.key)}>
            {k.label} <span>{counts[k.key]}</span>
          </button>
        ))}
      </div>
      <div className="wk-book__bar">
        <input className="wk-input" type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search the book…" aria-label="Search the book" />
        <button className="wk-btn wk-btn--gold" onClick={() => setEditing('new')}>
          + New {KINDS.find((k) => k.key === kind).one.toLowerCase()}
        </button>
      </div>

      {kind === 'minor_property' && (
        <details className="wk-dmg">
          <summary>
            Minor properties from the Dungeon Master's Guide <span>{OFFICIAL_MINOR_PROPERTIES.length}</span>
          </summary>
          <p className="wk-hint">They are always available when you start a project; you don't need to learn them. Add here only your own or the DM's homebrew ones.</p>
          <ul>
            {OFFICIAL_MINOR_PROPERTIES.map((p) => (
              <li key={p.id}>
                <strong>{p.name}</strong> <small>{p.summary}</small>
              </li>
            ))}
          </ul>
        </details>
      )}

      {shown.length ? (
        <ul className="wk-book__list">
          {shown.map((f) => {
            const open = openId === f.id;
            return (
              <li key={f.id} className={`wk-formula ${open ? 'is-open' : ''}`}>
                <button className="wk-formula__head" onClick={() => setOpenId(open ? null : f.id)} aria-expanded={open}>
                  <strong>{f.name}</strong>
                  {f.rarity && <span className={`wk-rarity wk-rarity--${f.rarity}`}>{rarityByKey(f.rarity)?.label ?? f.rarity}</span>}
                  {f.source && <small>{f.source}</small>}
                </button>
                {open && (
                  <div className="wk-formula__body">
                    <p>{f.description || <em>No description yet.</em>}</p>
                    <div className="wk-formula__actions">
                      <button className="wk-btn" onClick={() => setEditing(f)}>
                        Edit
                      </button>
                      <button
                        className="wk-icon-btn"
                        aria-label={`Delete ${f.name}`}
                        onClick={() => window.confirm(`Delete "${f.name}" from the book?`) && onDelete(f)}
                      >
                        <Icon name="trash" size={16} />
                      </button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="wk-empty">
          {search ? 'Nothing in the book matches.' : kind === 'minor_property' ? 'No homebrew minor properties yet.' : 'This chapter of the book is still blank.'}
        </p>
      )}

      {editing &&
        createPortal(
        <FormulaForm
          formula={editing === 'new' ? null : editing}
          kind={kind}
          onClose={() => setEditing(null)}
          onSave={async (data) => {
            if (editing === 'new') await onCreate(data);
            else await onUpdate(editing, data);
            setKind(data.kind);
            setEditing(null);
          }}
        />,
          document.body,
        )}
    </section>
  );
}

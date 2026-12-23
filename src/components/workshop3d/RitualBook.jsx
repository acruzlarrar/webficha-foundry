import { useEffect, useRef, useState } from 'react';
import { STATES, ritualCost } from '../../lib/enchant/ritual.js';
import { RARITIES, CATEGORIES, MAX_HELPERS, categoryByKey } from '../../lib/enchant/rules.js';
import { formatGold } from '../../lib/enchant/items.js';
import { gemColor } from '../../lib/enchant/workshop3d/models.js';

const PAGES = [
  ['items', 'Items'],
  ['formulas', 'Formulas'],
  ['details', 'Details'],
  ['components', 'Components'],
];
const normalize = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const START = [STATES.PLACED, STATES.DRY, STATES.WET, STATES.COMPONENTS];

/**
 * El libro del taller 3D: sus páginas son la forma accesible (teclado, lector de pantalla, móvil) de hacer cada
 * paso del ritual. Todo envía los mismos eventos que los gestos de la mesa.
 */
export default function RitualBook({ page, onPage, onClose, ritual, send, inventory, formulas, minorProps, knownSpells, purse, onDragItem }) {
  const headRef = useRef(null);
  const [search, setSearch] = useState('');
  const [ownText, setOwnText] = useState('');
  const draft = ritual.draft;
  const s = ritual.state;
  const started = START.includes(s);
  const cost = ritualCost(ritual);
  const category = categoryByKey(draft.category);

  useEffect(() => {
    headRef.current?.focus();
  }, [page]);

  const items = inventory.filter((i) => !search.trim() || normalize(i.name).includes(normalize(search.trim())));
  const isTattoo = draft.category === 'tattoo';
  const effectFormulas = formulas.filter((f) => f.kind === (isTattoo ? 'tattoo' : 'enchantment'));
  const chosen = new Set((draft.minorProperties ?? []).map((m) => m.id));
  const canInscribe = [STATES.PLACED, STATES.DRY, STATES.WET].includes(s);
  const set = (patch) => send({ type: 'SET_DETAILS', patch });

  return (
    <aside className="ws3d-book" aria-labelledby="ws3d-book-title">
      <header className="ws3d-book__head">
        <h3 id="ws3d-book-title" ref={headRef} tabIndex={-1}>
          Formula book
        </h3>
        <button type="button" className="ws3d-book__close" onClick={onClose} aria-label="Close the book">
          ×
        </button>
      </header>
      <nav className="ws3d-book__tabs" role="tablist" aria-label="Pages">
        {PAGES.map(([key, label]) => (
          <button key={key} role="tab" aria-selected={page === key} className={page === key ? 'is-active' : ''} onClick={() => onPage(key)}>
            {label}
          </button>
        ))}
      </nav>

      <div className="ws3d-book__page" role="tabpanel">
        {page === 'items' && (
          <>
            <p className="ws3d-book__lead">Drag an item onto the stand, or place it with its button.</p>
            <input className="ws3d-book__search" type="search" placeholder="Search the inventory" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search the inventory" />
            <ul className="ws3d-book__list">
              <li>
                <span className="ws3d-book__item ws3d-book__item--tattoo">Magic tattoo</span>
                <button type="button" className="wk-btn" onClick={() => send({ type: 'PLACE_ITEM', tattoo: true })} disabled={![STATES.IDLE, STATES.PLACED].includes(s)}>
                  Choose
                </button>
              </li>
              {items.map((item) => (
                <li key={item.id}>
                  <span
                    className="ws3d-book__item ws3d-book__item--drag"
                    onPointerDown={(e) => {
                      if (e.pointerType === 'touch' || ![STATES.IDLE, STATES.PLACED].includes(s)) return;
                      e.preventDefault();
                      onDragItem(item, e);
                    }}
                    title="Drag onto the stand"
                  >
                    {item.name}
                    {draft.baseItem?._id === item.id && <em> · on the stand</em>}
                  </span>
                  <button type="button" className="wk-btn" onClick={() => send({ type: 'PLACE_ITEM', itemId: item.id })} disabled={![STATES.IDLE, STATES.PLACED].includes(s)}>
                    Place
                  </button>
                </li>
              ))}
              {!items.length && <li className="ws3d-book__empty">Nothing by that name.</li>}
            </ul>
          </>
        )}

        {page === 'formulas' && (
          <>
            {!started && <p className="ws3d-book__lead">Place an item on the stand first.</p>}
            {started && !canInscribe && <p className="ws3d-book__lead">The scroll is already written. Cancel to start again.</p>}
            {canInscribe && <p className="ws3d-book__lead">Open a formula and the scroll appears. You can also write your own effect.</p>}
            <ul className="ws3d-book__list">
              {effectFormulas.map((f) => (
                <li key={f.id}>
                  <span className="ws3d-book__item">
                    <strong>{f.name}</strong>
                    {f.description && <small>{f.description}</small>}
                  </span>
                  <button type="button" className="wk-btn" onClick={() => send({ type: 'OPEN_FORMULA', formula: f })} disabled={!canInscribe} aria-pressed={draft.formulaId === f.id}>
                    {draft.formulaId === f.id ? 'Open' : 'Open it'}
                  </button>
                </li>
              ))}
              {!effectFormulas.length && <li className="ws3d-book__empty">No {isTattoo ? 'tattoo' : 'enchantment'} formulas yet. Write the effect below.</li>}
            </ul>
            <label className="ws3d-book__field">
              <span>Write your own effect</span>
              <textarea rows={3} value={ownText} onChange={(e) => setOwnText(e.target.value)} placeholder="What does the enchantment do?" disabled={!canInscribe} />
            </label>
            <button type="button" className="wk-btn wk-btn--gold" onClick={() => send({ type: 'TYPE_EFFECT', text: ownText })} disabled={!canInscribe || !ownText.trim()}>
              Put it on the scroll
            </button>
          </>
        )}

        {page === 'details' && (
          <>
            {!started && <p className="ws3d-book__lead">Place an item on the stand first.</p>}
            <fieldset className="ws3d-book__fields" disabled={!started}>
              <label className="ws3d-book__field">
                <span>Name</span>
                <input value={draft.name ?? ''} onChange={(e) => set({ name: e.target.value })} />
              </label>
              <label className="ws3d-book__field">
                <span>Kind of item</span>
                <select value={draft.category ?? ''} onChange={(e) => set({ category: e.target.value })}>
                  <option value="" disabled>
                    Choose…
                  </option>
                  {CATEGORIES.filter((c) => (isTattoo ? c.key === 'tattoo' : c.key !== 'tattoo')).map((c) => (
                    <option key={c.key} value={c.key}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </label>
              {category?.rarity !== false && (
                <label className="ws3d-book__field">
                  <span>Rarity</span>
                  <select value={draft.rarity ?? ''} onChange={(e) => set({ rarity: e.target.value })}>
                    {RARITIES.map((r) => (
                      <option key={r.key} value={r.key}>
                        {r.label} · {r.days} days · {formatGold(r.gold)}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label className="ws3d-book__field">
                <span>Helpers</span>
                <input type="number" min={0} max={MAX_HELPERS} value={draft.helpers ?? 0} onChange={(e) => set({ helpers: Math.max(0, Math.min(MAX_HELPERS, Number(e.target.value) || 0)) })} />
              </label>
              {!isTattoo && (
                <label className="ws3d-book__check">
                  <input type="checkbox" checked={!!draft.consumable} onChange={(e) => set({ consumable: e.target.checked })} /> Consumable (half the time and gold)
                </label>
              )}
              <label className="ws3d-book__check">
                <input type="checkbox" checked={!!draft.attunement} onChange={(e) => set({ attunement: e.target.checked })} /> Requires attunement
              </label>
              <label className="ws3d-book__field">
                <span>Spell it casts (optional)</span>
                <input list="ws3d-spells" value={draft.requiredSpell ?? ''} onChange={(e) => set({ requiredSpell: e.target.value })} />
                <datalist id="ws3d-spells">
                  {knownSpells.map((sp) => (
                    <option key={sp} value={sp} />
                  ))}
                </datalist>
              </label>
            </fieldset>
            {started && <Cost cost={cost} purse={purse} />}
          </>
        )}

        {page === 'components' && (
          <>
            <p className="ws3d-book__lead">
              {s === STATES.COMPONENTS
                ? 'Each gem in the circle is a minor property (+1 day, +25 gp). Pour the gold in the bowl to pay for the project.'
                : started
                  ? 'Write the scroll first; then the gems and the gold go in.'
                  : 'Place an item on the stand first.'}
            </p>
            <ul className="ws3d-book__gems">
              {minorProps.map((p) => {
                const on = chosen.has(p.id);
                return (
                  <li key={p.id}>
                    <button
                      type="button"
                      className={on ? 'is-active' : ''}
                      aria-pressed={on}
                      disabled={s !== STATES.COMPONENTS}
                      onClick={() => send(on ? { type: 'REMOVE_MINOR', id: p.id } : { type: 'ADD_MINOR', prop: p })}
                      title={p.description}
                    >
                      <i style={{ background: gemColor(p.id) }} aria-hidden="true" />
                      {p.name}
                    </button>
                  </li>
                );
              })}
            </ul>
            <div className="ws3d-book__gold">
              <span>
                Gold for the project: <strong>{formatGold(cost.goldTotal)}</strong> · in the purse {formatGold(purse)}
              </span>
              <button type="button" className="wk-btn wk-btn--gold" onClick={() => send({ type: 'PAY_GOLD' })} disabled={s !== STATES.COMPONENTS || ritual.paid}>
                {ritual.paid ? 'Paid' : 'Pour the gold'}
              </button>
            </div>
            {started && <Cost cost={cost} purse={purse} />}
          </>
        )}
      </div>
    </aside>
  );
}

function Cost({ cost, purse }) {
  return (
    <p className="ws3d-book__cost">
      <strong>{cost.daysTotal}</strong> days of work · <strong>{formatGold(cost.goldTotal)}</strong>
      {cost.goldTotal > purse && <span className="is-short"> · more than the purse</span>}
    </p>
  );
}

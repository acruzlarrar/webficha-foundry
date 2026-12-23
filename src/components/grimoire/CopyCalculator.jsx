import { useEffect, useMemo, useState } from 'react';
import { Icon } from '../Icons.jsx';
import { parseSpellList, copyCost, rebuildCost, levelLabel } from '../../lib/grimoire/spellbook.js';
import { HOURS_PER_DAY, SPELL_COPY } from '../../lib/enchant/rules.js';
import { storage } from '../../lib/app/storage.js';

const LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const gp = (n) => `${new Intl.NumberFormat('en-US').format(n)} gp`;

function Totals({ cost, note }) {
  return (
    <div className="gb-totals" aria-live="polite">
      <div>
        <strong>{cost.hours}</strong>
        <span>hours</span>
      </div>
      <div>
        <strong>{cost.days}</strong>
        <span>
          day{cost.days === 1 ? '' : 's'} of {HOURS_PER_DAY} h
        </span>
      </div>
      <div className="gb-totals__gold">
        <strong>{gp(cost.gold)}</strong>
        <span>ink & reagents</span>
      </div>
      <p>{note}</p>
    </div>
  );
}

/**
 * Calculadora de copiar conjuros (solo magos): copiar conjuros encontrados (2 h y 50 GP por nivel)
 * o rehacer el libro si se pierde (1 h y 10 GP por nivel). La lista de pendientes se guarda en este dispositivo.
 */
export default function CopyCalculator({ sheetId, bookSpells }) {
  const [mode, setMode] = useState('new');
  const [list, setList] = useState(() => storage.pendingCopies(sheetId));
  const [paste, setPaste] = useState('');
  const [name, setName] = useState('');
  const [level, setLevel] = useState(1);

  useEffect(() => {
    storage.savePendingCopies(sheetId, list);
  }, [sheetId, list]);

  const cost = useMemo(() => copyCost(list.filter((s) => s.level != null), bookSpells, 'new'), [list, bookSpells]);
  const rebuild = useMemo(() => rebuildCost(bookSpells), [bookSpells]);
  const byName = useMemo(() => new Map(cost.items.map((i) => [i.name, i])), [cost]);

  const addPasted = () => {
    const parsed = parseSpellList(paste);
    if (!parsed.length) return;
    setList((l) => [...l, ...parsed.filter((p) => !l.some((x) => x.name.toLowerCase() === p.name.toLowerCase()))]);
    setPaste('');
  };

  const addOne = (e) => {
    e.preventDefault();
    const n = name.trim();
    if (!n) return;
    setList((l) => (l.some((x) => x.name.toLowerCase() === n.toLowerCase()) ? l : [...l, { name: n, level }]));
    setName('');
  };

  const setLevelOf = (n, lv) => setList((l) => l.map((s) => (s.name === n ? { ...s, level: lv } : s)));

  return (
    <section className="gb-calc" aria-label="Copying spells">
      <div className="gb-calc__head">
        <h3>The copyist's desk</h3>
        <div className="wk-switch" role="tablist" aria-label="What to copy">
          <button role="tab" aria-selected={mode === 'new'} className={mode === 'new' ? 'is-active' : ''} onClick={() => setMode('new')}>
            Found spells
          </button>
          <button role="tab" aria-selected={mode === 'replace'} className={mode === 'replace' ? 'is-active' : ''} onClick={() => setMode('replace')}>
            Rebuild a lost book
          </button>
        </div>
      </div>

      {mode === 'new' ? (
        <>
          <div className="gb-calc__inputs">
            <label className="gb-calc__paste">
              <span>Paste the spells you found, one per line with their level</span>
              <textarea rows={4} value={paste} onChange={(e) => setPaste(e.target.value)} placeholder={'Counterspell, 3\nShield (1)\nGreater Invisibility - level 4'} />
              <button type="button" className="wk-btn" onClick={addPasted} disabled={!paste.trim()}>
                Add to the list
              </button>
            </label>
            <form className="gb-calc__one" onSubmit={addOne}>
              <span>Or add one</span>
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Spell name" aria-label="Spell name" maxLength={120} />
              <select value={level} onChange={(e) => setLevel(Number(e.target.value))} aria-label="Spell level">
                {LEVELS.map((l) => (
                  <option key={l} value={l}>
                    Level {l}
                  </option>
                ))}
              </select>
              <button type="submit" className="wk-btn" disabled={!name.trim()}>
                Add
              </button>
            </form>
          </div>

          {list.length ? (
            <ul className="gb-copylist">
              {list.map((s) => {
                const item = byName.get(s.name);
                return (
                  <li key={s.name} className={item?.known ? 'is-known' : ''}>
                    <span className="gb-copylist__name">{s.name}</span>
                    <select value={s.level ?? ''} onChange={(e) => setLevelOf(s.name, e.target.value === '' ? null : Number(e.target.value))} aria-label={`Level of ${s.name}`}>
                      <option value="">?</option>
                      <option value={0}>Cantrip</option>
                      {LEVELS.map((l) => (
                        <option key={l} value={l}>
                          {l}
                        </option>
                      ))}
                    </select>
                    <span className="gb-copylist__cost">
                      {s.level == null
                        ? 'Set the level'
                        : item?.known
                          ? 'Already in your book'
                          : s.level === 0
                            ? 'Cantrips are not copied'
                            : `${item.hours} h · ${gp(item.gold)}`}
                    </span>
                    <button type="button" className="wk-icon-btn" onClick={() => setList((l) => l.filter((x) => x.name !== s.name))} aria-label={`Remove ${s.name}`}>
                      <Icon name="close" size={14} />
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="wk-empty">Nothing to copy yet. Found a scroll or a rival's spellbook?</p>
          )}
          {list.length > 0 && (
            <div className="gb-calc__foot">
              <Totals cost={cost} note={`${SPELL_COPY.newSpell.hours} hours and ${gp(SPELL_COPY.newSpell.gold)} per spell level (PHB 2024). In 2024 the Illusionist gets free illusion spells instead of a discount.`} />
              <button type="button" className="wk-btn" onClick={() => setList([])}>
                Clear the list
              </button>
            </div>
          )}
        </>
      ) : (
        <>
          <p className="gb-calc__lead">If the book is lost, the spells you know can be copied into a new one, faster than learning them.</p>
          <Totals cost={rebuild} note={`${SPELL_COPY.replaceBook.hours} hour and ${gp(SPELL_COPY.replaceBook.gold)} per spell level, for every spell in the book.`} />
          <ul className="gb-copylist gb-copylist--rebuild">
            {rebuild.items.map((s) => (
              <li key={s.name}>
                <span className="gb-copylist__name">{s.name}</span>
                <span>{levelLabel(s.level)}</span>
                <span className="gb-copylist__cost">
                  {s.hours} h · {gp(s.gold)}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

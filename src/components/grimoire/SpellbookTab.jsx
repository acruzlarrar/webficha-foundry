import { useMemo, useState } from 'react';
import '../controls.css';
import './grimoire.css';
import Book from './Book.jsx';
import SchoolSeal from './SchoolSeal.jsx';
import CopyCalculator from './CopyCalculator.jsx';
import { SCHOOLS, bookSpells, filterSpells, isWizard, levelLabel } from '../../lib/grimoire/spellbook.js';

/** Pestaña Spellbook: la lista de conjuros como un libro, con filtros; para magos, además, la mesa de copista. */
export default function SpellbookTab({ sheet, onOpen }) {
  const spells = useMemo(() => bookSpells(sheet), [sheet]);
  const wizard = isWizard(sheet);
  const [view, setView] = useState('book');
  const [school, setSchool] = useState(null);
  const [level, setLevel] = useState(null);
  const [prepared, setPrepared] = useState(false);
  const [ritual, setRitual] = useState(false);
  const [concentration, setConcentration] = useState(false);
  const [query, setQuery] = useState('');

  const levels = useMemo(() => [...new Set(spells.map((s) => s.level))].sort((a, b) => a - b), [spells]);
  const schools = useMemo(() => SCHOOLS.filter((s) => spells.some((x) => x.schoolKey === s.key)), [spells]);
  const shown = useMemo(() => filterSpells(spells, { school, level, prepared, ritual, concentration, query }), [spells, school, level, prepared, ritual, concentration, query]);
  const filtering = school || level != null || prepared || ritual || concentration || query;

  return (
    <div className="tab-panel gb">
      <header className="gb-head">
        <div>
          <h3 className="gb-head__title">{wizard ? 'Spellbook' : 'Grimoire'}</h3>
          <p className="gb-head__meta">
            {spells.length} spell{spells.length === 1 ? '' : 's'}
            {sheet.header?.classes?.length ? ` · ${sheet.header.classes.map((c) => c.subclass ?? c.name).join(' / ')}` : ''}
          </p>
        </div>
        {wizard && (
          <div className="wk-switch" role="tablist" aria-label="Spellbook view">
            <button role="tab" aria-selected={view === 'book'} className={view === 'book' ? 'is-active' : ''} onClick={() => setView('book')}>
              The book
            </button>
            <button role="tab" aria-selected={view === 'copy'} className={view === 'copy' ? 'is-active' : ''} onClick={() => setView('copy')}>
              Copying
            </button>
          </div>
        )}
      </header>

      {view === 'copy' && wizard ? (
        <CopyCalculator sheetId={sheet.id} bookSpells={spells} />
      ) : (
        <>
          <div className="gb-filters">
            <div className="gb-schools" role="group" aria-label="School">
              {schools.map((s) => (
                <button
                  key={s.key}
                  type="button"
                  className={`gb-school ${school === s.key ? 'is-active' : ''}`}
                  aria-pressed={school === s.key}
                  onClick={() => setSchool(school === s.key ? null : s.key)}
                  title={s.label}
                >
                  <SchoolSeal school={s.key} size={30} />
                  <span>{s.label}</span>
                </button>
              ))}
            </div>
            <div className="gb-filters__row">
              <div className="wk-pills" role="group" aria-label="Level">
                <button type="button" className={level == null ? 'is-active' : ''} aria-pressed={level == null} onClick={() => setLevel(null)}>
                  All
                </button>
                {levels.map((l) => (
                  <button type="button" key={l} className={level === l ? 'is-active' : ''} aria-pressed={level === l} onClick={() => setLevel(level === l ? null : l)}>
                    {l === 0 ? 'Cantrips' : l}
                  </button>
                ))}
              </div>
              <div className="wk-pills" role="group" aria-label="Show only">
                <button type="button" className={prepared ? 'is-active' : ''} aria-pressed={prepared} onClick={() => setPrepared(!prepared)}>
                  Prepared
                </button>
                <button type="button" className={ritual ? 'is-active' : ''} aria-pressed={ritual} onClick={() => setRitual(!ritual)}>
                  Ritual
                </button>
                <button type="button" className={concentration ? 'is-active' : ''} aria-pressed={concentration} onClick={() => setConcentration(!concentration)}>
                  Concentration
                </button>
              </div>
              <input className="wk-input gb-search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search the book…" aria-label="Search the book" />
            </div>
            {filtering && (
              <p className="gb-filters__count">
                {shown.length} of {spells.length}
                {level != null ? ` · ${levelLabel(level)}` : ''}
                <button
                  type="button"
                  className="link-button"
                  onClick={() => {
                    setSchool(null);
                    setLevel(null);
                    setPrepared(false);
                    setRitual(false);
                    setConcentration(false);
                    setQuery('');
                  }}
                >
                  Clear filters
                </button>
              </p>
            )}
          </div>
          <Book spells={shown} onOpen={onOpen} />
        </>
      )}
    </div>
  );
}

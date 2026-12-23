import { Suspense, lazy, useMemo, useState } from 'react';
import SheetHeader from './SheetHeader.jsx';
import CombatBlock from './CombatBlock.jsx';
import { Abilities, Saves, Skills, Proficiencies } from './AbilityColumn.jsx';
import { AttacksTab, FeaturesTab, SpellsTab, InventoryTab, BiographyTab } from './Tabs.jsx';
import DetailPanel from './DetailPanel.jsx';
import StickyLayer from './StickyLayer.jsx';
import { useSlidingIndicator, useSwipe } from './fx.jsx';
import { hasSpells } from '../lib/grimoire/spellbook.js';

// Pestañas que solo existen en algunas fichas; su código se descarga al abrirlas.
const WorkshopTab = lazy(() => import('./workshop/WorkshopTab.jsx'));
const SpellbookTab = lazy(() => import('./grimoire/SpellbookTab.jsx'));

const TABS = [
  ['attacks', 'Attacks', AttacksTab],
  ['features', 'Features', FeaturesTab],
  ['spells', 'Spells', SpellsTab],
  ['inventory', 'Inventory', InventoryTab],
  ['bio', 'Biography', BiographyTab],
];

function StateToggles({ toggles, onToggle }) {
  if (!toggles.length) return null;
  return (
    <section className="toggles reveal" style={{ '--i': 0 }} aria-label="Simulated effects" data-note-anchor="toggles">
      <span className="toggles__label">Simulate</span>
      {toggles.map((t) => (
        <label key={t.id} className={`switch ${t.active ? 'switch--on' : ''}`} title={t.source ? `From: ${t.source}` : undefined}>
          <input type="checkbox" checked={t.active} onChange={() => onToggle(t.id)} />
          <span className="switch__track">
            <span className="switch__thumb" />
          </span>
          <span className="switch__text">{t.name}</span>
        </label>
      ))}
    </section>
  );
}

export default function Sheet({ sheet, portrait, onPortrait, onToggle, notesStore, notesVisible = true, onNotesVisible = () => {}, workshop = null }) {
  const [tab, setTab] = useState('attacks');
  const [detail, setDetail] = useState(null);
  // Spellbook: en las fichas con conjuros (justo después de Spells). Workshop: solo con el permiso 'enchanting'.
  const withSpells = hasSpells(sheet);
  const tabs = useMemo(() => {
    const list = [...TABS];
    if (withSpells) list.splice(list.findIndex(([key]) => key === 'spells') + 1, 0, ['spellbook', 'Spellbook', SpellbookTab]);
    if (workshop) list.push(['workshop', 'Workshop', WorkshopTab]);
    return list;
  }, [workshop, withSpells]);
  const Active = (tabs.find(([key]) => key === tab) ?? tabs[0])[2];
  const [navRef, indicator] = useSlidingIndicator(tab);
  const index = Math.max(0, tabs.findIndex(([key]) => key === tab));
  const swipe = useSwipe(
    () => setTab(tabs[Math.min(tabs.length - 1, index + 1)][0]),
    () => setTab(tabs[Math.max(0, index - 1)][0]),
  );
  const anyActive = sheet.toggles.some((t) => t.active);

  return (
    <div className="sheet-page" data-note-anchor="page">
      <main className={`sheet ${anyActive ? 'sheet--altered' : ''}`}>
        <SheetHeader sheet={sheet} portrait={portrait} onPortrait={onPortrait} onOpen={setDetail} />
        <StateToggles toggles={sheet.toggles} onToggle={onToggle} />

        <div className="sheet-grid">
          <div className="sheet-grid__side">
            <Abilities sheet={sheet} />
            <Saves sheet={sheet} />
            <Skills sheet={sheet} />
            <Proficiencies sheet={sheet} />
          </div>
          <div className="sheet-grid__main">
            <CombatBlock sheet={sheet} />
            <section className="card tabs-card reveal" style={{ '--i': 2 }} data-note-anchor="tabs">
              <nav className="tabs" role="tablist" ref={navRef}>
                <span className="tabs__indicator" style={indicator} aria-hidden="true" />
                {tabs.map(([key, labelText]) => (
                  <button
                    key={key}
                    role="tab"
                    aria-selected={tab === key}
                    className={`tab ${tab === key ? 'tab--active' : ''}`}
                    onClick={() => setTab(key)}
                  >
                    {labelText}
                  </button>
                ))}
              </nav>
              <div className="tab-swipe" {...swipe}>
                <div key={tab} className="tab-enter">
                  <Suspense fallback={<p className="empty">Opening…</p>}>
                    <Active sheet={sheet} onOpen={setDetail} workshop={workshop} />
                  </Suspense>
                </div>
              </div>
            </section>
          </div>
        </div>

        <DetailPanel item={detail} onClose={() => setDetail(null)} />
      </main>
      {notesStore && <StickyLayer notesStore={notesStore} visible={notesVisible} onVisible={onNotesVisible} />}
    </div>
  );
}

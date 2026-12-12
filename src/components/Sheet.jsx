import { useState } from 'react';
import SheetHeader from './SheetHeader.jsx';
import CombatBlock from './CombatBlock.jsx';
import { Abilities, Saves, Skills, Proficiencies } from './AbilityColumn.jsx';
import { AttacksTab, FeaturesTab, SpellsTab, InventoryTab, BiographyTab } from './Tabs.jsx';
import DetailPanel from './DetailPanel.jsx';
import StickyLayer from './StickyLayer.jsx';
import { useSlidingIndicator, useSwipe } from './fx.jsx';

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

export default function Sheet({ sheet, portrait, onPortrait, onToggle, notesStore, notesVisible = true, onNotesVisible = () => {} }) {
  const [tab, setTab] = useState('attacks');
  const [detail, setDetail] = useState(null);
  const Active = (TABS.find(([key]) => key === tab) ?? TABS[0])[2];
  const [navRef, indicator] = useSlidingIndicator(tab);
  const index = TABS.findIndex(([key]) => key === tab);
  const swipe = useSwipe(
    () => setTab(TABS[Math.min(TABS.length - 1, index + 1)][0]),
    () => setTab(TABS[Math.max(0, index - 1)][0]),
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
                {TABS.map(([key, labelText]) => (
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
                  <Active sheet={sheet} onOpen={setDetail} />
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

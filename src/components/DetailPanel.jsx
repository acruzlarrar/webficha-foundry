import { useEffect, useMemo, useRef } from 'react';
import { Icon, ItemImage, Divider } from './Icons.jsx';
import { Uses } from './Tabs.jsx';
import { enrichHTML } from '../lib/foundry/enrichers.js';
import { formatMod } from '../lib/app/format.js';
import { SPELL_LEVELS, ABILITIES } from '../lib/foundry/labels.js';

const TYPE_LABELS = {
  weapon: 'Weapon',
  equipment: 'Equipment',
  consumable: 'Consumable',
  tool: 'Tool',
  loot: 'Loot',
  container: 'Container',
  backpack: 'Container',
  feat: 'Feature',
  spell: 'Spell',
  class: 'Class',
  subclass: 'Subclass',
  race: 'Species',
  background: 'Background',
};

function facts(item) {
  const out = [];
  if (item.type === 'weapon') {
    out.push(['Attack', formatMod(item.attack)]);
    if (item.damage) out.push(['Damage', `${item.damage.formula ?? '—'} ${item.damage.types ?? ''}`]);
    if (item.damage?.crit) out.push(['Critical', item.damage.crit]);
    if (item.versatile) out.push(['Two-handed', `${item.versatile.formula} ${item.versatile.types ?? ''}`]);
    out.push(['Range', item.range]);
    if (item.mastery) out.push(['Mastery', item.mastery]);
    if (item.properties?.length) out.push(['Properties', item.properties.join(', ')]);
  }
  if (item.type === 'spell') {
    out.push(['Level', item.level === 0 ? 'Cantrip' : SPELL_LEVELS[item.level]]);
    if (item.school) out.push(['School', item.school]);
    if (item.activation) out.push(['Casting time', item.activation]);
    if (item.range) out.push(['Range', item.range]);
    if (item.components) out.push(['Components', item.materials ? `${item.components} (${item.materials})` : item.components]);
    if (item.ability) out.push(['Ability', ABILITIES[item.ability]?.name ?? item.ability]);
    if (item.dc != null) out.push(['Save DC', item.dc]);
    out.push(['Method', item.methodLabel]);
  }
  if (item.type === 'feat' && item.activation) out.push(['Activation', item.activation]);
  if (item.requirements) out.push(['Requirements', item.requirements]);
  if (item.quantity != null && item.type !== 'weapon') out.push(['Quantity', item.quantity]);
  if (item.weight) out.push(['Weight', `${item.weight} lb`]);
  if (item.rarity) out.push(['Rarity', item.rarity]);
  return out;
}

export default function DetailPanel({ item, onClose }) {
  const closeRef = useRef(null);
  const html = useMemo(() => (item ? enrichHTML(item.description) : ''), [item]);

  useEffect(() => {
    if (!item) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    closeRef.current?.focus();
    document.body.classList.add('no-scroll');
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.classList.remove('no-scroll');
    };
  }, [item, onClose]);

  if (!item) return null;
  const rows = facts(item);

  return (
    <div className="panel-backdrop" onClick={onClose}>
      <aside className="panel" role="dialog" aria-modal="true" aria-label={item.name} onClick={(e) => e.stopPropagation()}>
        <header className="panel__header">
          <ItemImage item={item} size={52} />
          <div className="panel__title">
            <span className="panel__type">{TYPE_LABELS[item.type] ?? item.type}</span>
            <h2>{item.name}</h2>
          </div>
          <button ref={closeRef} className="icon-button" onClick={onClose} aria-label="Close">
            <Icon name="close" />
          </button>
        </header>
        <div className="panel__body">
          {(rows.length > 0 || item.uses) && (
            <dl className="facts">
              {rows.map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
              {item.uses && (
                <div>
                  <dt>Uses</dt>
                  <dd>
                    <Uses uses={item.uses} />
                  </dd>
                </div>
              )}
            </dl>
          )}
          {rows.length > 0 && html && <Divider />}
          {html ? <div className="prose" dangerouslySetInnerHTML={{ __html: html }} /> : <p className="empty">No description.</p>}
        </div>
      </aside>
    </div>
  );
}

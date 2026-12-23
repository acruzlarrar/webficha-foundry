import { useState } from 'react';
import { ItemImage, Icon } from '../Icons.jsx';
import { progress } from '../../lib/enchant/projects.js';
import { HOURS_PER_DAY, rarityByKey, categoryByKey } from '../../lib/enchant/rules.js';
import { baseItemView, formatGold } from '../../lib/enchant/items.js';
import { knowsSpell } from '../../lib/enchant/projects.js';

const STATUS_LABEL = { planned: 'Planned', in_progress: 'In progress', done: 'Finished', abandoned: 'Abandoned' };
const RUNES = ['ᚠ', 'ᚱ', 'ᛉ', 'ᛟ', 'ᚨ', 'ᛞ', 'ᛊ', 'ᚹ'];

/** Destello y runas que suben cuando un proyecto se termina (con movimiento reducido, solo el brillo del borde). */
function Celebration() {
  return (
    <span className="wk-celebrate" aria-hidden="true">
      <span className="wk-celebrate__flash" />
      {RUNES.map((r, i) => (
        <span key={i} className="wk-celebrate__rune" style={{ '--i': i }}>
          {r}
        </span>
      ))}
    </span>
  );
}

export function TattooMark({ size = 40 }) {
  return (
    <span className="item-img item-img--icon wk-tattoo" style={{ width: size, height: size }} aria-hidden="true">
      <svg width={size * 0.6} height={size * 0.6} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 3c-3 4-6 6-6 10a6 6 0 0 0 12 0c0-4-3-6-6-10Z" />
        <path d="M9 14c1.5 1 4.5 1 6 0M12 9v8" />
      </svg>
    </span>
  );
}

export default function ProjectCard({ project, knownSpells, celebrating, onEdit, onUpdate, onDelete, onExport }) {
  const [pay, setPay] = useState('');
  const p = progress(project);
  const rarity = rarityByKey(project.rarity);
  const category = categoryByKey(project.category);
  const base = baseItemView(project.baseItem);
  const spellKnown = project.requiredSpell ? knowsSpell(project.requiredSpell, knownSpells) : null;
  const goldLeft = Math.max(0, project.goldTotal - project.goldPaid);
  const active = project.status === 'planned' || project.status === 'in_progress';

  const recordPayment = (e) => {
    e.preventDefault();
    const amount = Math.max(0, Math.floor(Number(pay) || 0));
    if (!amount) return;
    onUpdate({ goldPaid: Math.min(project.goldTotal, project.goldPaid + amount) });
    setPay('');
  };

  return (
    <article className={`wk-card wk-card--${project.status} ${celebrating ? 'is-celebrating' : ''}`} data-rarity={project.rarity ?? 'none'}>
      {celebrating && <Celebration />}
      <header className="wk-card__head">
        {project.category === 'tattoo' ? <TattooMark size={44} /> : base ? <ItemImage item={base} size={44} /> : <TattooMark size={44} />}
        <div className="wk-card__title">
          <h4>{project.name}</h4>
          <p>
            {project.category === 'tattoo' ? 'On the skin' : base?.name ?? 'No base item'} · {category?.label ?? project.category}
            {project.consumable && ' · consumable'}
            {project.helpers > 0 && ` · ${project.helpers} helper${project.helpers === 1 ? '' : 's'}`}
            {project.attunement && ' · attunement'}
          </p>
        </div>
        <span className={`wk-rarity wk-rarity--${project.rarity ?? 'none'}`}>{rarity?.label ?? 'Minor'}</span>
      </header>

      {project.effect && <p className="wk-card__effect">{project.effect}</p>}
      {project.minorProperties?.length > 0 && (
        <ul className="wk-chips" aria-label="Minor properties">
          {project.minorProperties.map((m, i) => (
            <li key={i} title={m.description || undefined}>
              {m.name ?? m}
            </li>
          ))}
        </ul>
      )}

      <div className="wk-progress" role="progressbar" aria-valuemin={0} aria-valuemax={p.total} aria-valuenow={p.done} aria-label={`${p.done} of ${p.total} days`}>
        <span className="wk-progress__fill" style={{ width: `${p.percent}%` }} />
      </div>
      <div className="wk-card__stats">
        <span>
          <strong>
            {p.done} / {p.total}
          </strong>{' '}
          days · {p.percent}%
        </span>
        {active && p.remaining > 0 && <span>{p.remaining * HOURS_PER_DAY} h of work left</span>}
        <span className={goldLeft ? '' : 'is-paid'}>
          <strong>{formatGold(project.goldPaid)}</strong> of {formatGold(project.goldTotal)} paid
        </span>
        <span className={`wk-status wk-status--${project.status}`}>{STATUS_LABEL[project.status]}</span>
      </div>

      {project.requiredSpell && (
        <p className={`wk-spell ${spellKnown ? 'is-known' : 'is-missing'}`}>
          {spellKnown ? '✓' : '!'} Casts <em>{project.requiredSpell}</em>
          {spellKnown ? ' — on this sheet' : ' — not on this sheet'}
        </p>
      )}

      <footer className="wk-card__actions">
        {active && goldLeft > 0 && (
          <form className="wk-pay" onSubmit={recordPayment}>
            <input type="number" min="1" max={goldLeft} value={pay} onChange={(e) => setPay(e.target.value)} placeholder="gp" aria-label="Gold to pay" />
            <button className="wk-btn" type="submit" disabled={!pay}>
              Pay
            </button>
          </form>
        )}
        <span className="wk-card__spacer" />
        {project.status === 'done' && onExport && (
          <button className="wk-btn wk-btn--gold" onClick={() => onExport(project)}>
            Export to Foundry
          </button>
        )}
        {active && (
          <button className="wk-btn" onClick={() => onUpdate({ status: 'done', daysDone: project.daysTotal })} title="Mark as finished">
            Finish
          </button>
        )}
        {project.status === 'abandoned' ? (
          <button className="wk-btn" onClick={() => onUpdate({ status: project.daysDone ? 'in_progress' : 'planned' })}>
            Resume
          </button>
        ) : (
          active && (
            <button className="wk-btn" onClick={() => onUpdate({ status: 'abandoned' })}>
              Abandon
            </button>
          )
        )}
        <button className="wk-btn" onClick={() => onEdit(project)}>
          Edit
        </button>
        <button className="wk-icon-btn" onClick={() => onDelete(project)} aria-label={`Delete ${project.name}`}>
          <Icon name="trash" size={16} />
        </button>
      </footer>
    </article>
  );
}

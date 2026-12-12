import { ModeBadge, ProfMark } from './Icons.jsx';
import { NumberTicker, SpotlightCard } from './fx.jsx';
import { Rollable } from './dice/DiceProvider.jsx';
import { formatMod } from '../lib/app/format.js';
import { withBonus } from '../lib/dice/roll.js';

const d20 = (label, bonus, kind, mode = 0) => ({ label, formula: withBonus('1d20', bonus), kind, mode });
import { ABILITY_ORDER } from '../lib/foundry/labels.js';

export function Abilities({ sheet }) {
  return (
    <SpotlightCard className="reveal abilities" style={{ '--i': 2 }} aria-label="Ability scores" data-note-anchor="abilities">
      <h2 className="card__title">Abilities</h2>
      <div className="ability-grid">
        {ABILITY_ORDER.map((key) => {
          const a = sheet.abilities[key];
          return (
            <Rollable
              key={key}
              className="ability"
              request={d20(`${a.name} check`, a.check, 'check', a.checkMode)}
              title={`Roll a ${a.name} check`}
            >
              <span className="ability__abbr">{a.abbr}</span>
              <span className="ability__mod"><NumberTicker value={a.mod} format={formatMod} /></span>
              <span className="ability__score">{a.value}</span>
              {a.checkMode !== 0 && (
                <span className="ability__mode">
                  <ModeBadge mode={a.checkMode} />
                </span>
              )}
            </Rollable>
          );
        })}
      </div>
    </SpotlightCard>
  );
}

export function Saves({ sheet }) {
  return (
    <SpotlightCard className="reveal" style={{ '--i': 3 }} aria-label="Saving throws" data-note-anchor="saves">
      <h2 className="card__title">Saving Throws</h2>
      <ul className="check-list check-list--two">
        {sheet.saves.map((s) => (
          <li key={s.key}>
            <Rollable className="check" request={d20(`${s.name} save`, s.total, 'save', s.mode)}>
              <ProfMark value={s.proficient ? 1 : 0} />
              <span className="check__name" title={s.name}>{s.name}</span>
              <ModeBadge mode={s.mode} />
              <span className="check__value"><NumberTicker value={s.total} format={formatMod} /></span>
            </Rollable>
          </li>
        ))}
      </ul>
    </SpotlightCard>
  );
}

export function Skills({ sheet }) {
  return (
    <SpotlightCard className="reveal" style={{ '--i': 4 }} aria-label="Skills" data-note-anchor="skills">
      <h2 className="card__title">Skills</h2>
      <ul className="check-list">
        {sheet.skills.map((s) => (
          <li key={s.key}>
            <Rollable className={`check ${s.value > 0 ? 'check--prof' : ''}`} request={d20(s.name, s.total, 'check', s.mode)}>
              <ProfMark value={s.value} />
              <span className="check__name">
                {s.name} <span className="check__ability">{s.abilityAbbr}</span>
              </span>
              <ModeBadge mode={s.mode} />
              <span className="check__value"><NumberTicker value={s.total} format={formatMod} /></span>
            </Rollable>
          </li>
        ))}
      </ul>
      <div className="passives">
        <div>
          <span className="passives__value"><NumberTicker value={sheet.passives.perception} /></span>
          <span className="passives__label">Passive Perception</span>
        </div>
        <div>
          <span className="passives__value">{sheet.passives.insight}</span>
          <span className="passives__label">Passive Insight</span>
        </div>
        <div>
          <span className="passives__value">{sheet.passives.investigation}</span>
          <span className="passives__label">Passive Investigation</span>
        </div>
      </div>
    </SpotlightCard>
  );
}

function TraitRow({ label, values }) {
  if (!values?.length) return null;
  return (
    <div className="trait-row">
      <dt>{label}</dt>
      <dd>{values.join(', ')}</dd>
    </div>
  );
}

export function Proficiencies({ sheet }) {
  const { traits, senses } = sheet;
  return (
    <SpotlightCard className="reveal" style={{ '--i': 5 }} aria-label="Senses and proficiencies" data-note-anchor="proficiencies">
      <h2 className="card__title">Senses & Proficiencies</h2>
      <dl className="traits">
        <TraitRow label="Senses" values={senses.map((s) => (s.value ? `${s.label} ${s.value} ${s.units}` : s.label))} />
        <TraitRow label="Resistances" values={traits.dr} />
        <TraitRow label="Immunities" values={traits.di} />
        <TraitRow label="Vulnerabilities" values={traits.dv} />
        <TraitRow label="Condition immunities" values={traits.ci} />
        <TraitRow label="Languages" values={traits.languages} />
        <TraitRow label="Weapons" values={traits.weapons} />
        <TraitRow label="Armor" values={traits.armor} />
        <TraitRow label="Tools" values={traits.tools.map((t) => (t.expertise ? `${t.name} (expertise)` : t.name))} />
      </dl>
    </SpotlightCard>
  );
}

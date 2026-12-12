import { ModeBadge, ProfMark } from './Icons.jsx';
import { NumberTicker, SpotlightCard } from './fx.jsx';
import { formatMod } from '../lib/app/format.js';
import { ABILITY_ORDER } from '../lib/foundry/labels.js';

export function Abilities({ sheet }) {
  return (
    <SpotlightCard className="reveal abilities" style={{ '--i': 2 }} aria-label="Características">
      <h2 className="card__title">Características</h2>
      <div className="ability-grid">
        {ABILITY_ORDER.map((key) => {
          const a = sheet.abilities[key];
          return (
            <div key={key} className="ability" title={a.name}>
              <span className="ability__abbr">{a.abbr}</span>
              <span className="ability__mod"><NumberTicker value={a.mod} format={formatMod} /></span>
              <span className="ability__score">{a.value}</span>
              {a.checkMode !== 0 && (
                <span className="ability__mode">
                  <ModeBadge mode={a.checkMode} />
                </span>
              )}
            </div>
          );
        })}
      </div>
    </SpotlightCard>
  );
}

export function Saves({ sheet }) {
  return (
    <SpotlightCard className="reveal" style={{ '--i': 3 }} aria-label="Tiradas de salvación">
      <h2 className="card__title">Salvaciones</h2>
      <ul className="check-list check-list--two">
        {sheet.saves.map((s) => (
          <li key={s.key} className="check">
            <ProfMark value={s.proficient ? 1 : 0} />
            <span className="check__name">{s.name}</span>
            <ModeBadge mode={s.mode} />
            <span className="check__value"><NumberTicker value={s.total} format={formatMod} /></span>
          </li>
        ))}
      </ul>
    </SpotlightCard>
  );
}

export function Skills({ sheet }) {
  return (
    <SpotlightCard className="reveal" style={{ '--i': 4 }} aria-label="Habilidades">
      <h2 className="card__title">Habilidades</h2>
      <ul className="check-list">
        {sheet.skills.map((s) => (
          <li key={s.key} className={`check ${s.value > 0 ? 'check--prof' : ''}`}>
            <ProfMark value={s.value} />
            <span className="check__name">
              {s.name} <span className="check__ability">{s.abilityAbbr}</span>
            </span>
            <ModeBadge mode={s.mode} />
            <span className="check__value"><NumberTicker value={s.total} format={formatMod} /></span>
          </li>
        ))}
      </ul>
      <div className="passives">
        <div>
          <span className="passives__value"><NumberTicker value={sheet.passives.perception} /></span>
          <span className="passives__label">Percepción pasiva</span>
        </div>
        <div>
          <span className="passives__value">{sheet.passives.insight}</span>
          <span className="passives__label">Perspicacia pasiva</span>
        </div>
        <div>
          <span className="passives__value">{sheet.passives.investigation}</span>
          <span className="passives__label">Investigación pasiva</span>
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
    <SpotlightCard className="reveal" style={{ '--i': 5 }} aria-label="Rasgos y competencias">
      <h2 className="card__title">Sentidos y competencias</h2>
      <dl className="traits">
        <TraitRow label="Sentidos" values={senses.map((s) => (s.value ? `${s.label} ${s.value} ${s.units}` : s.label))} />
        <TraitRow label="Resistencias" values={traits.dr} />
        <TraitRow label="Inmunidades" values={traits.di} />
        <TraitRow label="Vulnerabilidades" values={traits.dv} />
        <TraitRow label="Inmune a estados" values={traits.ci} />
        <TraitRow label="Idiomas" values={traits.languages} />
        <TraitRow label="Armas" values={traits.weapons} />
        <TraitRow label="Armaduras" values={traits.armor} />
        <TraitRow label="Herramientas" values={traits.tools.map((t) => (t.expertise ? `${t.name} (pericia)` : t.name))} />
      </dl>
    </SpotlightCard>
  );
}

import { ModeBadge } from './Icons.jsx';
import { NumberTicker, SpotlightCard } from './fx.jsx';
import { Rollable } from './dice/DiceProvider.jsx';
import { formatMod } from '../lib/app/format.js';
import { withBonus } from '../lib/dice/roll.js';

function Stat({ label, value, sub, className = '', request, children }) {
  const Tag = request ? Rollable : 'div';
  return (
    <Tag className={`stat ${className}`} request={request}>
      <span className="stat__label">{label}</span>
      <span className="stat__value">{value}</span>
      {sub && <span className="stat__sub">{sub}</span>}
      {children}
    </Tag>
  );
}

function Pips({ count, filled, kind }) {
  return (
    <span className={`pips pips--${kind}`}>
      {Array.from({ length: count }, (_, i) => (
        <span key={i} className={`pip ${i < filled ? 'pip--on' : ''}`} />
      ))}
    </span>
  );
}

export default function CombatBlock({ sheet }) {
  const { hp, ac, initiative, movement, hitDice, death } = sheet;
  const walk = movement.find((m) => m.key === 'walk');
  const otherMoves = movement.filter((m) => m.key !== 'walk');
  const hpRatio = hp.max ? Math.max(0, Math.min(1, hp.value / hp.max)) : 0;

  return (
    <SpotlightCard className="combat reveal" style={{ '--i': 1 }} aria-label="Combat" data-note-anchor="combat">
      <div className="combat__row">
        <Stat label="Armor Class" value={ac.value == null ? '—' : <NumberTicker value={ac.value} />} sub={ac.shield ? `${ac.source} + shield` : ac.source} className="stat--shield" />
        <Stat
          label="Initiative"
          value={<NumberTicker value={initiative.total} format={formatMod} />}
          request={{ label: 'Initiative', formula: withBonus('1d20', initiative.total), kind: 'initiative', mode: initiative.mode }}
        >
          <ModeBadge mode={initiative.mode} />
        </Stat>
        <Stat
          label="Speed"
          value={walk ? <NumberTicker value={walk.value} /> : '—'}
          sub={[walk?.units, ...otherMoves.map((m) => `${m.label.toLowerCase()} ${m.value}`)].filter(Boolean).join(' · ')}
        />
        <Stat label="Proficiency" value={formatMod(sheet.prof)} />
      </div>

      <div className="hp">
        <div className="hp__head">
          <span className="stat__label">Hit Points</span>
          {hp.temp > 0 && <span className="hp__temp">+{hp.temp} temp</span>}
        </div>
        <div className="hp__numbers">
          <span className="hp__value"><NumberTicker value={hp.value} /></span>
          <span className="hp__sep">/</span>
          <span className="hp__max"><NumberTicker value={hp.max} /></span>
        </div>
        <div className="hp__bar" role="meter" aria-valuemin={0} aria-valuemax={hp.max} aria-valuenow={hp.value}>
          <span style={{ width: `${hpRatio * 100}%` }} />
        </div>
      </div>

      <div className="combat__row combat__row--small">
        <div className="mini">
          <span className="stat__label">Hit Dice</span>
          <span className="mini__value">
            {hitDice.length
              ? hitDice.map((h) => (
                  <Rollable
                    key={h.class}
                    className="mini__roll"
                    request={{
                      label: `Hit Die (${h.class})`,
                      formula: withBonus(`1${h.denomination}`, sheet.abilities.con.mod),
                      kind: 'healing',
                      types: 'HP',
                    }}
                    title={`Spend a hit die: 1${h.denomination} + CON`}
                  >
                    {h.value}/{h.max}
                    {h.denomination}
                  </Rollable>
                ))
              : '—'}
          </span>
        </div>
        <div className="mini">
          <span className="stat__label">Death Saves</span>
          <span className="death">
            <span title="Successes">
              <Pips count={3} filled={death.success} kind="success" />
            </span>
            <span title="Failures">
              <Pips count={3} filled={death.failure} kind="failure" />
            </span>
          </span>
          <Rollable className="mini__action" request={{ label: 'Death saving throw', formula: '1d20', kind: 'death' }}>
            Roll
          </Rollable>
        </div>
        {(sheet.inspiration || sheet.exhaustion > 0) && (
          <div className="mini">
            <span className="stat__label">Status</span>
            <span className="mini__value">
              {[sheet.inspiration && 'Heroic Inspiration', sheet.exhaustion > 0 && `Exhaustion ${sheet.exhaustion}`]
                .filter(Boolean)
                .join(' · ')}
            </span>
          </div>
        )}
      </div>
    </SpotlightCard>
  );
}

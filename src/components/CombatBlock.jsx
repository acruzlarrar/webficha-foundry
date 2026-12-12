import { ModeBadge } from './Icons.jsx';
import { NumberTicker, SpotlightCard } from './fx.jsx';
import { formatMod } from '../lib/app/format.js';

function Stat({ label, value, sub, className = '', children }) {
  return (
    <div className={`stat ${className}`}>
      <span className="stat__label">{label}</span>
      <span className="stat__value">{value}</span>
      {sub && <span className="stat__sub">{sub}</span>}
      {children}
    </div>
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
    <SpotlightCard className="combat reveal" style={{ '--i': 1 }} aria-label="Combate">
      <div className="combat__row">
        <Stat label="CA" value={ac.value == null ? '—' : <NumberTicker value={ac.value} />} sub={ac.shield ? `${ac.source} + escudo` : ac.source} className="stat--shield" />
        <Stat label="Iniciativa" value={<NumberTicker value={initiative.total} format={formatMod} />}>
          <ModeBadge mode={initiative.mode} />
        </Stat>
        <Stat
          label="Velocidad"
          value={walk ? <NumberTicker value={walk.value} /> : '—'}
          sub={[walk?.units, ...otherMoves.map((m) => `${m.label.toLowerCase()} ${m.value}`)].filter(Boolean).join(' · ')}
        />
        <Stat label="Competencia" value={formatMod(sheet.prof)} />
      </div>

      <div className="hp">
        <div className="hp__head">
          <span className="stat__label">Puntos de golpe</span>
          {hp.temp > 0 && <span className="hp__temp">+{hp.temp} temporales</span>}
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
          <span className="stat__label">Dados de golpe</span>
          <span className="mini__value">
            {hitDice.length
              ? hitDice.map((h) => `${h.value}/${h.max}${h.denomination}`).join(' + ')
              : '—'}
          </span>
        </div>
        <div className="mini">
          <span className="stat__label">Salvaciones contra muerte</span>
          <span className="death">
            <span title="Éxitos">
              <Pips count={3} filled={death.success} kind="success" />
            </span>
            <span title="Fallos">
              <Pips count={3} filled={death.failure} kind="failure" />
            </span>
          </span>
        </div>
        {(sheet.inspiration || sheet.exhaustion > 0) && (
          <div className="mini">
            <span className="stat__label">Estado</span>
            <span className="mini__value">
              {[sheet.inspiration && 'Inspiración', sheet.exhaustion > 0 && `Agotamiento ${sheet.exhaustion}`]
                .filter(Boolean)
                .join(' · ')}
            </span>
          </div>
        )}
      </div>
    </SpotlightCard>
  );
}

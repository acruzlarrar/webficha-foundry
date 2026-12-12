import { useEffect, useRef } from 'react';
import { Icon } from '../Icons.jsx';

const MODE_LABEL = { 1: 'Advantage', '-1': 'Disadvantage' };

export function DieFace({ sides, value, dropped, sign = 1 }) {
  const max = value === sides;
  const min = value === 1;
  return (
    <span
      className={`die-face die-face--d${sides} ${dropped ? 'die-face--dropped' : ''} ${max ? 'die-face--max' : ''} ${min ? 'die-face--min' : ''}`}
      title={`d${sides}${dropped ? ' (dropped)' : ''}`}
    >
      {sign < 0 && '−'}
      {value}
    </span>
  );
}

export default function RollCard({ result, rolling, onClose, onRoll }) {
  const timer = useRef(null);

  useEffect(() => {
    clearTimeout(timer.current);
    if (!result || result.error) return undefined;
    const keep = result.followUps?.length || result.critical ? 20000 : 11000;
    timer.current = setTimeout(onClose, keep);
    return () => clearTimeout(timer.current);
  }, [result, onClose]);

  if (rolling && !result) {
    return (
      <div className="roll-card roll-card--rolling" role="status">
        <Icon name="d20" size={22} className="roll-card__spinner" />
        <span>Rolling…</span>
      </div>
    );
  }
  if (!result) return null;
  if (result.error) {
    return (
      <div className="roll-card roll-card--error" role="alert">
        <span>{result.error}</span>
        <button className="icon-button icon-button--small" onClick={onClose} aria-label="Close">
          <Icon name="close" size={16} />
        </button>
      </div>
    );
  }

  const status = result.critical ? 'critical' : result.fumble ? 'fumble' : '';
  return (
    <div className={`roll-card ${status ? `roll-card--${status}` : ''} roll-card--${result.kind ?? 'custom'}`} role="status" aria-live="polite">
      <div className="roll-card__head">
        <div className="roll-card__titles">
          <span className="roll-card__label">{result.label}</span>
          <span className="roll-card__formula">
            {result.notation}
            {result.mode ? ` · ${MODE_LABEL[result.mode]}` : ''}
            {result.types ? ` · ${result.types}` : ''}
          </span>
        </div>
        <button className="icon-button icon-button--small" onClick={onClose} aria-label="Close">
          <Icon name="close" size={16} />
        </button>
      </div>
      <div className="roll-card__body">
        <div className="roll-card__dice">
          {result.terms.map((t, i) =>
            t.rolls.map((r, j) => <DieFace key={`${i}-${j}`} sides={t.sides} value={r.value} dropped={r.dropped} sign={t.sign} />),
          )}
          {result.flat !== 0 && (
            <span className="roll-card__flat">
              {result.flat > 0 ? '+' : '−'}
              {Math.abs(result.flat)}
            </span>
          )}
        </div>
        <span className="roll-card__total">{result.total}</span>
      </div>
      {status && <div className="roll-card__status">{status === 'critical' ? 'Natural 20!' : 'Natural 1'}</div>}
      {result.followUps?.length > 0 && (
        <div className="roll-card__actions">
          {result.followUps.map((f) => (
            <button
              key={f.label}
              className={`button ${f.highlight || (result.critical && f.crit) ? 'button--accent' : 'button--ghost'}`}
              onClick={() => onRoll(f.request)}
            >
              <Icon name="d20" size={16} /> {f.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import { Icon } from '../Icons.jsx';
import { STANDARD_DICE, poolFormula } from '../../lib/dice/roll.js';

const SHAPES = {
  4: <path d="M12 3 21 19H3Z" />,
  6: <rect x="4.5" y="4.5" width="15" height="15" rx="2" />,
  8: <path d="M12 2.5 20.5 12 12 21.5 3.5 12Z" />,
  10: <path d="M12 2.5 21 10.5 12 21.5 3 10.5Z" />,
  12: <path d="M12 2.5 21.5 9.4 17.9 20.5H6.1L2.5 9.4Z" />,
  20: (
    <>
      <path d="M12 2.5 20.5 7.3v9.4L12 21.5l-8.5-4.8V7.3Z" />
      <path d="M12 6.5 7.6 14.5h8.8Z" opacity="0.55" />
    </>
  ),
  100: (
    <>
      <path d="M8 3.5 14 9.5 8 20.5 2 9.5Z" />
      <path d="M16 3.5 22 9.5 16 20.5 10 9.5Z" opacity="0.6" />
    </>
  ),
};

export function DieGlyph({ sides, size = 34 }) {
  return (
    <span className="die-glyph" style={{ width: size, height: size }}>
      <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" aria-hidden="true">
        {SHAPES[sides]}
      </svg>
      <span className="die-glyph__label">{sides === 100 ? '%' : sides}</span>
    </span>
  );
}

const MODES = [
  [-1, 'Disadv.'],
  [0, 'Normal'],
  [1, 'Adv.'],
];

export default function DiceTray({ onRoll, history, mode, onMode, enabled3D, onToggle3D, onClearHistory }) {
  const [open, setOpen] = useState(false);
  const [pool, setPool] = useState({});
  const [modifier, setModifier] = useState(0);
  const [custom, setCustom] = useState('');
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => {
      if (!ref.current?.contains(e.target)) setOpen(false);
    };
    const esc = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', close);
    window.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', close);
      window.removeEventListener('keydown', esc);
    };
  }, [open]);

  const formula = poolFormula(pool, modifier);
  const count = Object.values(pool).reduce((a, b) => a + b, 0);

  const rollPool = () => {
    if (!formula) return;
    const single20 = count === 1 && pool[20] === 1;
    onRoll({ label: 'Dice tray', formula, kind: single20 ? 'check' : 'custom' });
    setPool({});
    setModifier(0);
  };

  const rollCustom = (e) => {
    e.preventDefault();
    const text = custom.trim();
    if (!text) return;
    onRoll({ label: 'Custom roll', formula: text, kind: /^\s*1?d20\b/i.test(text) ? 'check' : 'custom' });
  };

  return (
    <div className={`tray ${open ? 'tray--open' : ''}`} ref={ref}>
      {open && (
        <div className="tray__panel" role="dialog" aria-label="Dice tray">
          <div className="tray__header">
            <span className="tray__title">Dice Tray</span>
            <label className="tray__toggle">
              <input type="checkbox" checked={enabled3D} onChange={(e) => onToggle3D(e.target.checked)} />
              <span>3D dice</span>
            </label>
          </div>

          <div className="tray__dice">
            {STANDARD_DICE.map((s) => (
              <button
                key={s}
                className={`tray__die ${pool[s] ? 'tray__die--on' : ''}`}
                onClick={() => setPool((p) => ({ ...p, [s]: Math.min(20, (p[s] ?? 0) + 1) }))}
                onContextMenu={(e) => {
                  e.preventDefault();
                  setPool((p) => ({ ...p, [s]: Math.max(0, (p[s] ?? 0) - 1) }));
                }}
                aria-label={`Add a d${s}`}
              >
                <DieGlyph sides={s} />
                {pool[s] > 0 && <span className="tray__count">{pool[s]}</span>}
              </button>
            ))}
          </div>

          <div className="tray__row">
            <div className="stepper" aria-label="Modifier">
              <button onClick={() => setModifier((m) => m - 1)} aria-label="Decrease modifier">
                −
              </button>
              <span>{modifier >= 0 ? `+${modifier}` : `−${Math.abs(modifier)}`}</span>
              <button onClick={() => setModifier((m) => m + 1)} aria-label="Increase modifier">
                +
              </button>
            </div>
            <button
              className="button button--ghost"
              onClick={() => {
                setPool({});
                setModifier(0);
              }}
              disabled={!formula}
            >
              Clear
            </button>
            <button className="button button--accent tray__roll" onClick={rollPool} disabled={!formula}>
              Roll {formula && <span className="tray__formula">{formula}</span>}
            </button>
          </div>

          <form className="tray__custom" onSubmit={rollCustom}>
            <input
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
              placeholder="Formula, e.g. 2d6 + 3"
              aria-label="Custom formula"
              inputMode="text"
              autoComplete="off"
            />
            <button className="button button--ghost" type="submit" disabled={!custom.trim()}>
              Roll
            </button>
          </form>

          <fieldset className="tray__mode">
            <legend>d20 rolls</legend>
            <div className="segmented">
              {MODES.map(([value, text]) => (
                <button key={value} className={mode === value ? 'is-active' : ''} onClick={() => onMode(value)}>
                  {text}
                </button>
              ))}
            </div>
          </fieldset>

          {history.length > 0 && (
            <div className="tray__history">
              <div className="tray__history-head">
                <span>Recent rolls</span>
                <button className="link-button" onClick={onClearHistory}>
                  Clear
                </button>
              </div>
              <ul>
                {history.map((h) => (
                  <li key={h.at}>
                    <button
                      className={`history-row ${h.critical ? 'history-row--crit' : ''} ${h.fumble ? 'history-row--fumble' : ''}`}
                      onClick={() => onRoll({ label: h.label, formula: h.formula, kind: h.kind, mode: h.mode, types: h.types })}
                      title="Roll again"
                    >
                      <span className="history-row__label">
                        {h.label}
                        <small>{h.notation}</small>
                      </span>
                      <span className="history-row__total">{h.total}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
      <button
        className={`tray__fab ${mode ? `tray__fab--mode${mode > 0 ? '-adv' : '-dis'}` : ''}`}
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label="Dice tray"
        title="Dice tray"
      >
        <Icon name="d20" size={28} />
        {mode !== 0 && <span className="tray__fab-mode">{mode > 0 ? 'A' : 'D'}</span>}
      </button>
    </div>
  );
}

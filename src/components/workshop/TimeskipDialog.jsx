import { useEffect, useMemo, useRef, useState } from 'react';
import { progress, isActive, splitEvenly, allToOne } from '../../lib/enchant/projects.js';
import { HOURS_PER_DAY } from '../../lib/enchant/rules.js';

/** "Pasan N días": se reparten entre los proyectos activos y se guardan de una vez. */
export default function TimeskipDialog({ projects, onApply, onClose }) {
  const active = useMemo(() => projects.filter(isActive), [projects]);
  const [days, setDays] = useState(7);
  const [alloc, setAlloc] = useState(() => splitEvenly(active, 7));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const daysRef = useRef(null);

  useEffect(() => {
    daysRef.current?.select();
    const onKey = (e) => e.key === 'Escape' && !saving && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, saving]);

  const total = Math.max(0, Math.floor(Number(days) || 0));
  const allocated = active.reduce((sum, p) => sum + (alloc[p.id] ?? 0), 0);
  const leftover = total - allocated;
  const room = active.reduce((sum, p) => sum + progress(p).remaining, 0);

  const setOne = (id, value, remaining) => setAlloc((a) => ({ ...a, [id]: Math.min(remaining, Math.max(0, Math.floor(Number(value) || 0))) }));

  const changeDays = (value) => {
    setDays(value);
    const n = Math.max(0, Math.floor(Number(value) || 0));
    setAlloc(splitEvenly(active, n));
  };

  const submit = async (e) => {
    e.preventDefault();
    if (saving || leftover < 0 || !allocated) return;
    setSaving(true);
    setError(null);
    try {
      await onApply(Object.fromEntries(Object.entries(alloc).filter(([, d]) => d > 0)), total);
    } catch (err) {
      setError(err.message || "Couldn't save the time skip.");
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" onPointerDown={(e) => e.target === e.currentTarget && !saving && onClose()}>
      <form className="modal card wk-dialog wk-dialog--skip" role="dialog" aria-modal="true" aria-labelledby="wk-skip-title" onSubmit={submit}>
        <h2 id="wk-skip-title" className="modal__title">
          Time skip
        </h2>
        <label className="wk-skip__days">
          <span>Days that pass</span>
          <input ref={daysRef} type="number" min="0" max="3650" value={days} onChange={(e) => changeDays(e.target.value)} />
          <small>{total * HOURS_PER_DAY} hours of work at the bench</small>
        </label>

        {active.length ? (
          <>
            <div className="wk-skip__tools">
              <button type="button" className="wk-btn" onClick={() => setAlloc(splitEvenly(active, total))}>
                Split evenly
              </button>
              <span className="wk-skip__count">
                {allocated} of {total} days assigned
              </span>
            </div>
            <ul className="wk-skip__list">
              {active.map((p) => {
                const { remaining, done, total: t } = progress(p);
                const given = alloc[p.id] ?? 0;
                const after = Math.round(((done + given) / t) * 100);
                return (
                  <li key={p.id}>
                    <div className="wk-skip__name">
                      <strong>{p.name}</strong>
                      <small>
                        {remaining} day{remaining === 1 ? '' : 's'} left · {after}% after this
                      </small>
                    </div>
                    <input type="range" min="0" max={Math.min(remaining, Math.max(total, 1))} value={given} onChange={(e) => setOne(p.id, e.target.value, remaining)} aria-label={`Days for ${p.name}`} />
                    <input type="number" min="0" max={remaining} value={given} onChange={(e) => setOne(p.id, e.target.value, remaining)} aria-label={`Days for ${p.name}`} />
                    <button type="button" className="wk-btn wk-btn--small" onClick={() => setAlloc(allToOne(active, p.id, total))}>
                      All here
                    </button>
                  </li>
                );
              })}
            </ul>
            {leftover > 0 && (
              <p className="wk-summary__warn">
                {leftover} day{leftover === 1 ? '' : 's'} left over{room < total ? ': every project would already be finished.' : '. Assign them or they will be lost.'}
              </p>
            )}
            {leftover < 0 && <p className="modal__error">You assigned {-leftover} more days than pass.</p>}
          </>
        ) : (
          <p className="wk-empty">No project in progress. Start one first.</p>
        )}

        {error && (
          <p className="modal__error" role="alert">
            {error}
          </p>
        )}
        <div className="modal__actions">
          <button type="button" className="button button--ghost" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" className="button button--accent" disabled={saving || !allocated || leftover < 0}>
            {saving ? 'Working…' : `Work ${allocated} day${allocated === 1 ? '' : 's'}`}
          </button>
        </div>
      </form>
    </div>
  );
}

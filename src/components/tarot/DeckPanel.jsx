import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import './tarot.css';
import { Icon } from '../Icons.jsx';
import { EyeMark } from './EyeMark.jsx';
import TarotCard from './TarotCard.jsx';
import { CARDS } from '../../lib/tarot/cards.js';
import { SPREADS, FOCUSES, spreadById, focusByKey } from '../../lib/tarot/spreads.js';
import { drawCards } from '../../lib/tarot/draw.js';
import { obsidianNote } from '../../lib/tarot/markdown.js';
import { toRecord, fromRecord } from '../../lib/tarot/reading.js';
import { formatDate } from '../../lib/app/format.js';

const FLIP_STEP_MS = 320;

const emptyDraws = (spread) => spread.positions.map(() => null);
const normalize = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const prefersReducedMotion = () => !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Texto de oráculo con encabezados "## …" → bloques para mostrarlo. */
function InterpretationView({ text }) {
  const blocks = text.split(/\n(?=#{1,6}\s)/);
  return (
    <div className="deck-reading">
      {blocks.map((block, i) => {
        const [first, ...rest] = block.split('\n');
        const heading = first.match(/^#{1,6}\s+(.*)/);
        return (
          <section key={i}>
            {heading ? <h4>{heading[1]}</h4> : first && <p>{first}</p>}
            {rest
              .join('\n')
              .split(/\n{2,}/)
              .filter((p) => p.trim())
              .map((p, j) => (
                <p key={j}>{p.trim()}</p>
              ))}
          </section>
        );
      })}
    </div>
  );
}

/**
 * La Baraja de Muchas Cosas a pantalla completa. `store` guarda el historial (Supabase o navegador).
 * `Table` es la mesa: la versión CSS por defecto; la fase 3D la sustituye cuando se puede.
 */
export default function DeckPanel({ store, onClose, Table = null }) {
  const [question, setQuestion] = useState('');
  const [context, setContext] = useState('');
  const [spreadId, setSpreadId] = useState('three');
  const [focusKey, setFocusKey] = useState('situacion');
  const [mode, setMode] = useState('draw');
  const [allowReversed, setAllowReversed] = useState(false);
  const spread = spreadById(spreadId);
  const focus = focusByKey(focusKey);
  const [draws, setDraws] = useState(() => emptyDraws(spread));
  const [revealed, setRevealed] = useState(() => emptyDraws(spread).map(() => false));
  const [drawCount, setDrawCount] = useState(0); // cada barajado nuevo (lo usa la mesa 3D para animar)
  const [interpretation, setInterpretation] = useState('');
  const [savedId, setSavedId] = useState(null);
  const [savedAt, setSavedAt] = useState(null);
  const [tab, setTab] = useState('table');
  const [history, setHistory] = useState(null);
  const [message, setMessage] = useState(null);
  const [copyFallback, setCopyFallback] = useState(null);
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const closeRef = useRef(null);
  const timers = useRef([]);

  const complete = draws.every(Boolean);
  const canUse = complete && question.trim().length > 0;
  const used = useMemo(() => new Set(draws.filter(Boolean).map((d) => d.card.id)), [draws]);

  const clearTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };

  // Al abrir: foco en cerrar, sin scroll detrás; Escape cierra (o cierra antes el cuadro de copiar a mano).
  useEffect(() => {
    closeRef.current?.focus();
    document.body.classList.add('no-scroll');
    return () => {
      document.body.classList.remove('no-scroll');
      clearTimers();
    };
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      if (copyFallback) setCopyFallback(null);
      else onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [copyFallback, onClose]);

  useEffect(() => {
    if (!message) return undefined;
    const t = setTimeout(() => setMessage(null), 4000);
    return () => clearTimeout(t);
  }, [message]);

  // Cualquier cambio en las cartas convierte la lectura en una nueva (sin guardar).
  const resetReading = (nextSpread) => {
    clearTimers();
    setDraws(emptyDraws(nextSpread));
    setRevealed(emptyDraws(nextSpread).map(() => false));
    setInterpretation('');
    setSavedId(null);
    setSavedAt(null);
  };

  const changeSpread = (id) => {
    setSpreadId(id);
    resetReading(spreadById(id));
  };

  const changeMode = (next) => {
    setMode(next);
    resetReading(spread);
  };

  const shuffleAndDraw = () => {
    resetReading(spread);
    const drawn = drawCards(CARDS, spread.positions.length, { reversed: allowReversed });
    setDraws(drawn);
    setDrawCount((n) => n + 1);
    if (prefersReducedMotion()) {
      setRevealed(drawn.map(() => true));
      return;
    }
    // Se voltean una a una.
    drawn.forEach((_, i) => {
      timers.current.push(
        setTimeout(() => setRevealed((r) => r.map((v, j) => (j === i ? true : v))), 450 + i * FLIP_STEP_MS),
      );
    });
  };

  const pick = (card) => {
    if (used.has(card.id)) return;
    const index = draws.findIndex((d) => !d);
    if (index < 0) return;
    setDraws((list) => list.map((d, i) => (i === index ? { card, reversed: false } : d)));
    setRevealed((list) => list.map((v, i) => (i === index ? true : v)));
    setInterpretation('');
    setSavedId(null);
  };

  const toggleReversed = (index) => {
    setDraws((list) => list.map((d, i) => (i === index && d ? { ...d, reversed: !d.reversed } : d)));
    setSavedId(null);
  };

  const clearSlot = (index) => {
    setDraws((list) => list.map((d, i) => (i === index ? null : d)));
    setRevealed((list) => list.map((v, i) => (i === index ? false : v)));
    setInterpretation('');
    setSavedId(null);
  };

  const reading = { question, context, spread, focus, draws, interpretation };

  const copyText = async (text, done) => {
    try {
      await navigator.clipboard.writeText(text);
      setMessage({ text: done, kind: 'ok' });
    } catch {
      setCopyFallback(text);
    }
  };

  const copyNote = () => copyText(obsidianNote({ ...reading, date: savedAt ?? new Date() }), 'Copied. Paste it into Obsidian.');

  const loadHistory = useCallback(async () => {
    try {
      setHistory(await store.list());
    } catch (e) {
      setHistory([]);
      setMessage({ text: `Couldn't load your readings: ${e.message}`, kind: 'error' });
    }
  }, [store]);

  useEffect(() => {
    if (tab === 'history' && history === null) loadHistory();
  }, [tab, history, loadHistory]);

  const save = async () => {
    if (!canUse || savedId) return;
    setBusy(true);
    try {
      const saved = await store.save(toRecord(reading));
      setSavedId(saved.id);
      setSavedAt(saved.createdAt ?? Date.now());
      setHistory((list) => (list ? [saved, ...list] : list));
      setMessage({ text: 'Reading saved to your history.', kind: 'ok' });
    } catch (e) {
      setMessage({ text: `Couldn't save: ${e.message}`, kind: 'error' });
    } finally {
      setBusy(false);
    }
  };

  const open = (record) => {
    clearTimers();
    const r = fromRecord(record);
    setSpreadId(r.spread.id);
    setFocusKey(r.focus.key);
    setQuestion(r.question);
    setContext(r.context ?? '');
    const restored = r.spread.positions.map((_, i) => r.draws[i] ?? null);
    setDraws(restored);
    setRevealed(restored.map(Boolean));
    setInterpretation(r.interpretation ?? '');
    setSavedId(record.id);
    setSavedAt(record.createdAt ?? null);
    setTab('table');
  };

  const saveOutcome = async (id, outcome) => {
    try {
      const updated = await store.setOutcome(id, outcome);
      setHistory((list) => list.map((r) => (r.id === id ? { ...r, ...updated, outcome } : r)));
      setMessage({ text: 'Outcome saved.', kind: 'ok' });
    } catch (e) {
      setMessage({ text: `Couldn't save: ${e.message}`, kind: 'error' });
    }
  };

  const remove = async (record) => {
    if (!window.confirm(`Delete the reading "${record.question}"?`)) return;
    try {
      await store.remove(record.id);
      setHistory((list) => list.filter((r) => r.id !== record.id));
      if (savedId === record.id) setSavedId(null);
    } catch (e) {
      setMessage({ text: `Couldn't delete: ${e.message}`, kind: 'error' });
    }
  };

  const filtered = useMemo(() => {
    const q = normalize(search.trim());
    return q ? CARDS.filter((c) => normalize(`${c.nombre} ${c.nombreIngles}`).includes(q)) : CARDS;
  }, [search]);

  const tableProps = { spread, focus, draws, revealed, drawCount, mode, allowReversed, onToggleReversed: toggleReversed, onClear: clearSlot };

  return (
    <div className="deck" role="dialog" aria-modal="true" aria-labelledby="deck-title">
      <header className="deck__head">
        <EyeMark size={30} className="deck__eye" />
        <h2 id="deck-title" className="deck__title">
          The Deck <span>of Many Things</span>
        </h2>
        <div className="deck__tabs" role="tablist">
          <button role="tab" aria-selected={tab === 'table'} className={tab === 'table' ? 'is-active' : ''} onClick={() => setTab('table')}>
            Reading
          </button>
          <button role="tab" aria-selected={tab === 'history'} className={tab === 'history' ? 'is-active' : ''} onClick={() => setTab('history')}>
            History
          </button>
        </div>
        <button ref={closeRef} className="deck__close" onClick={onClose} aria-label="Close the deck">
          <Icon name="close" size={20} />
        </button>
      </header>

      {tab === 'table' ? (
        <div className="deck__body">
          <aside className="deck__controls">
            <label className="deck-field">
              <span>Question</span>
              <textarea rows={2} value={question} maxLength={2000} onChange={(e) => setQuestion(e.target.value)} placeholder="What do you ask the cards?" />
            </label>
            <label className="deck-field">
              <span>Context (optional)</span>
              <textarea rows={2} value={context} maxLength={4000} onChange={(e) => setContext(e.target.value)} placeholder="Where you are, who is asking…" />
            </label>

            <fieldset className="deck-field">
              <legend>Spread</legend>
              <div className="deck-choices">
                {SPREADS.map((s) => (
                  <button key={s.id} className={s.id === spreadId ? 'is-active' : ''} aria-pressed={s.id === spreadId} onClick={() => changeSpread(s.id)}>
                    {s.name}
                  </button>
                ))}
              </div>
            </fieldset>

            <fieldset className="deck-field">
              <legend>Focus</legend>
              <div className="deck-choices">
                {FOCUSES.map((f) => (
                  <button key={f.key} className={f.key === focusKey ? 'is-active' : ''} aria-pressed={f.key === focusKey} onClick={() => setFocusKey(f.key)}>
                    {f.name}
                  </button>
                ))}
              </div>
            </fieldset>

            <fieldset className="deck-field">
              <legend>Mode</legend>
              <div className="deck-choices">
                <button className={mode === 'draw' ? 'is-active' : ''} aria-pressed={mode === 'draw'} onClick={() => changeMode('draw')}>
                  Shuffle & draw
                </button>
                <button className={mode === 'manual' ? 'is-active' : ''} aria-pressed={mode === 'manual'} onClick={() => changeMode('manual')}>
                  Cards from the table
                </button>
              </div>
            </fieldset>

            <label className="deck-check">
              <input type="checkbox" checked={allowReversed} onChange={(e) => setAllowReversed(e.target.checked)} />
              <span>Allow reversed cards</span>
            </label>
          </aside>

          <main className="deck__table">
            <p className="deck__spread-note">{spread.descripcion}</p>

            {Table ? <Table {...tableProps} /> : <CssTable {...tableProps} />}

            <div className="deck__actions">
              {mode === 'draw' && (
                <button className="deck-btn deck-btn--primary" onClick={shuffleAndDraw}>
                  Shuffle & draw
                </button>
              )}
              <button className="deck-btn" onClick={copyNote} disabled={!canUse}>
                Copy as Obsidian note
              </button>
              <button className="deck-btn" onClick={save} disabled={!canUse || !!savedId || busy}>
                {savedId ? 'Saved' : busy ? 'Saving…' : 'Save reading'}
              </button>
            </div>
            {!question.trim() && complete && <p className="deck__hint">Write the question to copy or save the reading.</p>}

            {mode === 'manual' && !complete && (
              <section className="deck-picker" aria-label="Pick the cards that came out">
                <input
                  className="deck-picker__search"
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search a card (Spanish or English)…"
                  aria-label="Search a card"
                />
                <ul className="deck-picker__grid">
                  {filtered.map((c) => (
                    <li key={c.id}>
                      <button onClick={() => pick(c)} disabled={used.has(c.id)}>
                        <strong>{c.nombre}</strong>
                        <small>{c.nombreIngles}</small>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <section className="deck__interpretation">
              <label className="deck-field">
                <span>Interpretation</span>
                <textarea
                  rows={interpretation ? 10 : 3}
                  value={interpretation}
                  onChange={(e) => {
                    setInterpretation(e.target.value);
                    setSavedId(null);
                  }}
                  placeholder="Paste the oracle's answer here, or leave it empty: each card already shows its meaning."
                />
              </label>
              {interpretation.trim() && <InterpretationView text={interpretation} />}
            </section>
          </main>
        </div>
      ) : (
        <History records={history} onOpen={open} onOutcome={saveOutcome} onDelete={remove} where={store.where} />
      )}

      {message && (
        <p className={`deck__message deck__message--${message.kind}`} role="status">
          {message.text}
        </p>
      )}

      {copyFallback && (
        <div className="deck-copy" role="dialog" aria-label="Copy the text">
          <p>Your browser didn't let us copy. Select the text and copy it by hand:</p>
          <textarea readOnly value={copyFallback} rows={12} ref={(el) => el?.select()} />
          <button className="deck-btn" onClick={() => setCopyFallback(null)}>
            Done
          </button>
        </div>
      )}
    </div>
  );
}

/** Mesa en CSS: posiciones con su nombre, carta y significado según el enfoque. */
export function CssTable({ spread, focus, draws, revealed, mode, allowReversed, onToggleReversed, onClear }) {
  return (
    <ol className={`deck-spread deck-spread--${spread.id}`}>
      {spread.positions.map((pos, i) => {
        const d = draws[i];
        const shown = d && revealed[i];
        return (
          <li key={pos.key} className={`deck-slot deck-slot--${pos.key}`}>
            <span className="deck-slot__label">
              {pos.label} <small>{pos.hint}</small>
            </span>
            <TarotCard card={d?.card} revealed={!!shown} reversed={!!d?.reversed} />
            {mode === 'manual' && d && (
              <span className="deck-slot__tools">
                {allowReversed && (
                  <button onClick={() => onToggleReversed(i)} aria-pressed={d.reversed}>
                    {d.reversed ? 'Upright' : 'Reverse'}
                  </button>
                )}
                <button onClick={() => onClear(i)} aria-label={`Remove ${d.card.nombre}`}>
                  ×
                </button>
              </span>
            )}
            {shown && (
              <div className="deck-slot__meaning">
                <strong>
                  {d.card.nombre}
                  {d.reversed && <em> · invertida</em>}
                </strong>
                <p>{d.card.significados[focus.key]}</p>
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}

function History({ records, onOpen, onOutcome, onDelete, where }) {
  if (records === null) return <p className="deck__empty">Reading the old cards…</p>;
  if (!records.length) return <p className="deck__empty">No readings yet. Save one and it will wait for you here.</p>;
  return (
    <div className="deck-history">
      <p className="deck-history__where">{where === 'profile' ? 'Saved to your profile' : 'Saved in this browser'}</p>
      <ul>
        {records.map((r) => (
          <HistoryItem key={r.id} record={r} onOpen={onOpen} onOutcome={onOutcome} onDelete={onDelete} />
        ))}
      </ul>
    </div>
  );
}

function HistoryItem({ record, onOpen, onOutcome, onDelete }) {
  const r = fromRecord(record);
  const [outcome, setOutcome] = useState(record.outcome ?? '');
  return (
    <li className="deck-history__item">
      <div className="deck-history__main">
        <span className="deck-history__date">{formatDate(record.createdAt)}</span>
        <strong className="deck-history__question">{record.question}</strong>
        <span className="deck-history__cards">
          {r.spread.nombre} · {r.focus.nombre} — {r.draws.map((d) => `${d.card.nombre}${d.reversed ? ' (inv.)' : ''}`).join(', ')}
        </span>
      </div>
      <label className="deck-field deck-history__outcome">
        <span>¿Se cumplió?</span>
        <input value={outcome} maxLength={4000} onChange={(e) => setOutcome(e.target.value)} placeholder="What happened in the end…" />
      </label>
      <div className="deck-history__actions">
        <button className="deck-btn" onClick={() => onOpen(record)}>
          Open
        </button>
        <button className="deck-btn" onClick={() => onOutcome(record.id, outcome)} disabled={outcome === (record.outcome ?? '')}>
          Save outcome
        </button>
        <button className="deck-btn deck-btn--danger" onClick={() => onDelete(record)} aria-label={`Delete reading ${record.question}`}>
          <Icon name="trash" size={16} />
        </button>
      </div>
    </li>
  );
}

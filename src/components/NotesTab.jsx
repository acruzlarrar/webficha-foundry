import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Icon } from './Icons.jsx';
import { formatDate } from '../lib/app/format.js';
import {
  STICKY_COLORS,
  BOARD_PADDING,
  createSticky,
  createItem,
  migrateNotes,
  randomTilt,
  tidy,
  boardHeight,
  topZ,
} from '../lib/app/stickies.js';

// Carga y guarda las notas a través de `store` (navegador o cuenta), con guardado diferido.
function useNotes(store) {
  const [data, setData] = useState({ stickies: [], updatedAt: null });
  const [status, setStatus] = useState('loading');
  const dirty = useRef(false);

  useEffect(() => {
    let alive = true;
    dirty.current = false;
    setStatus('loading');
    store
      .load()
      .then((loaded) => {
        if (!alive) return;
        setData(migrateNotes(loaded));
        setStatus('idle');
      })
      .catch(() => alive && setStatus('error'));
    return () => {
      alive = false;
    };
  }, [store]);

  useEffect(() => {
    if (!dirty.current) return undefined;
    setStatus('saving');
    const t = setTimeout(() => {
      store
        .save(data)
        .then(() => setStatus('saved'))
        .catch(() => setStatus('error'));
    }, 600);
    return () => clearTimeout(t);
  }, [store, data]);

  const update = useCallback((fn) => {
    dirty.current = true;
    setData((d) => ({ stickies: fn(d.stickies), updatedAt: Date.now() }));
  }, []);
  return [data, update, status];
}

function AutoTextarea({ value, onChange, className, placeholder, label }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);
  return (
    <textarea
      ref={ref}
      className={className}
      value={value}
      rows={3}
      placeholder={placeholder}
      aria-label={label}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

function Sticky({ sticky, drag, landed, onGrab, onKeyMove, onChange, onDelete, onHeight }) {
  const ref = useRef(null);
  const [draft, setDraft] = useState('');
  const lifted = drag?.id === sticky.id;
  const x = lifted ? drag.x : sticky.x;
  const y = lifted ? drag.y : sticky.y;

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(() => onHeight(sticky.id, el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, [sticky.id, onHeight]);

  const setItems = (fn) => onChange({ items: fn(sticky.items) });
  const addItem = (e) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    setItems((items) => [...items, createItem(text)]);
    setDraft('');
  };

  return (
    <div
      ref={ref}
      className={`sticky sticky--${sticky.color} sticky--${sticky.kind} ${lifted ? 'sticky--lifted' : ''} ${landed ? 'sticky--landed' : ''}`}
      style={{ left: `${x * 100}%`, top: y, zIndex: lifted ? 999 : sticky.z, '--rot': `${sticky.rot}deg` }}
    >
      <div
        className="sticky__grip"
        role="button"
        tabIndex={0}
        aria-label="Drag to move this note (arrow keys also move it)"
        onPointerDown={(e) => onGrab(e, sticky, ref.current)}
        onKeyDown={(e) => onKeyMove(e, sticky)}
      >
        <span className="sticky__tape" aria-hidden="true" />
      </div>

      {sticky.kind === 'list' ? (
        <>
          <input
            className="sticky__title"
            value={sticky.title}
            onChange={(e) => onChange({ title: e.target.value })}
            placeholder="List title"
            aria-label="List title"
          />
          <ul className="sticky__items">
            {sticky.items.map((item) => (
              <li key={item.id} className={item.done ? 'is-done' : ''}>
                <label>
                  <input
                    type="checkbox"
                    checked={item.done}
                    onChange={() => setItems((items) => items.map((i) => (i.id === item.id ? { ...i, done: !i.done } : i)))}
                  />
                  <span className="sticky__box" aria-hidden="true" />
                  <span className="sticky__item-text">{item.text}</span>
                </label>
                <button
                  className="sticky__item-remove"
                  onClick={() => setItems((items) => items.filter((i) => i.id !== item.id))}
                  aria-label={`Remove "${item.text}"`}
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
          <form className="sticky__add" onSubmit={addItem}>
            <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="+ add an item" aria-label="New item" maxLength={200} />
          </form>
        </>
      ) : (
        <AutoTextarea
          className="sticky__text"
          value={sticky.text}
          onChange={(text) => onChange({ text })}
          placeholder="Write something…"
          label="Note text"
        />
      )}

      <div className="sticky__tools">
        {STICKY_COLORS.map((c) => (
          <button
            key={c}
            className={`sticky__swatch sticky__swatch--${c} ${sticky.color === c ? 'is-active' : ''}`}
            onClick={() => onChange({ color: c })}
            aria-label={`${c} paper`}
          />
        ))}
        <button className="sticky__delete" onClick={onDelete} aria-label="Throw this note away">
          <Icon name="trash" size={15} />
        </button>
      </div>
      <span className="sticky__curl" aria-hidden="true" />
    </div>
  );
}

const STATUS_TEXT = {
  loading: 'Loading…',
  saving: 'Saving…',
  error: "Couldn't save. Check your connection; your notes stay on screen.",
};

export default function NotesTab({ notesStore }) {
  const [data, update, status] = useNotes(notesStore);
  const { stickies } = data;
  const boardRef = useRef(null);
  const trashRef = useRef(null);
  const [heights, setHeights] = useState({});
  const [drag, setDrag] = useState(null);
  const [overTrash, setOverTrash] = useState(false);
  const [landed, setLanded] = useState(null);
  const where = notesStore.where === 'account' ? 'your account' : 'this browser';

  const onHeight = useCallback((id, h) => {
    setHeights((prev) => (Math.abs((prev[id] ?? 0) - h) < 2 ? prev : { ...prev, [id]: h }));
  }, []);

  const patch = (id, changes) => update((list) => list.map((s) => (s.id === id ? { ...s, ...changes } : s)));
  const remove = (id) => update((list) => list.filter((s) => s.id !== id));

  const add = (kind) => {
    const top = boardRef.current?.getBoundingClientRect().top ?? 0;
    const offset = (stickies.length % 6) * 18;
    const y = Math.max(BOARD_PADDING, -top + 90) + offset;
    const sticky = createSticky(kind, { x: 0.03 + offset / 900, y, z: topZ(stickies) + 1 });
    update((list) => [...list, sticky]);
    setLanded(sticky.id);
  };

  const widthFraction = () => {
    const board = boardRef.current;
    const note = board?.querySelector('.sticky');
    if (!board || !note) return 0.3;
    return note.offsetWidth / board.clientWidth;
  };

  const tidyUp = () => {
    const board = boardRef.current;
    update((list) => tidy(list, { widthFraction: widthFraction(), heights, boardWidth: board?.clientWidth ?? 800 }));
  };

  const onGrab = (e, sticky, el) => {
    if (e.button !== undefined && e.button !== 0) return;
    e.preventDefault();
    const board = boardRef.current.getBoundingClientRect();
    const rect = el.getBoundingClientRect();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setDrag({
      id: sticky.id,
      dx: e.clientX - rect.left,
      dy: e.clientY - rect.top,
      x: sticky.x,
      y: sticky.y,
      wFrac: el.offsetWidth / board.width,
      pointerId: e.pointerId,
    });
  };

  useEffect(() => {
    if (!drag) return undefined;
    let last = null;
    const move = (e) => {
      const board = boardRef.current.getBoundingClientRect();
      const x = Math.min(Math.max((e.clientX - board.left - drag.dx) / board.width, 0), Math.max(0, 1 - drag.wFrac));
      const y = Math.max(0, e.clientY - board.top - drag.dy);
      last = { x, y };
      setDrag((d) => (d ? { ...d, x, y } : d));
      const trash = trashRef.current?.getBoundingClientRect();
      setOverTrash(!!trash && e.clientX >= trash.left && e.clientX <= trash.right && e.clientY >= trash.top && e.clientY <= trash.bottom);
      if (e.clientY < 70) window.scrollBy(0, -12);
      else if (e.clientY > window.innerHeight - 70) window.scrollBy(0, 12);
    };
    const up = (e) => {
      const trash = trashRef.current?.getBoundingClientRect();
      const inTrash = !!trash && e.clientX >= trash.left && e.clientX <= trash.right && e.clientY >= trash.top && e.clientY <= trash.bottom;
      if (inTrash) remove(drag.id);
      else if (last) {
        patch(drag.id, { x: last.x, y: last.y, rot: randomTilt(), z: topZ(stickies) + 1 });
        setLanded(drag.id);
      } else {
        patch(drag.id, { z: topZ(stickies) + 1 });
      }
      setDrag(null);
      setOverTrash(false);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
  }, [drag?.id]);

  useEffect(() => {
    if (!landed) return undefined;
    const t = setTimeout(() => setLanded(null), 450);
    return () => clearTimeout(t);
  }, [landed]);

  const onKeyMove = (e, sticky) => {
    const steps = { ArrowLeft: [-0.02, 0], ArrowRight: [0.02, 0], ArrowUp: [0, -16], ArrowDown: [0, 16] };
    const step = steps[e.key];
    if (!step) return;
    e.preventDefault();
    const maxX = Math.max(0, 1 - widthFraction());
    patch(sticky.id, { x: Math.min(Math.max(sticky.x + step[0], 0), maxX), y: Math.max(0, sticky.y + step[1]) });
  };

  const height = boardHeight(stickies, heights) + (drag ? 120 : 0);

  return (
    <div className="tab-panel notes">
      <div className="notes__toolbar">
        <button className="button button--accent" onClick={() => add('note')} disabled={status === 'loading'}>
          + Note
        </button>
        <button className="button button--ghost" onClick={() => add('list')} disabled={status === 'loading'}>
          + To-do list
        </button>
        <button className="button button--ghost" onClick={tidyUp} disabled={stickies.length < 2}>
          Tidy up
        </button>
        <span className={`notes__meta ${status === 'error' ? 'notes__meta--error' : ''}`}>
          {STATUS_TEXT[status] ?? (data.updatedAt ? `Saved to ${where} · ${formatDate(data.updatedAt)}` : `Saved to ${where}`)}
        </span>
      </div>

      <div ref={boardRef} className={`board ${drag ? 'board--dragging' : ''}`} style={{ height }}>
        {stickies.length === 0 && status !== 'loading' && (
          <div className="board__empty">
            <p>Your board is empty.</p>
            <p>Stick a note for the next session, a clue, or that NPC's name you'll forget by Thursday.</p>
          </div>
        )}
        {stickies.map((s) => (
          <Sticky
            key={s.id}
            sticky={s}
            drag={drag}
            landed={landed === s.id}
            onGrab={onGrab}
            onKeyMove={onKeyMove}
            onChange={(changes) => patch(s.id, changes)}
            onDelete={() => remove(s.id)}
            onHeight={onHeight}
          />
        ))}
        <div ref={trashRef} className={`board__trash ${drag ? 'is-visible' : ''} ${overTrash ? 'is-over' : ''}`} aria-hidden={!drag}>
          <Icon name="trash" size={22} />
          <span>{overTrash ? 'Let go to throw away' : 'Drop here to throw away'}</span>
        </div>
      </div>
    </div>
  );
}

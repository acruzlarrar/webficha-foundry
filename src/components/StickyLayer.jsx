import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Icon } from './Icons.jsx';
import {
  STICKY_COLORS,
  PAGE_ANCHOR,
  createSticky,
  createItem,
  migrateNotes,
  randomTilt,
  anchorOffset,
  layerPosition,
  topZ,
  clampSize,
  STICKY_SIZE,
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
      rows={2}
      placeholder={placeholder}
      aria-label={label}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

function Sticky({ sticky, position, drag, landed, onGrab, onKeyMove, onChange, onDelete }) {
  const [draft, setDraft] = useState('');
  const [liveSize, setLiveSize] = useState(null); // tamaño mientras se arrastra la esquina
  const noteRef = useRef(null);
  const lifted = drag?.id === sticky.id;
  if (!position && !lifted) return null;

  const size = liveSize ?? (sticky.w ? { w: sticky.w, h: sticky.h } : null);
  const sized = !!size && !sticky.folded;
  const style = {
    ...(lifted
      ? { position: 'fixed', left: drag.clientX - drag.dx, top: drag.clientY - drag.dy, zIndex: 1000 }
      : { left: position.left, top: position.top, zIndex: 20 + (sticky.z ?? 0) }),
    ...(sized && { width: size.w, minHeight: size.h }),
    '--rot': `${sticky.rot}deg`,
  };

  const maxWidth = () => (noteRef.current?.parentElement?.clientWidth || STICKY_SIZE.maxW) - 8;
  const currentSize = () => size ?? { w: noteRef.current?.offsetWidth ?? 0, h: noteRef.current?.offsetHeight ?? 0 };

  const startResize = (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const start = { x: e.clientX, y: e.clientY, ...currentSize() };
    const limit = maxWidth();
    let next = null;
    const move = (ev) => {
      next = clampSize(start.w + ev.clientX - start.x, start.h + ev.clientY - start.y, limit);
      setLiveSize(next);
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      setLiveSize(null);
      if (next) onChange(next);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };

  const keyResize = (e) => {
    const steps = { ArrowLeft: [-16, 0], ArrowRight: [16, 0], ArrowUp: [0, -16], ArrowDown: [0, 16] };
    const step = steps[e.key];
    if (!step) return;
    e.preventDefault();
    const { w, h } = currentSize();
    onChange(clampSize(w + step[0], h + step[1], maxWidth()));
  };

  const setItems = (fn) => onChange({ items: fn(sticky.items) });
  const addItem = (e) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    setItems((items) => [...items, createItem(text)]);
    setDraft('');
  };
  const pending = sticky.items.filter((i) => !i.done).length;
  const summary = sticky.kind === 'list' ? sticky.title || 'To-do' : sticky.text.split('\n')[0] || 'Note';

  const classes = [
    'sticky',
    `sticky--${sticky.color}`,
    `sticky--${sticky.kind}`,
    lifted && 'sticky--lifted',
    landed && 'sticky--landed',
    sticky.folded && 'sticky--folded',
    sized && 'sticky--sized',
    liveSize && 'sticky--resizing',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div ref={noteRef} className={classes} style={style} data-sticky-id={sticky.id}>
      <div
        className="sticky__grip"
        role="button"
        tabIndex={0}
        aria-label="Drag to stick this note anywhere on the sheet (arrow keys also move it)"
        onPointerDown={(e) => onGrab(e, sticky)}
        onKeyDown={(e) => onKeyMove(e, sticky)}
      >
        <span className="sticky__tape" aria-hidden="true" />
      </div>

      {sticky.folded ? (
        <button className="sticky__unfold" onClick={() => onChange({ folded: false })} title="Unfold note">
          <span className="sticky__summary">{summary}</span>
          {sticky.kind === 'list' && pending > 0 && <span className="sticky__badge">{pending}</span>}
        </button>
      ) : (
        <>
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
            <button className="sticky__tool" onClick={() => onChange({ folded: true })} aria-label="Fold note" title="Fold">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
                <path d="M5 5h14v9l-5 5H5Z" />
                <path d="M14 19v-5h5" />
              </svg>
            </button>
            <button className="sticky__tool sticky__tool--danger" onClick={onDelete} aria-label="Throw this note away" title="Throw away">
              <Icon name="trash" size={15} />
            </button>
          </div>
          <div
            className="sticky__resize"
            role="button"
            tabIndex={0}
            aria-label="Resize note: drag the corner or use the arrow keys; double-click to reset"
            title="Drag to resize · double-click to reset"
            onPointerDown={startResize}
            onKeyDown={keyResize}
            onDoubleClick={() => onChange({ w: undefined, h: undefined })}
          />
        </>
      )}
      <span className="sticky__curl" aria-hidden="true" />
    </div>
  );
}

function findAnchor(clientX, clientY, page) {
  for (const el of document.elementsFromPoint?.(clientX, clientY) ?? []) {
    if (el.closest('.sticky')) continue;
    const anchor = el.closest('[data-note-anchor]');
    if (anchor && page.contains(anchor)) return anchor;
  }
  return page;
}

export default function StickyLayer({ notesStore, visible, onVisible }) {
  const [data, update, status] = useNotes(notesStore);
  const { stickies } = data;
  const layerRef = useRef(null);
  const trashRef = useRef(null);
  const [positions, setPositions] = useState({});
  const [drag, setDrag] = useState(null);
  const [overTrash, setOverTrash] = useState(false);
  const [landed, setLanded] = useState(null);
  const [padOpen, setPadOpen] = useState(false);
  const padRef = useRef(null);

  const page = () => layerRef.current?.parentElement;

  const layout = useCallback(() => {
    const layer = layerRef.current;
    const pageEl = layer?.parentElement;
    if (!layer || !pageEl) return;
    const layerRect = layer.getBoundingClientRect();
    const next = {};
    for (const s of stickies) {
      const anchorEl = pageEl.querySelector(`[data-note-anchor="${s.anchor}"]`) ?? pageEl;
      const noteEl = layer.querySelector(`[data-sticky-id="${s.id}"]`);
      next[s.id] = layerPosition(s, anchorEl.getBoundingClientRect(), layerRect, noteEl?.offsetWidth ?? 180);
    }
    setPositions((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
  }, [stickies]);

  useLayoutEffect(() => {
    layout();
  }, [layout, visible]);

  useEffect(() => {
    const pageEl = page();
    if (!pageEl) return undefined;
    let frame;
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(layout);
    };
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(schedule) : null;
    ro?.observe(pageEl);
    pageEl.querySelectorAll('[data-note-anchor]').forEach((el) => ro?.observe(el));
    window.addEventListener('resize', schedule);
    document.fonts?.ready.then(schedule);
    return () => {
      cancelAnimationFrame(frame);
      ro?.disconnect();
      window.removeEventListener('resize', schedule);
    };
  }, [layout]);

  useEffect(() => {
    if (!padOpen) return undefined;
    const close = (e) => {
      if (!padRef.current?.contains(e.target)) setPadOpen(false);
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [padOpen]);

  const patch = (id, changes) => update((list) => list.map((s) => (s.id === id ? { ...s, ...changes } : s)));
  const remove = (id) => update((list) => list.filter((s) => s.id !== id));

  const add = (kind) => {
    const pageEl = page();
    if (!pageEl) return;
    onVisible(true);
    const width = window.innerWidth < 560 ? 160 : 200;
    const jitter = (stickies.length % 5) * 14;
    const left = Math.max(8, window.innerWidth / 2 - width / 2 + jitter - 28);
    const top = Math.max(80, window.innerHeight * 0.28) + jitter;
    const anchorEl = findAnchor(left + 20, top + 20, pageEl);
    const { fx, dy } = anchorOffset(left, top, anchorEl.getBoundingClientRect());
    const sticky = createSticky(kind, { anchor: anchorEl.dataset.noteAnchor ?? PAGE_ANCHOR, fx, dy, z: topZ(stickies) + 1 });
    update((list) => [...list, sticky]);
    setLanded(sticky.id);
    setPadOpen(false);
  };

  const onGrab = (e, sticky) => {
    if (e.button !== undefined && e.button !== 0) return;
    e.preventDefault();
    const noteEl = e.currentTarget.parentElement;
    const rect = noteEl.getBoundingClientRect();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setDrag({ id: sticky.id, dx: e.clientX - rect.left, dy: e.clientY - rect.top, clientX: e.clientX, clientY: e.clientY, moved: false });
  };

  useEffect(() => {
    if (!drag) return undefined;
    const inTrash = (x, y) => {
      const r = trashRef.current?.getBoundingClientRect();
      return !!r && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
    };
    const move = (e) => {
      setDrag((d) => (d ? { ...d, clientX: e.clientX, clientY: e.clientY, moved: true } : d));
      setOverTrash(inTrash(e.clientX, e.clientY));
      if (e.clientY < 70) window.scrollBy(0, -14);
      else if (e.clientY > window.innerHeight - 70) window.scrollBy(0, 14);
    };
    const up = (e) => {
      const id = drag.id;
      if (inTrash(e.clientX, e.clientY)) {
        remove(id);
      } else {
        const pageEl = page();
        const noteLeft = e.clientX - drag.dx;
        const noteTop = e.clientY - drag.dy;
        const anchorEl = findAnchor(e.clientX, e.clientY, pageEl);
        const { fx, dy } = anchorOffset(noteLeft, noteTop, anchorEl.getBoundingClientRect());
        patch(id, { anchor: anchorEl.dataset.noteAnchor ?? PAGE_ANCHOR, fx, dy, rot: randomTilt(), z: topZ(stickies) + 1 });
        setLanded(id);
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
    const anchorEl = page()?.querySelector(`[data-note-anchor="${sticky.anchor}"]`) ?? page();
    const width = anchorEl?.getBoundingClientRect().width || 1000;
    const steps = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, -12], ArrowDown: [0, 12] };
    const step = steps[e.key];
    if (!step) return;
    e.preventDefault();
    patch(sticky.id, { fx: sticky.fx + step[0] / width, dy: sticky.dy + step[1] });
  };

  const pendingTodos = stickies.reduce((n, s) => n + (s.kind === 'list' ? s.items.filter((i) => !i.done).length : 0), 0);

  return (
    <>
      <div ref={layerRef} className={`sticky-layer ${visible ? '' : 'sticky-layer--hidden'}`} aria-label="Sticky notes">
        {stickies.map((s) => (
          <Sticky
            key={s.id}
            sticky={s}
            position={positions[s.id]}
            drag={drag}
            landed={landed === s.id}
            onGrab={onGrab}
            onKeyMove={onKeyMove}
            onChange={(changes) => patch(s.id, changes)}
            onDelete={() => remove(s.id)}
          />
        ))}
      </div>

      <div ref={trashRef} className={`sticky-trash ${drag?.moved ? 'is-visible' : ''} ${overTrash ? 'is-over' : ''}`} aria-hidden={!drag}>
        <Icon name="trash" size={22} />
        <span>{overTrash ? 'Let go to throw away' : 'Drop here to throw away'}</span>
      </div>

      <div className={`notes-pad ${padOpen ? 'notes-pad--open' : ''}`} ref={padRef}>
        {padOpen && (
          <div className="notes-pad__menu" role="menu">
            <span className="notes-pad__title">Sticky notes</span>
            <button className="notes-pad__item" onClick={() => add('note')} disabled={status === 'loading'}>
              <span className="notes-pad__swatch sticky__swatch--petal" /> New note
            </button>
            <button className="notes-pad__item" onClick={() => add('list')} disabled={status === 'loading'}>
              <span className="notes-pad__swatch sticky__swatch--cream" /> New to-do list
            </button>
            {stickies.length > 0 && (
              <>
                <button className="notes-pad__item" onClick={() => onVisible(!visible)}>
                  {visible ? 'Hide notes' : `Show notes (${stickies.length})`}
                </button>
                <button
                  className="notes-pad__item"
                  onClick={() => update((list) => list.map((s) => ({ ...s, folded: !list.every((x) => x.folded) })))}
                >
                  {stickies.every((s) => s.folded) ? 'Unfold all' : 'Fold all'}
                </button>
              </>
            )}
            <span className={`notes-pad__status ${status === 'error' ? 'is-error' : ''}`}>
              {status === 'error'
                ? "Couldn't save — check your connection"
                : status === 'saving'
                  ? 'Saving…'
                  : notesStore.where === 'profile'
                    ? 'Saved to your profile'
                    : 'Saved on this device'}
            </span>
            <span className="notes-pad__hint">Drag a note by its tape and stick it anywhere on the sheet.</span>
          </div>
        )}
        <button
          className="notes-pad__fab"
          onClick={() => setPadOpen((o) => !o)}
          aria-expanded={padOpen}
          aria-label="Sticky notes"
          title="Sticky notes"
        >
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true">
            <path d="M4.5 4.5h15v10l-5 5h-10Z" />
            <path d="M14.5 19.5v-5h5" />
            <path d="M8 9h8M8 12.5h5" strokeLinecap="round" />
          </svg>
          {(pendingTodos > 0 || (!visible && stickies.length > 0)) && (
            <span className="notes-pad__badge">{!visible ? stickies.length : pendingTodos}</span>
          )}
        </button>
      </div>
    </>
  );
}

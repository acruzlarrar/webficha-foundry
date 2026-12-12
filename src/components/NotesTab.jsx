import { useEffect, useRef, useState } from 'react';
import { Icon } from './Icons.jsx';
import { formatDate } from '../lib/app/format.js';

const EMPTY = { todos: [], notes: '', updatedAt: null };
const newId = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`);

// Carga y guarda las notas a través de `store` (navegador o cuenta), con guardado diferido.
function useNotes(store) {
  const [data, setData] = useState(EMPTY);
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
        setData({ ...EMPTY, ...loaded });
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

  const update = (fn) => {
    dirty.current = true;
    setData((d) => ({ ...fn(d), updatedAt: Date.now() }));
  };
  return [data, update, status];
}

const STATUS_TEXT = {
  loading: 'Loading…',
  saving: 'Saving…',
  error: "Couldn't save. Check your connection; your changes are kept on screen.",
};

export default function NotesTab({ notesStore }) {
  const [data, update, status] = useNotes(notesStore);
  const [draft, setDraft] = useState('');
  const pending = data.todos.filter((t) => !t.done);
  const done = data.todos.filter((t) => t.done);
  const where = notesStore.where === 'account' ? 'your account' : 'this browser';

  const addTodo = (e) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    update((d) => ({ ...d, todos: [...d.todos, { id: newId(), text, done: false, createdAt: Date.now() }] }));
    setDraft('');
  };
  const toggle = (id) => update((d) => ({ ...d, todos: d.todos.map((t) => (t.id === id ? { ...t, done: !t.done } : t)) }));
  const remove = (id) => update((d) => ({ ...d, todos: d.todos.filter((t) => t.id !== id) }));
  const clearDone = () => update((d) => ({ ...d, todos: d.todos.filter((t) => !t.done) }));

  const renderTodo = (t) => (
    <li key={t.id} className={`todo ${t.done ? 'todo--done' : ''}`}>
      <label className="todo__check">
        <input type="checkbox" checked={t.done} onChange={() => toggle(t.id)} />
        <span className="todo__box" aria-hidden="true" />
        <span className="todo__text">{t.text}</span>
      </label>
      <button className="todo__remove" onClick={() => remove(t.id)} aria-label={`Delete "${t.text}"`}>
        <Icon name="close" size={14} />
      </button>
    </li>
  );

  return (
    <div className="tab-panel notes">
      <section>
        <h3 className="section-title">
          For next session <span className="section-title__note">{pending.length ? `${pending.length} to do` : 'all clear'}</span>
        </h3>
        <form className="todo-add" onSubmit={addTodo}>
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Buy healing potions, ask the blacksmith about the runes…"
            aria-label="New to-do"
            maxLength={300}
            disabled={status === 'loading'}
          />
          <button className="button button--accent" type="submit" disabled={!draft.trim()}>
            Add
          </button>
        </form>
        {pending.length > 0 && <ul className="todos">{pending.map(renderTodo)}</ul>}
        {done.length > 0 && (
          <>
            <div className="todos__done-head">
              <span>Done</span>
              <button className="link-button" onClick={clearDone}>
                Clear done
              </button>
            </div>
            <ul className="todos">{done.map(renderTodo)}</ul>
          </>
        )}
      </section>

      <section>
        <h3 className="section-title">Notes</h3>
        <textarea
          className="notes__area"
          value={data.notes}
          onChange={(e) => update((d) => ({ ...d, notes: e.target.value }))}
          placeholder="NPCs, clues, loot to split, that suspicious innkeeper…"
          rows={10}
          aria-label="Notes"
          disabled={status === 'loading'}
        />
        <p className={`notes__meta ${status === 'error' ? 'notes__meta--error' : ''}`}>
          {STATUS_TEXT[status] ??
            (data.updatedAt ? `Saved to ${where} · ${formatDate(data.updatedAt)}` : `Notes are saved to ${where}.`)}
        </p>
      </section>
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import { formatDate } from '../lib/app/format.js';
import { suggestName, cleanName, NAME_MAX } from '../lib/app/library.js';

// Al cargar un JSON: nombre con el que aparece en la lista y, si ya tienes a ese personaje, si es una ficha nueva o sustituye a otra.
export default function LoadDialog({ item, matches, remaining, onConfirm, onCancel }) {
  const suggested = suggestName(item.name, item.exportedAt, matches);
  const [name, setName] = useState(suggested);
  const [target, setTarget] = useState('new');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const inputRef = useRef(null);
  const cancelRef = useRef(onCancel);
  cancelRef.current = saving ? () => {} : onCancel;

  useEffect(() => {
    inputRef.current?.select();
    const onKey = (e) => e.key === 'Escape' && cancelRef.current();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const choose = (value) => {
    setTarget(value);
    setName(value === 'new' ? suggested : matches.find((m) => m.id === value).name);
  };

  // Se queda abierto mientras guarda; si falla, enseña el error y se puede reintentar.
  const submit = async (e) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      await onConfirm({ name: cleanName(name, item.name), replaceId: target === 'new' ? null : target });
    } catch (err) {
      setError(err.message || "Couldn't save this sheet.");
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" onPointerDown={(e) => e.target === e.currentTarget && cancelRef.current()}>
      <form className="modal card" role="dialog" aria-modal="true" aria-labelledby="load-title" onSubmit={submit}>
        <h2 id="load-title" className="modal__title">
          Load {item.name}
        </h2>
        <p className="modal__meta">
          Exported {formatDate(item.exportedAt)}
          {remaining > 0 && ` · ${remaining} more file${remaining === 1 ? '' : 's'} after this one`}
        </p>

        <label className="auth-form__field">
          <span>Name in your list</span>
          <input
            ref={inputRef}
            className="modal__name"
            value={name}
            maxLength={NAME_MAX}
            onChange={(e) => setName(e.target.value)}
            placeholder={item.name}
          />
        </label>

        {matches.length > 0 && (
          <fieldset className="modal__choices">
            <legend>You already have {item.name}</legend>
            <label className="choice">
              <input type="radio" name="target" value="new" checked={target === 'new'} onChange={() => choose('new')} />
              <span>
                <strong>Keep both</strong>
                <small>Adds it as a new sheet with the same portrait and toggles. Its sticky notes start fresh.</small>
              </span>
            </label>
            {matches.map((m) => (
              <label key={m.id} className="choice">
                <input type="radio" name="target" value={m.id} checked={target === m.id} onChange={() => choose(m.id)} />
                <span>
                  <strong>Replace “{m.name}”</strong>
                  <small>Exported {formatDate(m.exportedAt)}. Keeps its portrait, toggles and notes.</small>
                </span>
              </label>
            ))}
          </fieldset>
        )}

        {error && (
          <p className="modal__error" role="alert">
            {error}
          </p>
        )}

        <div className="modal__actions">
          <button type="button" className="button button--ghost" onClick={onCancel} disabled={saving}>
            Cancel
          </button>
          <button type="submit" className="button button--accent" disabled={saving}>
            {saving ? 'Saving…' : error ? 'Try again' : target === 'new' ? 'Save sheet' : 'Replace sheet'}
          </button>
        </div>
      </form>
    </div>
  );
}

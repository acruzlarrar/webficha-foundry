import { useEffect, useRef, useState } from 'react';
import { Icon } from './Icons.jsx';

const THEMES = [
  ['auto', 'Auto'],
  ['light', 'Light'],
  ['dark', 'Dark'],
];

export default function TopBar({ entries, currentId, onSelect, onUpload, onDelete, settings, onSettings, accountSlot }) {
  const fileRef = useRef(null);
  const [open, setOpen] = useState(false);
  const menuRef = useRef(null);
  const current = entries.find((e) => e.id === currentId);

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => {
      if (!menuRef.current?.contains(e.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [open]);

  return (
    <div className="topbar">
      <div className="topbar__inner">
        <span className="brand">
          <Icon name="d20" size={22} />
          <span className="brand__text">Character Codex</span>
        </span>

        {entries.length > 0 && (
          <label className="picker">
            <span className="visually-hidden">Character</span>
            <select value={currentId ?? ''} onChange={(e) => onSelect(e.target.value)}>
              {entries.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                  {e.source === 'upload' ? ' (this browser)' : ''}
                </option>
              ))}
            </select>
          </label>
        )}

        <div className="topbar__actions">
          <button className="button button--ghost" onClick={() => fileRef.current?.click()} title="Load a sheet (.json)">
            <Icon name="upload" size={18} />
            <span className="button__label">Load</span>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            multiple
            hidden
            onChange={(e) => {
              if (e.target.files?.length) onUpload([...e.target.files]);
              e.target.value = '';
            }}
          />
          {accountSlot}
          <div className="menu" ref={menuRef}>
            <button className="icon-button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label="Settings">
              <Icon name="settings" />
            </button>
            {open && (
              <div className="menu__popover" role="menu">
                <fieldset className="menu__group">
                  <legend>Theme</legend>
                  <div className="segmented">
                    {THEMES.map(([key, text]) => (
                      <button
                        key={key}
                        className={settings.theme === key ? 'is-active' : ''}
                        onClick={() => onSettings({ ...settings, theme: key })}
                      >
                        {text}
                      </button>
                    ))}
                  </div>
                </fieldset>
                <label className="menu__check">
                  <input
                    type="checkbox"
                    checked={settings.houseCrit}
                    onChange={(e) => onSettings({ ...settings, houseCrit: e.target.checked })}
                  />
                  <span>
                    House rule critical
                    <small>Dice + half the dice maximum + modifiers</small>
                  </span>
                </label>
                {(current?.source === 'upload' || current?.source === 'cloud') && (
                  <button
                    className="button button--danger"
                    onClick={() => {
                      if (window.confirm(current.source === 'cloud' ? `Delete ${current.name} from your account?` : `Remove ${current.name} from this browser?`)) {
                        onDelete(current);
                        setOpen(false);
                      }
                    }}
                  >
                    <Icon name="trash" size={18} /> Remove this sheet
                  </button>
                )}
                {current?.source === 'preset' && current.overridden && (
                  <button
                    className="button button--ghost"
                    onClick={() => {
                      onDelete(current);
                      setOpen(false);
                    }}
                  >
                    Revert to the party version
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

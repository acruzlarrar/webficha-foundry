import { useEffect, useRef, useState } from 'react';
import { Icon } from './Icons.jsx';
import { cleanName, NAME_MAX } from '../lib/app/library.js';

const THEMES = [
  ['auto', 'Auto'],
  ['light', 'Light'],
  ['dark', 'Dark'],
];

// Campo para renombrar la ficha actual: Enter o salir del campo guarda, Escape cancela.
function RenameField({ name, onDone }) {
  const [value, setValue] = useState(name);
  const ref = useRef(null);
  const done = useRef(false);

  useEffect(() => {
    ref.current?.select();
  }, []);

  const finish = (save) => {
    if (done.current) return;
    done.current = true;
    onDone(save ? cleanName(value, name) : null);
  };

  return (
    <form
      className="picker picker--rename"
      onSubmit={(e) => {
        e.preventDefault();
        finish(true);
      }}
    >
      <input
        ref={ref}
        value={value}
        maxLength={NAME_MAX}
        aria-label="Sheet name"
        onChange={(e) => setValue(e.target.value)}
        onBlur={() => finish(true)}
        onKeyDown={(e) => e.key === 'Escape' && finish(false)}
      />
    </form>
  );
}

export default function TopBar({ entries, currentId, onSelect, onUpload, onDelete, onRename, settings, onSettings, accountSlot, showTarotToggle = false, showCards3dToggle = false, showWorkshopToggles = false, onOpenThemes = null }) {
  const fileRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const menuRef = useRef(null);
  const current = entries.find((e) => e.id === currentId);
  const canRename = !!onRename && !!current && (current.source !== 'preset' || current.overridden);
  const canDelete = current?.source === 'upload' || current?.source === 'cloud';

  const confirmDelete = () => {
    const question =
      current.source === 'cloud'
        ? `Delete "${current.name}" from your profile? Its portrait and sticky notes go with it.`
        : `Remove "${current.name}" from this browser? Its portrait and sticky notes go with it.`;
    if (window.confirm(question)) onDelete(current);
  };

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

        {entries.length > 0 &&
          (editing && current ? (
            <RenameField
              name={current.name}
              onDone={(name) => {
                setEditing(false);
                if (name) onRename(current, name);
              }}
            />
          ) : (
            <div className="picker">
              <label className="picker__select">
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
              {canRename && (
                <button className="icon-button picker__rename" onClick={() => setEditing(true)} aria-label="Rename this sheet" title="Rename">
                  <Icon name="edit" size={17} />
                </button>
              )}
              {canDelete && (
                <button className="icon-button picker__rename picker__delete" onClick={confirmDelete} aria-label="Delete this sheet" title="Delete">
                  <Icon name="trash" size={17} />
                </button>
              )}
            </div>
          ))}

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
                <label className="menu__check">
                  <input
                    type="checkbox"
                    checked={settings.bgArt !== false}
                    onChange={(e) => onSettings({ ...settings, bgArt: e.target.checked })}
                  />
                  <span>
                    Background art
                    <small>A candlelit library behind the sheet (dark mode)</small>
                  </span>
                </label>
                {showTarotToggle && (
                  <label className="menu__check">
                    <input
                      type="checkbox"
                      checked={!!settings.tarot}
                      onChange={(e) => onSettings({ ...settings, tarot: e.target.checked })}
                    />
                    <span>
                      Deck of Many Things
                      <small>Fortune-telling deck, saved in this browser</small>
                    </span>
                  </label>
                )}
                <label className="menu__check">
                  <input type="checkbox" checked={!!settings.skins} onChange={(e) => onSettings({ ...settings, skins: e.target.checked })} />
                  <span>
                    Character themes
                    <small>Each sheet can wear its own look (off: the classic codex)</small>
                  </span>
                </label>
                {settings.skins && (
                  <div className="menu__sub">
                    {onOpenThemes && (
                      <button
                        type="button"
                        className="button button--ghost menu__theme-btn"
                        onClick={() => {
                          setOpen(false);
                          onOpenThemes();
                        }}
                      >
                        Choose this sheet's theme…
                      </button>
                    )}
                    <label className="menu__check">
                      <input type="checkbox" checked={settings.themeEffects !== false} onChange={(e) => onSettings({ ...settings, themeEffects: e.target.checked })} />
                      <span>
                        Theme effects
                        <small>Everything animated in themes</small>
                      </span>
                    </label>
                    <label className="menu__check">
                      <input
                        type="checkbox"
                        checked={settings.ambient !== false}
                        disabled={settings.themeEffects === false}
                        onChange={(e) => onSettings({ ...settings, ambient: e.target.checked })}
                      />
                      <span>Ambient background</span>
                    </label>
                    <label className="menu__check">
                      <input
                        type="checkbox"
                        checked={settings.cursorTrail !== false}
                        disabled={settings.themeEffects === false}
                        onChange={(e) => onSettings({ ...settings, cursorTrail: e.target.checked })}
                      />
                      <span>Cursor trail</span>
                    </label>
                  </div>
                )}
                {showTarotToggle && (
                  <label className="menu__check">
                    <input
                      type="checkbox"
                      checked={!!settings.enchanting}
                      onChange={(e) => onSettings({ ...settings, enchanting: e.target.checked })}
                    />
                    <span>
                      Enchanting workshop
                      <small>Enchantment projects and formulas, saved in this browser</small>
                    </span>
                  </label>
                )}
                {showCards3dToggle && (
                  <label className="menu__check">
                    <input
                      type="checkbox"
                      checked={settings.cards3d !== false}
                      onChange={(e) => onSettings({ ...settings, cards3d: e.target.checked })}
                    />
                    <span>
                      3D cards
                      <small>Shuffle, deal and flip the deck in 3D</small>
                    </span>
                  </label>
                )}
                {showWorkshopToggles && (
                  <>
                    <label className="menu__check">
                      <input
                        type="checkbox"
                        checked={settings.workshop3d !== false}
                        onChange={(e) => onSettings({ ...settings, workshop3d: e.target.checked })}
                      />
                      <span>
                        3D workshop
                        <small>Enchant at a candlelit bench, with your hands</small>
                      </span>
                    </label>
                    {settings.workshop3d !== false && (
                      <div className="menu__sub">
                        <label className="menu__check">
                          <input
                            type="checkbox"
                            checked={!!settings.workshopSounds}
                            onChange={(e) => onSettings({ ...settings, workshopSounds: e.target.checked })}
                          />
                          <span>Workshop sounds</span>
                        </label>
                        <label className="menu__check">
                          <input
                            type="checkbox"
                            checked={!!settings.quickEnchant}
                            onChange={(e) => onSettings({ ...settings, quickEnchant: e.target.checked })}
                          />
                          <span>
                            Quick enchant
                            <small>Buttons only, short animations</small>
                          </span>
                        </label>
                      </div>
                    )}
                  </>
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

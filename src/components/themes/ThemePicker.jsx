import { useEffect, useMemo, useRef } from 'react';
import './themes-ui.css';
import { THEMES, themeLook, resolveVariant, themeById, DICE_SWATCHES, readableDice } from '../../lib/app/themes.js';

/** Modo efectivo (claro/oscuro) para pintar las miniaturas igual que la página. */
function currentMode(themeSetting) {
  if (themeSetting === 'light' || themeSetting === 'dark') return themeSetting;
  return globalThis.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

/** Una mini ficha con los colores del tema: cabecera, tarjetas, texto, acento y el dado. */
function Mini({ theme, variant, mode }) {
  const { tokens: t, dice } = themeLook(theme, variant, mode);
  return (
    <span className="tp-mini" style={{ background: t.bg }} aria-hidden="true">
      <span className="tp-mini__head" style={{ background: t.paper, borderColor: t.line }}>
        <span className="tp-mini__portrait" style={{ background: t.petal, borderColor: t.accent }} />
        <span className="tp-mini__lines">
          <span style={{ background: t.heading, width: '70%', height: 6 }} />
          <span style={{ background: t.inkSoft, width: '45%' }} />
        </span>
      </span>
      <span className="tp-mini__row">
        <span className="tp-mini__card" style={{ background: t.paper, borderColor: t.line }}>
          <span style={{ background: t.ink, width: '80%' }} />
          <span style={{ background: t.inkSoft, width: '60%' }} />
          <span style={{ background: t.bubble, width: '40%' }} />
        </span>
        <span className="tp-mini__card" style={{ background: t.paper2, borderColor: t.line }}>
          <span className="tp-mini__die" style={{ background: dice.color }} />
          <span style={{ background: t.accent, width: '55%' }} />
        </span>
      </span>
    </span>
  );
}

/**
 * Selector de tema de la ficha. Al pasar por encima se previsualiza (onPreview); al pulsar se guarda (onChange).
 * Los temas son de la ficha: se guardan con ella y la siguen en cualquier dispositivo.
 */
export default function ThemePicker({ appearance = {}, themeSetting = 'auto', onChange, onPreview, onClose }) {
  const mode = currentMode(themeSetting);
  const doneRef = useRef(null);
  const skin = appearance.skin ?? 'classic';
  const seasons = useMemo(() => THEMES.find((t) => t.id === 'seasons'), []);

  // Las funciones del padre cambian en cada render: se leen de una ref para que el efecto solo corra al abrir y cerrar
  // (si no, cada vista previa volvería a montar el efecto y su limpieza la borraría al instante).
  const handlers = useRef({ onClose, onPreview });
  handlers.current = { onClose, onPreview };
  useEffect(() => {
    doneRef.current?.focus();
    const onKey = (e) => e.key === 'Escape' && handlers.current.onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      handlers.current.onPreview(null);
    };
  }, []);

  const current = themeById(skin);
  const themeDice = current.id === 'classic' ? null : themeLook(current, appearance.variant, mode).dice.color;
  const custom = appearance.dice && appearance.dice !== 'theme' && !DICE_SWATCHES.includes(appearance.dice);
  const setDice = (value) => {
    const next = { ...appearance, skin };
    if (value === 'theme') delete next.dice;
    else next.dice = value;
    onChange(next);
  };

  const choose = (theme, variant) => {
    const next = { ...appearance, skin: theme.id };
    if (theme.variants) next.variant = variant ?? appearance.variant ?? theme.defaultVariant;
    else delete next.variant;
    onChange(next);
  };

  return (
    <div className="modal-backdrop" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal card tp" role="dialog" aria-modal="true" aria-labelledby="tp-title">
        <header className="tp__head">
          <h2 id="tp-title" className="modal__title">
            Sheet theme
          </h2>
          <p className="modal__meta">Saved with this sheet, so it follows the character on any device. Hover to preview.</p>
        </header>
        <ul className="tp__grid" onPointerLeave={() => onPreview(null)}>
          {THEMES.map((theme) => {
            const active = skin === theme.id;
            const variant = theme.variants ? (active ? appearance.variant : theme.defaultVariant) : null;
            return (
              <li key={theme.id}>
                <button
                  type="button"
                  className={`tp__card ${active ? 'is-active' : ''}`}
                  aria-pressed={active}
                  onClick={() => choose(theme)}
                  onPointerEnter={() => onPreview({ ...appearance, skin: theme.id, variant })}
                  onFocus={() => onPreview({ ...appearance, skin: theme.id, variant })}
                >
                  <Mini theme={theme} variant={variant} mode={mode} />
                  <span className="tp__name">
                    {theme.name}
                    {theme.id === 'classic' && <small> · default</small>}
                  </span>
                  <span className="tp__blurb">{theme.blurb}</span>
                </button>
              </li>
            );
          })}
        </ul>

        {skin === 'seasons' && (
          <fieldset className="tp__variants">
            <legend>Season</legend>
            <label className={`tp__variant ${(appearance.variant ?? 'auto') === 'auto' ? 'is-active' : ''}`}>
              <input type="radio" name="season" checked={(appearance.variant ?? 'auto') === 'auto'} onChange={() => choose(seasons, 'auto')} />
              Follow real season <small>({seasons.variants[resolveVariant(seasons, 'auto')].name.toLowerCase()} now)</small>
            </label>
            {Object.entries(seasons.variants).map(([key, v]) => (
              <label key={key} className={`tp__variant ${appearance.variant === key ? 'is-active' : ''}`}>
                <input type="radio" name="season" checked={appearance.variant === key} onChange={() => choose(seasons, key)} />
                {v.name}
              </label>
            ))}
          </fieldset>
        )}

        <fieldset className="tp__dice">
          <legend>Dice</legend>
          <label className={`tp__swatch tp__swatch--theme ${!appearance.dice || appearance.dice === 'theme' ? 'is-active' : ''}`} title="The theme's colour">
            <input type="radio" name="dice" checked={!appearance.dice || appearance.dice === 'theme'} onChange={() => setDice('theme')} />
            <span className="tp__chip" style={{ background: themeDice ?? '#613f75' }} aria-hidden="true" />
            Theme
          </label>
          {DICE_SWATCHES.map((c) => (
            <label key={c} className={`tp__swatch ${appearance.dice === c ? 'is-active' : ''}`} title={c}>
              <input type="radio" name="dice" checked={appearance.dice === c} onChange={() => setDice(c)} />
              <span className="tp__chip" style={{ background: c }} aria-hidden="true" />
              <span className="visually-hidden">{c}</span>
            </label>
          ))}
          <label className={`tp__swatch ${custom ? 'is-active' : ''}`} title="Your own colour">
            <input type="color" value={custom ? appearance.dice : themeDice ?? '#613f75'} onChange={(e) => setDice(readableDice(e.target.value))} aria-label="Your own dice colour" />
            Custom
          </label>
        </fieldset>

        <div className="modal__actions">
          <button ref={doneRef} type="button" className="button button--accent" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

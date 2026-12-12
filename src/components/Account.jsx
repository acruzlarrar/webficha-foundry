import { useEffect, useRef, useState } from 'react';
import { Icon } from './Icons.jsx';
import { displayName } from '../lib/app/profiles.js';

/** Perfil activo en la barra superior: cambiar de personaje y subir las fichas que había en este navegador. */
export default function Account({ profile, onSwitch, localCount, onMigrate, offline }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => {
      if (!ref.current?.contains(e.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [open]);

  if (!profile) return null;
  const name = displayName(profile);

  const migrate = async () => {
    setBusy(true);
    try {
      await onMigrate();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="menu account" ref={ref}>
      <button
        className="button button--ghost account__button account__button--on"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        title={`Playing as ${name}`}
      >
        <span className="account__initial" aria-hidden="true">
          {name[0]}
        </span>
        <span className="button__label">{name}</span>
        {offline && <span className="account__offline" title="Offline: showing your last saved copy" />}
      </button>
      {open && (
        <div className="menu__popover account__popover" role="dialog" aria-label="Profile">
          <div className="auth-form">
            <span className="account__title">{name}</span>
            <p className="account__text">
              Your sheets, portraits and notes are saved to the {name} profile and open on any device where you enter this name and the party code.
              {offline && ' You are offline right now, so you are seeing your last saved copy.'}
            </p>
            {localCount > 0 && (
              <button className="button button--accent" disabled={busy} onClick={migrate}>
                {busy ? 'Moving…' : `Move ${localCount} sheet${localCount === 1 ? '' : 's'} from this browser to ${name}`}
              </button>
            )}
            <button className="button button--ghost" onClick={onSwitch}>
              <Icon name="user" size={16} /> Switch character
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

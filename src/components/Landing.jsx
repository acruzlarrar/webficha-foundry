import { useState } from 'react';
import { Icon } from './Icons.jsx';
import { profileId, displayName } from '../lib/app/profiles.js';
import { enter, isAccessError } from '../lib/app/cloud.js';
import { storage } from '../lib/app/storage.js';

const FEATURES = [
  ['d20', 'Roll from your sheet', 'Tap any save, skill or attack and the 3D dice hit the table.'],
  ['feat', 'Always up to date', 'Upload your Foundry export once and open it on any device.'],
  ['loot', 'Sticky notes', 'Stick reminders anywhere on your sheet, like on paper.'],
];

export default function Landing({ onEnter, initialName = '', notice = null }) {
  const [name, setName] = useState(initialName ? displayName(initialName) : '');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(notice);
  const id = profileId(name);

  const submit = async (e) => {
    e.preventDefault();
    const partyCode = code.trim();
    if (!id || !partyCode) return;
    setBusy(true);
    setError(null);
    try {
      await enter(id, partyCode);
      onEnter(id, partyCode);
    } catch (err) {
      if (isAccessError(err)) {
        setError("That name and party code don't match. Check both with your DM.");
      } else if (storage.cloudCache(id)) {
        // Sin conexión: si este dispositivo ya conocía el perfil, se entra con la copia guardada.
        onEnter(id, partyCode);
      } else {
        setError("Couldn't reach the codex. Check your connection and try again.");
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="landing">
      <div className="landing__decor" aria-hidden="true">
        <svg className="landing__d20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="0.6" strokeLinejoin="round">
          <path d="M12 2.5 20.5 7.3v9.4L12 21.5l-8.5-4.8V7.3Z" />
          <path d="M12 2.5 7.5 15h9Z" />
          <path d="M3.5 7.3 7.5 15M20.5 7.3 16.5 15M7.5 15 12 21.5 16.5 15" />
        </svg>
        <span className="landing__note landing__note--a">Buy potions!</span>
        <span className="landing__note landing__note--b">Ask about the runes</span>
        <span className="landing__note landing__note--c">nat 20 ✓</span>
      </div>

      <section className="landing__hero">
        <span className="landing__brand">
          <Icon name="d20" size={30} />
        </span>
        <h1 className="landing__title">Character Codex</h1>
        <p className="landing__tagline">Your Foundry character sheet, in your pocket — even when the server is asleep.</p>
        <ul className="landing__features">
          {FEATURES.map(([icon, title, text]) => (
            <li key={title}>
              <span className="landing__feature-icon">
                <Icon name={icon} size={20} />
              </span>
              <span>
                <strong>{title}</strong>
                {text}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="landing__card card">
        <h2 className="landing__card-title">Who goes there?</h2>
        <p className="landing__card-sub">Speak your character's name and the party code to open your codex.</p>
        <form className="auth-form" onSubmit={submit}>
          <label className="auth-form__field">
            <span>Character name</span>
            <input
              className="landing__name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="username"
              autoCapitalize="words"
              spellCheck={false}
              placeholder="Your character's name"
              required
              autoFocus={!initialName}
            />
          </label>
          <label className="auth-form__field">
            <span>Party code</span>
            <input
              className="landing__code"
              type="password"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              autoComplete="current-password"
              spellCheck={false}
              placeholder="Ask your DM"
              required
              autoFocus={!!initialName}
            />
          </label>
          <button className="button button--accent" type="submit" disabled={busy || !id || !code.trim()}>
            {busy ? 'Opening…' : id ? `Enter as ${displayName(id)}` : 'Enter'}
          </button>
          {error && <p className="auth-form__message auth-form__message--error">{error}</p>}
        </form>
      </section>
    </main>
  );
}

import { useState } from 'react';
import { Icon } from './Icons.jsx';
import { profileId, displayName } from '../lib/app/profiles.js';
import { profileExists } from '../lib/app/cloud.js';
import { storage } from '../lib/app/storage.js';

const FEATURES = [
  ['d20', 'Roll from your sheet', 'Tap any save, skill or attack and the 3D dice hit the table.'],
  ['feat', 'Always up to date', 'Upload your Foundry export once and open it on any device.'],
  ['loot', 'Sticky notes', 'Stick reminders anywhere on your sheet, like on paper.'],
];

export default function Landing({ onEnter }) {
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    const id = profileId(name);
    if (!id) return;
    setBusy(true);
    setError(null);
    try {
      if (await profileExists(id)) onEnter(id);
      else setError("No adventurer by that name in this party. Check the spelling with your DM.");
    } catch {
      // Sin conexión: si este dispositivo ya conocía el perfil, se entra con la copia guardada.
      if (storage.cloudCache(id)) onEnter(id);
      else setError("Couldn't reach the codex. Check your connection and try again.");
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
        <p className="landing__card-sub">Speak your character's name to open your codex.</p>
        <form className="auth-form" onSubmit={submit}>
          <label className="auth-form__field">
            <span>Character name</span>
            <input
              className="landing__name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="off"
              autoCapitalize="words"
              spellCheck={false}
              placeholder="Your character's name"
              required
              autoFocus
            />
          </label>
          <button className="button button--accent" type="submit" disabled={busy || !profileId(name)}>
            {busy ? 'Opening…' : profileId(name) ? `Enter as ${displayName(profileId(name))}` : 'Enter'}
          </button>
          {error && <p className="auth-form__message auth-form__message--error">{error}</p>}
        </form>
      </section>
    </main>
  );
}

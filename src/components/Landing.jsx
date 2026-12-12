import { Icon, Divider } from './Icons.jsx';
import { SignInForm, InviteForm } from './AuthForms.jsx';

const FEATURES = [
  ['d20', 'Roll from your sheet', 'Tap any save, skill or attack and the 3D dice hit the table.'],
  ['feat', 'Always up to date', 'Upload your Foundry export once and open it on any device.'],
  ['loot', 'Sticky notes', 'Pin to-dos for next session right next to your character.'],
];

export default function Landing({ account, onRefresh, onGuest }) {
  const loading = account.status === 'loading';
  return (
    <main className="landing">
      <div className="landing__decor" aria-hidden="true">
        <svg className="landing__d20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="0.6" strokeLinejoin="round">
          <path d="M12 2.5 20.5 7.3v9.4L12 21.5l-8.5-4.8V7.3Z" />
          <path d="M12 2.5 7.5 15h9Z" />
          <path d="M3.5 7.3 7.5 15M20.5 7.3 16.5 15M7.5 15 12 21.5 16.5 15" />
        </svg>
        <span className="landing__note landing__note--a">Buy potions!</span>
        <span className="landing__note landing__note--b">Ask Hilda about the runes</span>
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
        {loading && (
          <div className="landing__loading">
            <Icon name="d20" size={32} className="roll-card__spinner" />
            <span>Opening the codex…</span>
          </div>
        )}
        {account.status === 'signedOut' && (
          <>
            <h2 className="landing__card-title">Welcome, adventurer</h2>
            <p className="landing__card-sub">Sign in, or create your account with the invite code from your DM.</p>
            <SignInForm onDone={onRefresh} />
          </>
        )}
        {account.status === 'needsInvite' && (
          <>
            <h2 className="landing__card-title">Join the party</h2>
            <p className="landing__card-sub">One last step: this codex is invite-only.</p>
            <InviteForm account={account} onJoined={onRefresh} />
          </>
        )}
        {!loading && (
          <>
            <Divider />
            <button className="link-button landing__guest" onClick={onGuest}>
              Continue without an account
            </button>
            <p className="landing__guest-note">Sheets and notes will only be saved on this device.</p>
          </>
        )}
      </section>
    </main>
  );
}

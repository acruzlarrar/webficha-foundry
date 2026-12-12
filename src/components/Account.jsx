import { useEffect, useRef, useState } from 'react';
import { Icon } from './Icons.jsx';
import { sendMagicLink, redeemInvite, signOut } from '../lib/app/cloud.js';

export default function Account({ account, onRefresh, localCount, onMigrate, offline }) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);
  const ref = useRef(null);

  useEffect(() => {
    if (account.status === 'needsInvite') setOpen(true);
  }, [account.status]);

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => {
      if (!ref.current?.contains(e.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [open]);

  if (account.status === 'disabled') return null;

  const run = async (fn) => {
    setBusy(true);
    setMessage(null);
    try {
      await fn();
    } catch (e) {
      setMessage({ kind: 'error', text: e.message });
    } finally {
      setBusy(false);
    }
  };

  const signedIn = account.status === 'ready' || account.status === 'needsInvite';
  const label = signedIn ? account.user?.email : 'Sign in';

  return (
    <div className="menu account" ref={ref}>
      <button
        className={`button button--ghost account__button ${account.status === 'ready' ? 'account__button--on' : ''}`}
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        title={label}
      >
        <Icon name="user" size={18} />
        <span className="button__label">{account.status === 'ready' ? 'Account' : 'Sign in'}</span>
        {offline && <span className="account__offline" title="Offline: showing your last saved copy" />}
      </button>
      {open && (
        <div className="menu__popover account__popover" role="dialog" aria-label="Account">
          {account.status === 'loading' && <p className="account__text">Checking your session…</p>}

          {account.status === 'signedOut' && (
            <form
              className="account__form"
              onSubmit={(e) => {
                e.preventDefault();
                run(async () => {
                  await sendMagicLink(email.trim());
                  setMessage({ kind: 'ok', text: `Check ${email.trim()} for a sign-in link.` });
                });
              }}
            >
              <span className="account__title">Sign in</span>
              <p className="account__text">Save your sheets and notes to your account and open them on any device. We'll email you a sign-in link, no password needed.</p>
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" />
              <button className="button button--accent" type="submit" disabled={busy || !email.trim()}>
                {busy ? 'Sending…' : 'Email me a link'}
              </button>
            </form>
          )}

          {account.status === 'needsInvite' && (
            <form
              className="account__form"
              onSubmit={(e) => {
                e.preventDefault();
                run(async () => {
                  const ok = await redeemInvite(code);
                  if (!ok) throw new Error("That code doesn't look right. Ask your DM for the party code.");
                  await onRefresh();
                  setOpen(false);
                });
              }}
            >
              <span className="account__title">Join the party</span>
              <p className="account__text">Signed in as {account.user?.email}. Enter the invite code your DM gave you.</p>
              <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Invite code" autoComplete="off" required />
              <button className="button button--accent" type="submit" disabled={busy || !code.trim()}>
                {busy ? 'Checking…' : 'Join'}
              </button>
              <button type="button" className="link-button" onClick={() => run(signOut)}>
                Use a different email
              </button>
            </form>
          )}

          {account.status === 'ready' && (
            <div className="account__form">
              <span className="account__title">Your account</span>
              <p className="account__text">
                {account.user?.email}
                <br />
                Your sheets, portraits and notes are private and synced to this account.
                {offline && ' You are offline right now, so you are seeing your last saved copy.'}
              </p>
              {localCount > 0 && (
                <button className="button button--accent" disabled={busy} onClick={() => run(onMigrate)}>
                  {busy ? 'Moving…' : `Move ${localCount} sheet${localCount === 1 ? '' : 's'} from this browser to my account`}
                </button>
              )}
              <button className="button button--ghost" onClick={() => run(signOut)} disabled={busy}>
                Sign out
              </button>
            </div>
          )}

          {message && <p className={`account__message account__message--${message.kind}`}>{message.text}</p>}
        </div>
      )}
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import { Icon } from './Icons.jsx';
import { SignInForm, InviteForm } from './AuthForms.jsx';
import { signOut } from '../lib/app/cloud.js';

export default function Account({ account, onRefresh, localCount, onMigrate, offline }) {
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

  if (account.status === 'disabled') return null;
  const ready = account.status === 'ready';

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
        className={`button button--ghost account__button ${ready ? 'account__button--on' : ''}`}
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        title={ready ? account.user?.email : 'Sign in'}
      >
        <Icon name="user" size={18} />
        <span className="button__label">{ready ? 'Account' : 'Sign in'}</span>
        {offline && <span className="account__offline" title="Offline: showing your last saved copy" />}
      </button>
      {open && (
        <div className="menu__popover account__popover" role="dialog" aria-label="Account">
          {account.status === 'loading' && <p className="account__text">Checking your session…</p>}
          {account.status === 'signedOut' && (
            <>
              <span className="account__title">Sign in</span>
              <SignInForm intro="Keep your sheets and notes in your account and open them on any device." onDone={onRefresh} />
            </>
          )}
          {account.status === 'needsInvite' && (
            <>
              <span className="account__title">Join the party</span>
              <InviteForm account={account} onJoined={onRefresh} />
            </>
          )}
          {ready && (
            <div className="auth-form">
              <span className="account__title">Your account</span>
              <p className="account__text">
                {account.user?.email}
                <br />
                Your sheets, portraits and notes are private and synced to this account.
                {offline && ' You are offline right now, so you are seeing your last saved copy.'}
              </p>
              {localCount > 0 && (
                <button className="button button--accent" disabled={busy} onClick={migrate}>
                  {busy ? 'Moving…' : `Move ${localCount} sheet${localCount === 1 ? '' : 's'} from this browser to my account`}
                </button>
              )}
              <button className="button button--ghost" onClick={() => signOut()}>
                Sign out
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

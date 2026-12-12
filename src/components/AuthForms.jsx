import { useState } from 'react';
import { sendMagicLink, verifyCode, redeemInvite, signOut } from '../lib/app/cloud.js';

function useBusy() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);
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
  return { busy, message, setMessage, run };
}

export function SignInForm({ intro }) {
  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState(null);
  const [code, setCode] = useState('');
  const { busy, message, run } = useBusy();

  if (sentTo) {
    return (
      <form
        className="auth-form"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => verifyCode(sentTo, code));
        }}
      >
        <p className="auth-form__sent">
          We emailed <strong>{sentTo}</strong>. Type the code from the email here, or tap the link in it on this device.
        </p>
        <label className="auth-form__field">
          <span>Code</span>
          <input
            className="auth-form__code"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/[^\d]/g, '').slice(0, 10))}
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder="123456"
            required
            autoFocus
          />
        </label>
        <button className="button button--accent" type="submit" disabled={busy || code.length < 6}>
          {busy ? 'Checking…' : 'Sign in'}
        </button>
        <p className="auth-form__hint">Can't find it? Check the spam folder, or try again in a minute.</p>
        <button type="button" className="link-button" onClick={() => setSentTo(null)}>
          Use a different email
        </button>
        {message && <p className={`auth-form__message auth-form__message--${message.kind}`}>{message.text}</p>}
      </form>
    );
  }

  return (
    <form
      className="auth-form"
      onSubmit={(e) => {
        e.preventDefault();
        const value = email.trim();
        run(async () => {
          await sendMagicLink(value);
          setSentTo(value);
        });
      }}
    >
      {intro && <p className="auth-form__hint">{intro}</p>}
      <label className="auth-form__field">
        <span>Email</span>
        <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" />
      </label>
      <button className="button button--accent" type="submit" disabled={busy || !email.trim()}>
        {busy ? 'Sending…' : 'Email me a sign-in link'}
      </button>
      {message && <p className={`auth-form__message auth-form__message--${message.kind}`}>{message.text}</p>}
    </form>
  );
}

export function InviteForm({ account, onJoined }) {
  const [code, setCode] = useState('');
  const { busy, message, run } = useBusy();
  return (
    <form
      className="auth-form"
      onSubmit={(e) => {
        e.preventDefault();
        run(async () => {
          const ok = await redeemInvite(code);
          if (!ok) throw new Error("That code doesn't look right. Ask your DM for the party code.");
          await onJoined();
        });
      }}
    >
      <p className="auth-form__hint">
        Signed in as <strong>{account.user?.email}</strong>. Enter the invite code your DM gave you.
      </p>
      <label className="auth-form__field">
        <span>Invite code</span>
        <input value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" required />
      </label>
      <button className="button button--accent" type="submit" disabled={busy || !code.trim()}>
        {busy ? 'Checking…' : 'Join the party'}
      </button>
      <button type="button" className="link-button" onClick={() => run(signOut)}>
        Use a different email
      </button>
      {message && <p className={`auth-form__message auth-form__message--${message.kind}`}>{message.text}</p>}
    </form>
  );
}

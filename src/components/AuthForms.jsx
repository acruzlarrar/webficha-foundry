import { useState } from 'react';
import { signIn, signUp, redeemInvite, signOut } from '../lib/app/cloud.js';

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
  return { busy, message, run };
}

/** Entrar o crear cuenta con email y contraseña. Al crearla se canjea a la vez el código de invitación. */
export function SignInForm({ intro, onDone }) {
  const [mode, setMode] = useState('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const { busy, message, run } = useBusy();
  const creating = mode === 'signup';

  const submit = (e) => {
    e.preventDefault();
    run(async () => {
      if (creating) {
        const joined = await signUp(email.trim(), password, code);
        await onDone?.();
        if (!joined) throw new Error("Account created, but that invite code doesn't look right. Try it again below.");
      } else {
        await signIn(email.trim(), password);
        await onDone?.();
      }
    });
  };

  return (
    <form className="auth-form" onSubmit={submit}>
      <div className="segmented auth-form__mode" role="tablist">
        <button type="button" role="tab" aria-selected={!creating} className={!creating ? 'is-active' : ''} onClick={() => setMode('signin')}>
          Sign in
        </button>
        <button type="button" role="tab" aria-selected={creating} className={creating ? 'is-active' : ''} onClick={() => setMode('signup')}>
          Create account
        </button>
      </div>
      {intro && <p className="auth-form__hint">{intro}</p>}
      <label className="auth-form__field">
        <span>Email</span>
        <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" />
      </label>
      <label className="auth-form__field">
        <span>Password</span>
        <input
          type="password"
          required
          minLength={creating ? 8 : undefined}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete={creating ? 'new-password' : 'current-password'}
          placeholder={creating ? 'At least 8 characters' : ''}
        />
      </label>
      {creating && (
        <label className="auth-form__field">
          <span>Invite code</span>
          <input value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" required placeholder="Ask your DM" />
        </label>
      )}
      <button className="button button--accent" type="submit" disabled={busy || !email.trim() || !password || (creating && !code.trim())}>
        {busy ? (creating ? 'Creating…' : 'Signing in…') : creating ? 'Create account & join' : 'Sign in'}
      </button>
      {!creating && <p className="auth-form__hint">Forgot your password? Ask your DM to reset it.</p>}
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
        Use a different account
      </button>
      {message && <p className={`auth-form__message auth-form__message--${message.kind}`}>{message.text}</p>}
    </form>
  );
}

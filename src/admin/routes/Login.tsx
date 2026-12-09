import { useEffect, useState, type FormEvent } from 'react';
import { Navigate } from 'react-router-dom';
import { getFirebase } from '../../firebase/app';
import { authErrorMessage, errorCode, signInWithEmail, signOutUser } from '../../firebase/auth';
import { Button, Logo, Panel } from '../../ui';
import { useAdminSession } from '../session';
import './Login.css';

export function Login() {
  const session = useAdminSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Signed in with an account that is not in admins/: say so and sign it out again.
  useEffect(() => {
    if (session.status !== 'not-admin') return;
    setError(authErrorMessage('not-admin'));
    setBusy(false);
    void signOutUser();
  }, [session.status]);

  if (session.status === 'admin') return <Navigate to="/stations" replace />;

  const off = session.status === 'off';
  const emulators = getFirebase()?.useEmulators ?? false;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy || off) return;
    setBusy(true);
    setError(null);
    try {
      await signInWithEmail(email, password);
      // The session provider checks admins/ next; busy clears when the page changes or not-admin shows.
    } catch (err) {
      setError(authErrorMessage(errorCode(err)));
      setBusy(false);
    }
  }

  return (
    <main className="login">
      <Panel className="login__card">
        <div className="login__brand">
          <Logo size={48} glow="soft" />
          <div className="login__wordmark">
            TYPE <span>X</span>
          </div>
        </div>
        <div className="admin-head__eyebrow">Admin</div>
        <h1 className="admin-head__title login__title">Sign in</h1>
        {off ? (
          <p className="login__note" role="note">
            Online modes not configured. Add the Firebase values to <code>.env.local</code>.
          </p>
        ) : (
          <form className="login__form" onSubmit={submit} noValidate>
            <label className="field">
              <span className="field__label">Email</span>
              <input
                type="email"
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoFocus
                required
              />
            </label>
            <label className="field">
              <span className="field__label">Password</span>
              <input
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </label>
            {error && (
              <p className="login__error" role="alert">
                {error}
              </p>
            )}
            <Button type="submit" size="md" block disabled={busy || session.status === 'loading'}>
              {busy ? 'Signing in…' : 'Sign in'}
            </Button>
            {emulators && (
              <p className="login__hint">
                Emulator: run <code>npm run seed</code>, then sign in with <code>admin@typex.test</code> /{' '}
                <code>typex-admin</code>.
              </p>
            )}
          </form>
        )}
      </Panel>
    </main>
  );
}

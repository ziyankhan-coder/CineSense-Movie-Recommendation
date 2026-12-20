import { useState } from 'react';
import { GoogleLogin } from '@react-oauth/google';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/contexts';
import { api } from '../lib/api';

export default function Login() {
  const [register, setRegister] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const { user, login, loading } = useAuth();
  const navigate = useNavigate();
  async function submit(event) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError('');
    setNotice('');
    try {
      if (register) {
        await api('/session/register/', { method: 'POST', body: values, useAccess: false });
        setRegister(false);
        setNotice('Account created. Sign in with your new credentials.');
      } else {
        await login('login', values);
        navigate('/library');
      }
    } catch (problem) { setError(problem.message); }
    finally { setBusy(false); }
  }

  async function google(credential) {
    setBusy(true);
    setError('');
    try {
      await login('google', { token: credential });
      navigate('/library');
    } catch (problem) { setError(problem.message); }
    finally { setBusy(false); }
  }

  return <div className="container page auth-page">
    <div className="page-heading"><p className="eyebrow violet">YOUR CINESENSE ACCOUNT</p>
      <h1>{register ? <>Create an <em>account.</em></> : <>Sign <em>in.</em></>}</h1>
      <p>Save your watchlist, reviews and Cinema DNA across devices.</p></div>
    {user ? <p>You’re signed in. <Link className="text-link" to="/library">Open My Library</Link></p> : <div className="auth-panel">
      {error && <p className="error" role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      <form onSubmit={submit}>
        <label>Username<input name="username" maxLength={register ? 150 : 254} autoComplete="username" required /></label>
        {register && <label>Email<input name="email" type="email" maxLength={254} autoComplete="email" required /></label>}
        <label>Password<input name="password" type="password" minLength={register ? 8 : 1} maxLength={128}
          autoComplete={register ? 'new-password' : 'current-password'} required /></label>
        <button className="btn primary" disabled={busy || loading} type="submit">{busy ? 'Working…' : register ? 'Create account' : 'Sign in'}</button>
      </form>
      {import.meta.env.VITE_GOOGLE_CLIENT_ID && <GoogleLogin theme="filled_black"
        onSuccess={value => google(value.credential)} onError={() => setError('Google sign-in was interrupted. Try again.')} />}
      <button className="text-link" type="button" onClick={() => { setRegister(value => !value); setError(''); setNotice(''); }}>
        {register ? 'Already registered? Sign in' : 'Create an account'}</button>
      <Link className="text-link" to="/discover">Continue as guest</Link>
    </div>}
  </div>;
}

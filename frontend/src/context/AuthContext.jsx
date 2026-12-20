import { useEffect, useState } from 'react';
import { api, refreshSession, setAccess, signIn, signOut } from '../lib/api';
import { readStorage, writeStorage } from '../lib/storage';
import { AuthContext } from './contexts';

const sessionKey = 'cinesense-v2-session';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(() => readStorage(sessionKey, false));
  useEffect(() => {
    let active = true;
    const clearSession = () => {
      setAccess('');
      setUser(null);
      writeStorage(sessionKey, false);
    };
    for (const key of ['access_token', 'refresh_token', 'username']) {
      try { localStorage.removeItem(key); } catch { /* Storage is optional. */ }
    }
    window.addEventListener('cinesense-session-ended', clearSession);
    if (readStorage(sessionKey, false)) {
      refreshSession().then(() => api('/users/me/')).then(data => {
        if (active) setUser(data);
      }).catch(error => {
        if (active && [401, 403].includes(error.status)) clearSession();
      }).finally(() => { if (active) setLoading(false); });
    }
    return () => {
      active = false;
      window.removeEventListener('cinesense-session-ended', clearSession);
    };
  }, []);

  async function login(kind, credentials) {
    const { access, ...account } = await signIn(kind, credentials);
    setAccess(access, account.id);
    writeStorage(sessionKey, true);
    setUser(account);
  }

  async function logout() {
    await signOut();
    setAccess('');
    writeStorage(sessionKey, false);
    setUser(null);
  }

  return <AuthContext.Provider value={{ user, loading, login, logout }}>{children}</AuthContext.Provider>;
}

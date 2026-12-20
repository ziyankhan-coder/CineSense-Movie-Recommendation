import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth, LibraryContext } from './contexts';
import { api } from '../lib/api';
import { guestKeys, readStorage, writeStorage } from '../lib/storage';

const empty = { watchlist: [], favorite: [], watched: [], disliked: [], recent: [], reviews: [], stats: {} };
const contains = (rows, id) => rows.some(row => Number(row.movie_id) === Number(id));
const toggle = (rows, movie, selected) => selected
  ? [movie, ...rows.filter(row => Number(row.movie_id) !== Number(movie.movie_id))]
  : rows.filter(row => Number(row.movie_id) !== Number(movie.movie_id));

function guestLibrary() {
  const watchlist = readStorage(guestKeys.watchlist, []);
  const favorite = readStorage(guestKeys.favorites, []);
  return { ...empty, watchlist: Array.isArray(watchlist) ? watchlist : [], favorite: Array.isArray(favorite) ? favorite : [] };
}

export function LibraryProvider({ children }) {
  const { user } = useAuth();
  const [guest, setGuest] = useState(guestLibrary);
  const [remote, setRemote] = useState({ owner: null, data: empty });
  const [message, setMessage] = useState('');
  const [problem, setProblem] = useState('');
  const [syncing, setSyncing] = useState(false);
  const operations = useRef(new Set());
  const version = useRef(0);
  const owner = user?.id;
  const library = owner ? (remote.owner === owner ? remote.data : empty) : guest;

  const refresh = useCallback(async (signal) => {
    if (!owner) return;
    const run = ++version.current;
    setSyncing(true);
    setProblem('');
    try {
      const data = await api('/library/', { signal });
      if (!signal?.aborted && run === version.current) setRemote({ owner, data });
    } catch (error) {
      if (!signal?.aborted && run === version.current) setProblem(error.message);
    } finally {
      if (!signal?.aborted && run === version.current) setSyncing(false);
    }
  }, [owner]);

  useEffect(() => {
    const controller = new AbortController();
    void refresh(controller.signal);
    return () => { controller.abort(); version.current += 1; };
  }, [refresh]);

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(''), 2400);
    return () => clearTimeout(timer);
  }, [message]);

  async function change(movie, kind) {
    const id = movie.movie_id;
    const selected = !contains(library[kind], id);
    if (!owner) {
      if (!['watchlist', 'favorite'].includes(kind)) {
        setMessage('Sign in to save viewing activity.');
        return;
      }
      const key = kind === 'watchlist' ? guestKeys.watchlist : guestKeys.favorites;
      const updated = toggle(guest[kind], movie, selected);
      writeStorage(key, updated);
      setGuest(previous => ({ ...previous, [kind]: updated }));
    } else {
      const operation = `${owner}:${id}`;
      if (operations.current.has(operation) || syncing) return;
      operations.current.add(operation);
      try {
        if (kind === 'watchlist') {
          await api(selected ? '/watchlist/' : `/watchlist/${id}/`,
            selected ? { method: 'POST', body: { movie_id: id } } : { method: 'DELETE' });
        } else {
          await api(`/library/activity/${id}/`, { method: 'PATCH', body: { [kind]: selected } });
        }
        await refresh();
      } catch (error) {
        setMessage(error.message);
        return;
      } finally { operations.current.delete(operation); }
    }
    const label = { watchlist: 'watchlist', favorite: 'favorites', watched: 'watched films', disliked: 'dislikes' }[kind];
    setMessage(selected ? `Added to ${label}.` : `Removed from ${label}.`);
  }

  return <LibraryContext.Provider value={{ library, change, refresh, syncing: Boolean(owner) && syncing, problem, message,
    saved: (kind, id) => contains(library[kind], id) }}>{children}</LibraryContext.Provider>;
}

import { ArrowRight, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { featured } from '../lib/spotlight';
import FilmPicker from '../components/FilmPicker';
import MovieCard from '../components/MovieCard';
import { Dialog, SectionHeading, State } from '../components/Shared';
import { useAuth, useLibrary } from '../context/contexts';
import { api } from '../lib/api';
import { useResource } from '../lib/useResource';

const sections = {
  watchlist: 'Watchlist', favorite: 'Favorites', watched: 'Watched', disliked: 'Dislikes',
  reviews: 'Ratings & reviews', recent: 'Recently explored', collections: 'My collections', recommendations: 'For you',
};

function EmptyShelf({ tab }) {
  const watchlist = tab === 'watchlist';
  return <section className="empty-shelf">
    <div>
      <h2>{watchlist ? 'Your watchlist is empty.' : 'No favorites yet.'}</h2>
      <p>{watchlist ? 'Bookmark a film to save it for later.' : 'Tap the heart on a film to keep it here.'}</p>
      <div className="actions">
        <Link className="btn primary" to="/discover">Browse films <ArrowRight size={16} /></Link>
        <FilmPicker />
      </div>
    </div>
    <div className="poster-fan" aria-hidden="true">
      {featured.slice(0, 3).map(film => <img key={film.movie_id} alt="" src={film.poster_local} width="120" height="180" />)}
    </div>
  </section>;
}

function CollectionManager() {
  const collections = useResource('/collections/');
  const [selected, setSelected] = useState(null);
  const detail = useResource(selected ? `/collections/${selected}/` : null);
  const [name, setName] = useState('');
  const [rename, setRename] = useState(null);
  const [confirmation, setConfirmation] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function mutate(path, method, body) {
    setBusy(true);
    setError('');
    try {
      await api(path, { method, body });
      collections.refresh();
      detail.refresh?.();
      return true;
    } catch (problem) {
      setError(problem.message);
      return false;
    } finally { setBusy(false); }
  }
  const active = detail.data;
  return <div className="collection-manager">
    {error && <p className="error" role="alert">{error}</p>}
    <form className="inline-form" onSubmit={async e => {
      e.preventDefault();
      if (await mutate('/collections/', 'POST', { name })) setName('');
    }}>
      <input aria-label="Collection name" value={name} maxLength={80} placeholder="Name a new collection" onChange={e => setName(e.target.value)} required />
      <button className="btn primary" disabled={busy} type="submit"><Plus size={17} /> Create</button>
    </form>
    <State {...collections} retry={collections.refresh} empty={collections.data?.results.length === 0 ? 'Create a collection, then add films from their detail pages.' : undefined}>
      <div className="chips">{collections.data?.results.map(item =>
        <button key={item.id} aria-pressed={selected === item.id} type="button" className={`chip ${selected === item.id ? 'selected' : ''}`}
          onClick={() => { setSelected(item.id); setRename(null); }}>{item.name} · {item.count}</button>)}</div>
    </State>
    {selected && <State {...detail} retry={detail.refresh}>{active && <>
      <SectionHeading title={active.name} />
      <div className="actions">
        <button className="btn outline" type="button" onClick={() => setRename(active.name)}>Rename</button>
        <button className="btn outline" type="button" onClick={() => setConfirmation(true)}><Trash2 size={16} /> Delete collection</button>
      </div>
      {rename != null && <form className="inline-form" onSubmit={async e => {
        e.preventDefault();
        if (await mutate(`/collections/${selected}/`, 'PATCH', { name: rename })) setRename(null);
      }}>
        <input aria-label="New collection name" value={rename} maxLength={80} onChange={e => setRename(e.target.value)} required />
        <button className="btn primary" type="submit" disabled={busy}>Save name</button>
        <button className="btn outline" type="button" onClick={() => setRename(null)}>Cancel</button>
      </form>}
      {active.results.length ? <div className="movie-grid">{active.results.map(movie => <div key={movie.movie_id}>
        <MovieCard movie={movie} />
        <button className="text-link" type="button" disabled={busy}
          onClick={() => mutate(`/collections/${selected}/movies/${movie.movie_id}/`, 'DELETE')}>Remove from collection</button>
      </div>)}</div> : <State empty="Add films from their detail pages." />}
      {confirmation && <Dialog title="Delete this collection?" onClose={() => setConfirmation(false)}>
        <p>“{active.name}” and its list of films will be removed from your collections.</p>
        <div className="actions"><button className="btn outline" onClick={() => setConfirmation(false)}>Cancel</button>
          <button className="btn primary" disabled={busy} onClick={async () => {
            if (await mutate(`/collections/${selected}/`, 'DELETE')) { setConfirmation(false); setSelected(null); }
          }}>Delete collection</button></div>
      </Dialog>}
    </>}</State>}
  </div>;
}

export default function Library() {
  const { user, loading, logout } = useAuth();
  const { library, syncing, problem, refresh, change } = useLibrary();
  const [params, setParams] = useSearchParams();
  const available = user ? Object.keys(sections) : ['watchlist', 'favorite'];
  const tab = available.includes(params.get('tab')) ? params.get('tab') : 'watchlist';
  const recommendation = useResource(tab === 'recommendations' ? '/recommendations/personalized/' : null);
  const [sort, setSort] = useState('latest');
  const [query, setQuery] = useState('');
  const [message, setMessage] = useState('');
  const [confirmHistory, setConfirmHistory] = useState(false);
  const [clearing, setClearing] = useState(false);
  const list = tab === 'recommendations' ? recommendation.data?.results || [] : library[tab] || [];
  const items = list.filter(row => (row.movie || row).title.toLowerCase().includes(query.toLowerCase()));
  if (sort === 'title') items.sort((a, b) => (a.movie || a).title.localeCompare((b.movie || b).title));
  if (sort === 'rating') items.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));

  async function exit() {
    setMessage('');
    try {
      await logout();
      setParams({});
    } catch (error) { setMessage(error.message); }
  }
  async function clearHistory() {
    setClearing(true);
    setMessage('');
    try {
      await api('/library/history/', { method: 'DELETE' });
      await refresh();
      setConfirmHistory(false);
    } catch (error) { setMessage(error.message); }
    finally { setClearing(false); }
  }

  return <div className="container page">
    <div className="page-heading">
      <p className="eyebrow violet">{user ? user.display_name : 'GUEST LIBRARY'}</p>
      <h1>My <em>library.</em></h1>
      <p>{user ? 'Manage your films, collections and activity.' : 'Your guest watchlist and favorites stay in this browser.'}</p>
      <div className="actions"><Link className="btn primary" to="/cinema-dna">Cinema DNA <ArrowRight size={16} /></Link>
        {user ? <button className="btn outline" type="button" onClick={exit}>Sign out</button>
          : <Link className="btn outline" to="/login">Sign in to sync</Link>}</div>
    </div>
    {message && <p className="error" role="alert">{message}</p>}
    {problem && <State error={new Error(problem)} retry={refresh} />}
    <nav className="chips library-nav" aria-label="Library views">{available.map(key => <button key={key} type="button"
      aria-current={tab === key ? 'page' : undefined} className={`chip ${tab === key ? 'selected' : ''}`} onClick={() => {
        setParams(key === 'watchlist' ? {} : { tab: key });
        setQuery('');
      }}>{sections[key]}{Array.isArray(library[key]) &&
        <span aria-hidden="true">{library.stats[key] ?? library[key].length}</span>}</button>)}</nav>
    {tab === 'collections' ? <CollectionManager /> : <>
      {list.length > 0 && <div className="library-toolbar">
        <label>Filter films<input value={query} onChange={e => setQuery(e.target.value)} placeholder="Film title" /></label>
        <label>Sort<select value={sort} onChange={e => setSort(e.target.value)}>
          <option value="latest">Default</option><option value="title">Title</option><option value="rating">Rating</option>
        </select></label>
        {tab === 'watchlist' && library.watchlist.some(movie => !movie.unavailable) && <FilmPicker fromLibrary />}
        {tab === 'recent' && <button className="btn outline" type="button" disabled={clearing || !items.length}
          onClick={() => setConfirmHistory(true)}>Clear history</button>}
      </div>}
      <State pending={loading || syncing || recommendation.pending} error={recommendation.error} retry={recommendation.refresh}
        empty={list.length && !items.length ? 'No films match this filter.' : undefined}>
        {!list.length && !problem && (['watchlist', 'favorite'].includes(tab)
          ? <EmptyShelf tab={tab} /> : <State empty="There are no films in this view yet." />)}
        <div className="movie-grid">{items.map(row => {
          const movie = row.movie || row;
          return <div key={movie.movie_id}>
            <MovieCard movie={movie} showReasons={tab === 'recommendations'} />
            {tab === 'reviews' && <p className="reason">Your rating · {row.rating} / 5</p>}
            {(tab === 'watchlist' || tab === 'favorite' || tab === 'watched' || tab === 'disliked') &&
              <button type="button" className="text-link" onClick={() => change(movie, tab)}>Remove</button>}
          </div>;
        })}</div>
      </State>
    </>}
    {confirmHistory && <Dialog title="Clear browsing history?" onClose={() => setConfirmHistory(false)}>
      <p>This removes recently explored films from your library.</p>
      <div className="actions"><button className="btn outline" onClick={() => setConfirmHistory(false)}>Cancel</button>
        <button className="btn primary" onClick={clearHistory} disabled={clearing}>Clear history</button></div>
    </Dialog>}
  </div>;
}

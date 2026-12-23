import { ArrowUpRight, Search } from 'lucide-react';
import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { localMatches } from '../lib/spotlight';
import { useDebounced, useResource } from '../lib/useResource';
import { Artwork } from './Shared';

export default function FilmSearch({ onClose }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const input = useRef(null);
  const term = query.trim();
  const settled = useDebounced(term, 260);
  const suggest = open && term.length >= 2;
  const search = useResource(suggest && term === settled
    ? `/movies/search/?${new URLSearchParams({ q: term, page_size: 4 })}` : null);
  const matches = suggest ? (search.data?.results ?? localMatches(term)).slice(0, 4) : [];
  function submit(event) {
    event.preventDefault();
    if (!term) return;
    navigate(`/discover?${new URLSearchParams({ q: term })}`);
    onClose?.();
  }
  function keyboard(event) {
    if (event.key === 'Escape' && matches.length) {
      event.preventDefault();
      input.current.focus();
      setOpen(false);
    }
    if (!matches.length || !['ArrowDown', 'ArrowUp'].includes(event.key)) return;
    event.preventDefault();
    const items = [input.current, ...event.currentTarget.querySelectorAll('a')];
    const step = event.key === 'ArrowDown' ? 1 : -1;
    items[(items.indexOf(event.target) + step + items.length) % items.length].focus();
  }
  return <form className={onClose ? 'dialog-search' : 'hero-search'} role="search" aria-label="Find a film"
    onSubmit={submit} onKeyDown={keyboard}
    onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
    <div className="cinema-search">
      <Search size={20} aria-hidden="true" />
      <input ref={input} aria-label={onClose ? 'Movie title' : 'Search for a movie'} type={onClose ? 'text' : 'search'}
        placeholder="Search for a movie…" autoComplete="off" data-initial-focus={onClose ? true : undefined} value={query} maxLength={120}
        onFocus={() => setOpen(true)} onChange={event => { setQuery(event.target.value); setOpen(true); }} />
      <button className="btn primary" type="submit" disabled={!term}>Search</button>
    </div>
    {matches.length > 0 && <div className="instant-results" role="group" aria-label="Suggested films">
      {matches.map(movie => <Link key={movie.movie_id} to={`/movie/${movie.movie_id}`} onClick={onClose}>
        <div className="mini-poster" aria-hidden="true"><Artwork movie={movie} /></div>
        <span>{movie.title}<small>{[movie.year, movie.genres?.[0]].filter(Boolean).join(' · ')}</small></span>
        <ArrowUpRight size={17} />
      </Link>)}
    </div>}
  </form>;
}

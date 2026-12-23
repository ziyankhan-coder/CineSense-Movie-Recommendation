import { ArrowLeft, ArrowRight, Search, SlidersHorizontal, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { localMatches } from '../lib/spotlight';
import MovieCard from '../components/MovieCard';
import { Dialog, State } from '../components/Shared';
import { api } from '../lib/api';
import { languageName, moods } from '../lib/content';
import { useDebounced, useResource } from '../lib/useResource';

const fields = [
  ['year_min', 'Earliest year', 1870, 2100], ['year_max', 'Latest year', 1870, 2100],
  ['runtime_min', 'Minimum minutes', 1, 1000], ['runtime_max', 'Maximum minutes', 1, 1000],
  ['min_rating', 'Minimum TMDB rating', 0, 10],
];
const sortOptions = [['relevance', 'Relevance'], ['popularity', 'Popularity'], ['rating', 'Rating'], ['release', 'Release date']];

function MovieFilters({ options, params, update, clear, showSort = true }) {
  return <form className="filters" onSubmit={e => e.preventDefault()}>
    <label>Genre<select value={params.get('genre') || ''} onChange={e => update('genre', e.target.value)}>
      <option value="">Any genre</option>{options.genres?.map(name => <option key={name}>{name}</option>)}</select></label>
    <label>Language<select value={params.get('language') || ''} onChange={e => update('language', e.target.value)}>
      <option value="">Any language</option>{options.languages?.map(code => <option value={code} key={code}>{languageName(code)}</option>)}</select></label>
    {['director', 'actor'].map(key => <label key={key}>{key === 'director' ? 'Director' : 'Actor'}
      <input maxLength={90} placeholder="Any name" value={params.get(key) || ''}
        onChange={event => update(key, event.target.value, true)} /></label>)}
    {fields.map(([key, label, min, max]) => <label key={key}>{label}<input type="number" min={min} max={max} step={key === 'min_rating' ? '.5' : '1'}
      value={params.get(key) || ''} onChange={e => update(key, e.target.value)} placeholder={key === 'min_rating' ? 'Any rating' : 'Any'} /></label>)}
    {showSort && <label>Sort by<select value={params.get('sort') || 'relevance'} onChange={e => update('sort', e.target.value)}>
      {sortOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>}
    <button className="btn outline" type="button" onClick={clear}>Reset filters</button>
  </form>;
}

function MoodResults({ mood, titleQuery }) {
  const [state, setState] = useState({ pending: true });
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const control = new AbortController();
    setState({ pending: true });
    api('/recommendations/mood/', { method: 'POST', body: { mood, ...(titleQuery ? { q: titleQuery } : {}) }, signal: control.signal })
      .then(data => { if (!control.signal.aborted) setState({ data }); })
      .catch(error => { if (!control.signal.aborted) setState({ error }); });
    return () => control.abort();
  }, [mood, titleQuery, revision]);
  return <State {...state} retry={() => setRevision(value => value + 1)}
    empty={state.data?.results.length === 0 ? 'No films match this mood and search.' : undefined}>
    <div className="movie-grid">{state.data?.results.map(movie => <MovieCard key={movie.movie_id} movie={movie} showReasons />)}</div>
  </State>;
}

export default function Discover() {
  const [params, setParams] = useSearchParams();
  const query = params.get('q') || '';
  const settled = useDebounced(params.toString());
  const filterOptions = useResource('/movies/options/');
  const mood = params.get('mood');
  const [filters, setFilters] = useState(false);
  const [focused, setFocused] = useState(false);
  const results = useResource(mood ? null : `/movies/search/?${settled}`);
  const matches = results.data?.results?.slice(0, 5) || [];
  const titleMatches = query.trim().length >= 2 && matches.length > 0 && settled === params.toString();
  const update = (key, value, replace = false) => {
    // BrowserRouter updates the URL before React commits the new route. A second
    // quick edit must preserve any filters from that pending render.
    const next = new URLSearchParams(window.location.search);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== 'page') next.delete('page');
    else document.querySelector('.discover-toolbar')?.scrollIntoView();
    setParams(next, { replace });
  };
  const clear = () => setParams(query ? { q: query } : {});
  const active = [...params.entries()].filter(([key]) => !['q', 'page', 'sort', 'mood'].includes(key));
  const preview = !mood && !active.length && !params.has('page') && !params.has('sort') && !results.data
    && query.trim().length >= 2 ? localMatches(query).slice(0, 5) : [];
  const filterComponent = <MovieFilters options={filterOptions.data || {}} params={params} update={update} clear={clear} />;
  return <div className="container page">
    <div className="page-heading">
      <p className="eyebrow violet">Movie catalog</p>
      <h1>Discover <em>films.</em></h1>
      <p>Search by title or filter by genre, language, cast and runtime.</p>
    </div>
    <div className="discover-toolbar">
      <form className="cinema-search" role="search" onBlur={e => {
        if (!e.currentTarget.contains(e.relatedTarget)) setFocused(false);
      }} onSubmit={e => { e.preventDefault(); setFocused(false); }}>
        <Search size={20} /><input aria-label="Search movie titles" value={query} maxLength={120}
          onFocus={() => setFocused(true)} onChange={e => update('q', e.target.value, true)}
          onKeyDown={e => { if (e.key === 'Escape') setFocused(false); }} placeholder="Search movie titles…" />
        {query && <button className="icon-btn" aria-label="Clear search" type="button" onClick={() => update('q', '')}><X size={17} /></button>}
        {focused && titleMatches && !mood && <div className="suggestions">
          <button type="button" onClick={() => setFocused(false)} aria-label="Close suggestions"><X size={16} /></button>
          {matches.map(item => <Link key={item.movie_id} to={`/movie/${item.movie_id}`}>{item.title} {item.year && <small>{item.year}</small>}</Link>)}
        </div>}
      </form>
      {!mood && <button className="btn outline mobile-filters" type="button" onClick={() => setFilters(true)}><SlidersHorizontal size={16} /> Filters</button>}
    </div>
    {mood && <div className="chips">
      {moods.map(([id, label]) => <button type="button" aria-pressed={id === mood} className={`chip ${id === mood ? 'selected' : ''}`} key={id} onClick={() => update('mood', id)}>{label}</button>)}
      <button type="button" className="chip" onClick={() => update('mood', '')}>All films <X size={13} /></button>
    </div>}
    {mood ? <MoodResults mood={mood} titleQuery={new URLSearchParams(settled).get('q')} /> : <div className="discovery-layout">
      <aside className="desktop-filters" aria-label="Movie filters"><h2>Filters</h2>{filterComponent}
        {filterOptions.error && <State error={filterOptions.error} retry={filterOptions.refresh} />}</aside>
      <section aria-label="Search results">
        {active.length > 0 && <div className="chips active-filters">{active.map(([key, value]) =>
          <button key={key} type="button" className="chip selected" onClick={() => update(key, '')}>
            {key === 'language' ? languageName(value) : key === 'genre' ? value : `${fields.find(f => f[0] === key)?.[1] || key}: ${value}`}
            <X size={13} />
          </button>)}</div>}
        {preview.length > 0 && <>
          <p className="result-count">From the spotlight selection</p>
          <div className="movie-grid">{preview.map(movie => <MovieCard key={movie.movie_id} movie={movie} />)}</div>
        </>}
        <State pending={results.pending} error={results.error} retry={results.refresh}
          empty={results.data?.count === 0 ? 'No films match. Try a different title or reset a filter.' : undefined}>
          {results.data && <>
            <p className="result-count" role="status">{results.data.count.toLocaleString()} {results.data.count === 1 ? 'film' : 'films'}</p>
            <div className="movie-grid">{results.data.results.map(movie => <MovieCard key={movie.movie_id} movie={movie} />)}</div>
            {results.data.pages > 1 && <nav className="pagination" aria-label="Film pages">
              <button className="btn outline" disabled={results.data.page <= 1} onClick={() => update('page', String(results.data.page - 1))}><ArrowLeft size={16} /> Previous</button>
              <span>{results.data.page} / {results.data.pages}</span>
              <button className="btn outline" disabled={results.data.page >= results.data.pages} onClick={() => update('page', String(results.data.page + 1))}>Next <ArrowRight size={16} /></button>
            </nav>}
          </>}
        </State>
      </section>
    </div>}
    {filters && <Dialog title="Film filters" onClose={() => setFilters(false)}>{filterComponent}
      <button className="btn primary" onClick={() => setFilters(false)}>View results</button></Dialog>}
  </div>;
}

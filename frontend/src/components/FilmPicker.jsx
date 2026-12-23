import { ArrowUpRight, Bookmark, Check, Dices, Shuffle, Star } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useLibrary } from '../context/contexts';
import { duration, spotlight } from '../lib/spotlight';
import { Artwork, Dialog } from './Shared';

function Picker({ fromLibrary, close }) {
  const { library, saved, change, syncing, message } = useLibrary();
  const [source, setSource] = useState(fromLibrary ? 'watchlist' : 'spotlight');
  const [limit, setLimit] = useState(0);
  const [genre, setGenre] = useState('');
  const [draws, setDraws] = useState([]);
  const watchlist = library.watchlist.filter(movie => !movie.unavailable);
  const films = source === 'watchlist' ? watchlist : spotlight;
  const genres = [...new Set(films.flatMap(movie => movie.genres || []))].sort();
  const pool = films.filter(movie => (!limit || (movie.runtime > 0 && movie.runtime <= limit))
    && (!genre || movie.genres?.includes(genre)));
  const pick = pool.find(movie => movie.movie_id === draws.at(-1));
  const inList = pick && saved('watchlist', pick.movie_id);

  function draw() {
    const unseen = pool.filter(movie => !draws.includes(movie.movie_id));
    const options = unseen.length ? unseen : pool.filter(movie => movie !== pick);
    if (!options.length) return;
    const next = options[Math.floor(Math.random() * options.length)];
    setDraws([...(unseen.length ? draws : []), next.movie_id]);
  }

  return <Dialog title="Pick for me" className="picker" onClose={close}>
    <div className="picker-filters">
      <label>Choose from<select value={source} onChange={event => {
        setSource(event.target.value); setDraws([]); setGenre('');
      }}>
        <option value="spotlight">Spotlight films</option>
        <option value="watchlist" disabled={!watchlist.length}>My watchlist ({watchlist.length})</option>
      </select></label>
      <label>Genre<select value={genre} onChange={event => { setGenre(event.target.value); setDraws([]); }}>
        <option value="">Any genre</option>
        {genres.map(name => <option key={name}>{name}</option>)}
      </select></label>
    </div>
    <div className="chips" role="group" aria-label="Maximum runtime">
      {[0, 105, 120, 150].map(mins => <button key={mins} type="button" aria-pressed={limit === mins}
        className={`chip ${limit === mins ? 'selected' : ''}`} onClick={() => { setLimit(mins); setDraws([]); }}>
        {mins ? `≤ ${duration(mins)}` : 'Any length'}</button>)}
    </div>
    <div aria-live="polite">
      {pick ? <div className="pick-ticket" key={pick.movie_id}>
        <div className="ticket-art"><Artwork movie={pick} eager /></div>
        <div>
          <p className="eyebrow violet">Tonight’s pick</p>
          <h3>{pick.title}</h3>
          <p>{[pick.year, duration(pick.runtime)].filter(Boolean).join(' · ')}
            {pick.rating != null && <span className="pick-score"><Star size={12} fill="currentColor" />{pick.rating.toFixed(1)}</span>}</p>
          <p>{pick.genres?.slice(0, 2).join(' · ')}</p>
          <Link className="text-link" to={`/movie/${pick.movie_id}`} onClick={close}>View film <ArrowUpRight size={16} /></Link>
        </div>
      </div> : <p className="pick-status">{pool.length
        ? `${pool.length} ${pool.length === 1 ? 'film fits' : 'films fit'} your choices.`
        : 'No films fit. Try another genre or a longer runtime.'}</p>}
    </div>
    <div className="actions">
      <button className="btn primary" disabled={!pool.length || (pick && pool.length === 1)} onClick={draw}>
        <Shuffle size={17} />{pick ? 'Pick again' : 'Choose a film'}</button>
      {pick && source !== 'watchlist' && <button className="btn outline" aria-pressed={inList} disabled={syncing}
        onClick={() => change(pick, 'watchlist')}>{inList ? <Check size={16} /> : <Bookmark size={16} />}
        {inList ? 'Saved' : 'Watchlist'}</button>}
    </div>
    {message && <p role="status" className="fine-print">{message}</p>}
  </Dialog>;
}

export default function FilmPicker({ fromLibrary = false }) {
  const [open, setOpen] = useState(false);
  return <>
    <button className="btn outline pick-button" onClick={() => setOpen(true)}>
      <Dices size={18} />{fromLibrary ? 'Shuffle watchlist' : 'Pick for me'}
    </button>
    {open && <Picker fromLibrary={fromLibrary} close={() => setOpen(false)} />}
  </>;
}

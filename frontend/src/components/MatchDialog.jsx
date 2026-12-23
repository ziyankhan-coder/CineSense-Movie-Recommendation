import { ArrowUpRight, Bookmark, Check, Clock3, Star } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLibrary } from '../context/contexts';
import { duration } from '../lib/spotlight';
import { Artwork, Dialog } from './Shared';

function CompareFilm({ film, label }) {
  return <div className="compare-film">
    <div className="compare-art"><Artwork movie={film} eager /></div>
    <p className="eyebrow violet">{label}</p>
    <h3>{film.title}</h3>
    <p>{[film.year, duration(film.runtime)].filter(Boolean).join(' · ')}
      {film.rating != null && <span className="pick-score"><Star size={12} fill="currentColor" />{film.rating.toFixed(1)}</span>}
    </p>
  </div>;
}

export default function MatchDialog({ movie, match, close }) {
  const { saved, change, syncing, message } = useLibrary();
  const inList = saved('watchlist', match.movie_id);
  return <Dialog title="Why this match?" className="match-dialog" onClose={close}>
    <div className="compare-pair">
      <CompareFilm film={movie} label="Your film" />
      <CompareFilm film={match} label="Similar film" />
    </div>
    <ul className="match-reasons">{match.reasons.map(reason => <li key={reason}>{reason}</li>)}</ul>
    {movie.runtime > 0 && match.runtime > 0 &&
      <p className="double-bill"><Clock3 size={16} /> Both films together take {duration(movie.runtime + match.runtime)}.</p>}
    <div className="actions">
      <Link className="btn primary" to={`/movie/${match.movie_id}`} onClick={close}>View film <ArrowUpRight size={16} /></Link>
      <button className="btn outline" type="button" aria-pressed={inList} disabled={syncing}
        onClick={() => change(match, 'watchlist')}>{inList ? <Check size={16} /> : <Bookmark size={16} />}
        {inList ? 'Saved' : 'Watchlist'}</button>
    </div>
    {message && <p role="status" className="fine-print">{message}</p>}
  </Dialog>;
}

import { Bookmark, Heart, Star, Layers2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLibrary } from '../context/contexts';
import { duration } from '../lib/spotlight';
import { Artwork } from './Shared';

export default function MovieCard({ movie, showReasons = false, onCompare }) {
  const { saved, change, syncing } = useLibrary();
  const id = movie.movie_id;
  return <article className="movie-card">
    <div className="poster">
      {movie.unavailable ? <Artwork movie={movie} /> : <Link className="poster-link" to={`/movie/${id}`} aria-label={`Explore ${movie.title}`}>
        <Artwork movie={movie} />
      </Link>}
      {movie.rating != null && <span className="rating" title="TMDB user rating"><Star size={12} fill="currentColor" /> {movie.rating.toFixed(1)}</span>}
      {!movie.unavailable && <div className="card-actions">
        <button className="poster-action" aria-pressed={saved('watchlist', id)} disabled={syncing}
          aria-label={`Watchlist for ${movie.title}`} onClick={() => change(movie, 'watchlist')}><Bookmark size={17} /></button>
        <button className="poster-action" aria-pressed={saved('favorite', id)} disabled={syncing}
          aria-label={`Favorite ${movie.title}`} onClick={() => change(movie, 'favorite')}><Heart size={16} /></button>
      </div>}
    </div>
    <h3>{movie.unavailable ? movie.title : <Link to={`/movie/${id}`}>{movie.title}</Link>}</h3>
    <p className="movie-meta">{[movie.year, movie.genres?.[0], duration(movie.runtime)].filter(Boolean).join(' · ') || (movie.unavailable ? 'Unavailable in current catalog' : 'Film')}</p>
    {showReasons && movie.reasons?.length > 0 && <p className="reason">{movie.reasons[0]}</p>}
    {onCompare && !!movie.reasons?.length && <button className="text-link why-match" type="button"
      aria-label={`Why this match? ${movie.title}`} onClick={() => onCompare(movie)}>
      <Layers2 size={14} /> Why this match?
    </button>}
  </article>;
}

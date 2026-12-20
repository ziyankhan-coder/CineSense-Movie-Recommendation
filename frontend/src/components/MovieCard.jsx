import { Bookmark, Heart, Star, ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLibrary } from '../context/contexts';
import { Artwork } from './Shared';

export default function MovieCard({ movie, showReasons = false }) {
  const { saved, change, syncing } = useLibrary();
  const id = movie.movie_id;
  return <article className="movie-card">
    <div className="poster">
      {movie.unavailable ? <Artwork movie={movie} /> : <Link className="poster-link" to={`/movie/${id}`} aria-label={`Explore ${movie.title}`}>
        <Artwork movie={movie} />
        <span className="quick-detail"><ArrowUpRight size={17} /></span>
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
    <p className="movie-meta">{[movie.year, movie.genres?.[0]].filter(Boolean).join(' · ') || (movie.unavailable ? 'Unavailable in current catalog' : 'Film')}</p>
    {showReasons && movie.reasons?.length > 0 && <p className="reason">{movie.reasons[0]}</p>}
  </article>;
}

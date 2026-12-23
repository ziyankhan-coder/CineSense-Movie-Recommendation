import { Bookmark, Check, Heart, Play, Star, ThumbsDown } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { featured } from '../lib/spotlight';
import related from '../lib/related.json';
import MatchDialog from '../components/MatchDialog';
import MovieCard from '../components/MovieCard';
import { Artwork, Carousel, Dialog, SectionHeading, State } from '../components/Shared';
import { useAuth, useLibrary } from '../context/contexts';
import { api } from '../lib/api';
import { languageName } from '../lib/content';
import { useResource } from '../lib/useResource';

function Trailer({ movie, close }) {
  return <Dialog title={`${movie.title} trailer`} onClose={close} className="trailer-dialog">
    <iframe title={`${movie.title} official trailer`} src={`https://www.youtube-nocookie.com/embed/${movie.trailer}?autoplay=1`}
      allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
    <a className="text-link" href={`https://www.youtube.com/watch?v=${movie.trailer}`} target="_blank" rel="noreferrer">Open on YouTube</a>
  </Dialog>;
}

function AddToCollection({ movieId }) {
  const collections = useResource('/collections/');
  const [selected, setSelected] = useState('');
  const [feedback, setFeedback] = useState('');
  const [busy, setBusy] = useState(false);
  async function add(event) {
    event.preventDefault();
    setBusy(true);
    try {
      await api(`/collections/${selected}/movies/${movieId}/`, { method: 'PUT' });
      setFeedback('Added to collection.');
    } catch (error) { setFeedback(error.message); }
    finally { setBusy(false); }
  }
  if (collections.pending || collections.error) return <State {...collections} retry={collections.refresh} />;
  if (!collections.data?.results.length) return <Link className="text-link" to="/library?tab=collections">Create a collection to save this film</Link>;
  return <form className="inline-form collection-select" onSubmit={add}>
    <select aria-label="Choose a collection" value={selected} onChange={event => { setSelected(event.target.value); setFeedback(''); }}>
      <option value="">Choose a collection</option>
      {collections.data.results.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}
    </select>
    <button className="btn outline" type="submit" disabled={!selected || busy}>Add to collection</button>
    {feedback && <span role="status">{feedback}</span>}
  </form>;
}

function Reviews({ id }) {
  const response = useResource(`/movies/${id}/reviews/`);
  const { user } = useAuth();
  const { refresh } = useLibrary();
  const own = response.data?.reviews.find(review => review.mine);
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const review = draft || { rating: own?.rating || 5, comment: own?.comment || '', spoiler: own?.spoiler || false };
  const update = (key, value) => setDraft({ ...review, [key]: value });
  async function save(event, method = 'POST') {
    event.preventDefault();
    setBusy(true);
    setNotice('');
    try {
      await api(`/movies/${id}/reviews/`, { method, ...(method === 'POST' ? { body: review } : {}) });
      setDraft(null);
      response.refresh();
      await refresh();
      setNotice(method === 'POST' ? 'Your review was saved.' : 'Your review was removed.');
    } catch (error) { setNotice(error.message); }
    finally { setBusy(false); }
  }
  return <section className="container content-section reviews">
    <SectionHeading title="Ratings & reviews" />
    {user ? <form className="review-form" onSubmit={save}>
      <div className="inline-form"><label>Your rating
        <select value={review.rating} onChange={e => update('rating', Number(e.target.value))}>
          {[5, 4, 3, 2, 1].map(rating => <option key={rating} value={rating}>{rating} / 5</option>)}
        </select></label>
        <label className="checkbox"><input type="checkbox" checked={review.spoiler} onChange={e => update('spoiler', e.target.checked)} /> Contains spoilers</label>
      </div>
      <label>Your review<textarea maxLength={2000} value={review.comment} onChange={e => update('comment', e.target.value)} /></label>
      <div className="actions"><button className="btn primary" type="submit" disabled={busy}>Save review</button>
        {own && <button className="btn outline" onClick={e => save(e, 'DELETE')} disabled={busy} type="button">Remove my review</button>}</div>
      {notice && <p role="status">{notice}</p>}
    </form> : <p><Link className="text-link" to="/login">Sign in</Link> to rate or review this film.</p>}
    <State pending={response.pending} error={response.error} retry={response.refresh}
      empty={response.data?.total_reviews === 0 ? 'There are no reviews for this film yet.' : undefined}>
      {response.data?.average_rating != null && <p className="review-average"><Star size={15} fill="currentColor" /> {response.data.average_rating} / 5 · {response.data.total_reviews} community reviews</p>}
      {response.data?.reviews.map(item => <article className="review" key={item.id}>
        <div><strong>{item.username}</strong><span>{item.rating} / 5</span>
          <time dateTime={item.created_on}>{new Date(item.created_on).toLocaleDateString()}</time></div>
        {item.spoiler && item.comment ? <details><summary>Show spoiler</summary><p>{item.comment}</p></details> : <p>{item.comment}</p>}
      </article>)}
    </State>
  </section>;
}

export default function Movie() {
  const { id } = useParams();
  const details = useResource(`/movies/${encodeURIComponent(id)}/`);
  const preview = featured.find(item => String(item.movie_id) === id);
  const movie = details.data || preview;
  const similar = useResource(movie ? `/movies/${movie.movie_id}/similar/` : null);
  const fallback = preview && related[preview.movie_id];
  const matches = similar.data?.results ?? fallback;
  const { user } = useAuth();
  const { saved, change, syncing, refresh } = useLibrary();
  const [trailerId, setTrailerId] = useState(null);
  const [comparison, setComparison] = useState(null);
  const movieId = movie?.movie_id;
  const userId = user?.id;
  useEffect(() => {
    if (!movieId || !userId) return;
    const controller = new AbortController();
    api(`/library/activity/${movieId}/`, { method: 'PATCH', body: { explored: true }, signal: controller.signal })
      .then(() => { if (!controller.signal.aborted) void refresh(controller.signal); })
      .catch(() => {});
    return () => controller.abort();
  }, [movieId, userId, refresh]);
  if (!movie) return <div className="container page"><State {...details} retry={details.refresh} />
    <Link className="text-link" to="/discover">Back to Discover</Link></div>;
  return <>
    <header className="movie-hero">
      {(movie.backdrop_local || movie.backdrop) && <img className="movie-backdrop" src={movie.backdrop_local || movie.backdrop} alt="" width="1280" height="720" />}
      <div className="container movie-hero-content">
        <div className="detail-poster"><Artwork movie={movie} eager /></div>
        <div className="movie-copy">
          <p className="eyebrow gold">{movie.genres?.join(' · ')}</p>
          <h1>{movie.title}</h1>
          {movie.tagline && <p className="tagline">{movie.tagline}</p>}
          <p className="detail-meta">{[movie.release_date, movie.runtime && `${movie.runtime} min`, languageName(movie.language)].filter(Boolean).join(' · ')}</p>
          {movie.rating != null && <p className="review-average"><Star size={17} fill="currentColor" /> {movie.rating.toFixed(1)} / 10 TMDB
            <small>· {movie.vote_count?.toLocaleString()} votes · {movie.source === 'tmdb_live' ? 'Live' : 'Catalog snapshot'}</small></p>}
          <div className="actions">
            {movie.trailer && <button className="btn primary" type="button" onClick={() => setTrailerId(movieId)}><Play size={17} aria-hidden="true" /> Play trailer</button>}
            {[['watchlist', 'Watchlist', Bookmark], ['favorite', 'Favorite', Heart],
              ...(user ? [['watched', 'Watched', Check], ['disliked', 'Dislike', ThumbsDown]] : [])].map(([kind, label, Icon]) =>
              <button className="btn outline" type="button" key={kind} aria-pressed={saved(kind, movieId)} disabled={syncing}
                onClick={() => change(movie, kind)}><Icon size={16} /> {label}</button>)}
          </div>
          <a className="text-link" href="#similar">See similar films ↓</a>
          {!movie.trailer && !details.pending && <p className="fine-print">A verified official trailer is unavailable.</p>}
        </div>
      </div>
    </header>
    {details.error && <div className="container shelf-error">Showing catalog details.
      <button className="text-link" onClick={details.refresh}>Refresh film</button></div>}
    <section className="container content-section detail-body">
      <div><SectionHeading title="Synopsis" /><p>{movie.overview || 'A synopsis is unavailable.'}</p></div>
      <dl className="credits"><div><dt>Director</dt><dd>{movie.directors?.length ? movie.directors.map(name =>
        <Link key={name} to={`/discover?${new URLSearchParams({ director: name })}`}>{name}</Link>) : 'Unavailable'}</dd></div>
        <div><dt>Cast</dt><dd>{movie.cast?.length ? movie.cast.map(name =>
          <Link key={name} to={`/discover?${new URLSearchParams({ actor: name })}`}>{name}</Link>) : 'Unavailable'}</dd></div></dl>
      {user && <AddToCollection movieId={movieId} />}
    </section>
    <section id="similar" className="container content-section related-films">
      {!matches?.length && <SectionHeading title="Similar films" />}
      <State pending={!matches && similar.pending} error={!matches && similar.error} retry={similar.refresh}
        empty={matches?.length === 0 ? 'The catalog has no verified similar films for this title yet.' : undefined}>
        {matches?.length > 0 && <Carousel label="similar films" heading={<h2>Similar films</h2>}>{matches.map(row =>
          <MovieCard key={row.movie_id} movie={row} showReasons onCompare={match => setComparison({ movieId, match })} />)}</Carousel>}
      </State>
      {fallback && similar.error && <div className="shelf-error">Showing saved catalog matches.
        <button className="text-link" onClick={similar.refresh}>Refresh matches</button></div>}
    </section>
    {comparison?.movieId === movieId && <MatchDialog movie={movie} match={comparison.match} close={() => setComparison(null)} />}
    <Reviews key={id} id={id} />
    {trailerId === movieId && <Trailer movie={movie} close={() => setTrailerId(null)} />}
  </>;
}

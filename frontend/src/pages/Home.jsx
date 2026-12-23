import { ArrowRight, ArrowUpRight, Bookmark, ChevronLeft, ChevronRight, Code2, Orbit, Sparkles, Star } from 'lucide-react';
import * as m from 'motion/react-m';
import { AnimatePresence, useReducedMotion } from 'motion/react';
import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import MovieCard from '../components/MovieCard';
import EditorialCard from '../components/EditorialCard';
import FilmPicker from '../components/FilmPicker';
import FilmSearch from '../components/FilmSearch';
import { Carousel, Reveal, SectionHeading, State } from '../components/Shared';
import { moods, prompts } from '../lib/content';
import metrics from '../lib/metrics.json';
import { duration, featured, spotlight } from '../lib/spotlight';
import { useResource } from '../lib/useResource';
import { useAuth, useLibrary } from '../context/contexts';

function Hero() {
  const [active, setActive] = useState(0);
  const { saved, change, syncing } = useLibrary();
  const reduce = useReducedMotion();
  const touch = useRef(null);
  const movie = featured[active];
  function move(step) {
    setActive(index => (index + step + featured.length) % featured.length);
  }
  function swipe(event) {
    if (!touch.current) return;
    const end = event.changedTouches[0];
    const dx = end.clientX - touch.current.clientX;
    const dy = end.clientY - touch.current.clientY;
    touch.current = null;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) move(dx > 0 ? -1 : 1);
  }

  return <section className="hero" aria-labelledby="hero-heading">
    <div className="hero-art" aria-hidden="true">
      <AnimatePresence initial={false}>
        <m.img key={movie.movie_id} alt="" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          transition={{ duration: reduce ? 0 : .45 }} src={movie.backdrop_local}
          srcSet={movie.movie_id === 157336 ? '/art/interstellar-768.webp 768w, /art/interstellar-1280.webp 1280w' : undefined}
          sizes="(max-width: 700px) 100vw, 75vw" fetchPriority="high" width="1280" height="720" />
      </AnimatePresence>
    </div>
    <div className="container hero-main">
      <div className="hero-copy">
        <p className="eyebrow hero-label">{metrics.catalog_movies.toLocaleString('en-US')} films to explore</p>
        <h1 id="hero-heading">Find your next <em>favorite film.</em></h1>
        <p className="hero-description">Find films like the ones you love and see why they match.</p>
        <FilmSearch />
        <div className="actions">
          <FilmPicker />
          <Link className="text-link" to="/ai-concierge"><Sparkles size={16} /> Ask AI Concierge</Link>
        </div>
      </div>
      <div className="hero-feature" role="group" aria-label="Featured films"
        onTouchStart={event => { touch.current = event.touches.length === 1 ? event.touches[0] : null; }}
        onTouchCancel={() => { touch.current = null; }} onTouchEnd={swipe}>
        <div className="feature-caption">
          <div aria-live="polite" aria-atomic="true">
            <Link to={`/movie/${movie.movie_id}`}>{movie.title} <ArrowUpRight size={21} /></Link>
            <p><span><Star size={13} fill="currentColor" />{movie.rating?.toFixed(1)}</span>
              {movie.year}  ·  {duration(movie.runtime)}  ·  {movie.genres[0]}</p>
          </div>
          <button className="icon-btn" type="button" aria-label={`Watchlist for featured film ${movie.title}`}
            aria-pressed={saved('watchlist', movie.movie_id)} disabled={syncing} onClick={() => change(movie, 'watchlist')}>
            <Bookmark size={19} />
          </button>
        </div>
        <div className="hero-selector">
          <button className="icon-btn" type="button" aria-label="Previous featured film" onClick={() => move(-1)}><ChevronLeft size={19} /></button>
          {featured.map((film, index) => <button className="feature-thumb" key={film.movie_id} type="button"
            onClick={() => setActive(index)} aria-label={`Feature ${film.title}`} aria-pressed={active === index}>
            <img alt="" src={film.movie_id === 157336 ? '/art/interstellar-768.webp' : film.backdrop_local} width="76" height="44" fetchPriority="low" />
          </button>)}
          <button className="icon-btn" type="button" aria-label="Next featured film" onClick={() => move(1)}><ChevronRight size={19} /></button>
        </div>
      </div>
    </div>
  </section>;
}

const shelves = [
  ['Popular', 'sort=popularity'],
  ['Hindi cinema', 'language=hi', film => film.language === 'hi'],
  ['Under 2 hours', 'runtime_max=119', film => film.runtime > 0 && film.runtime < 120],
  ['Sci-fi', 'genre=Science+Fiction', film => film.genres.includes('Science Fiction')],
];

function FilmShelf() {
  const popular = useResource('/movies/trending/');
  const [index, setIndex] = useState(0);
  const [label, params, filter] = shelves[index];
  const trending = popular.data?.source === 'trending';
  const movies = filter ? spotlight.filter(filter) : (popular.data?.results?.length ? popular.data.results : spotlight);
  return <section className="container film-shelf" aria-labelledby="shelf-title">
    <Carousel key={label} label={`${label.toLowerCase()} films`} heading={<>
      <h2 id="shelf-title">{trending && !index ? 'Trending now' : 'Film picks'}</h2>
      <div className="shelf-options" role="group" aria-label="Film shelves">
        {shelves.map(([name], i) => <button type="button" key={name} aria-pressed={i === index}
          onClick={() => setIndex(i)}>{!i && trending ? 'Trending' : name}</button>)}
      </div>
      <Link to={`/discover?${params}`} className="text-link">Browse films <ArrowUpRight size={16} /></Link>
    </>}>
      {movies.slice(0, 12).map(movie => <MovieCard key={movie.movie_id} movie={movie} />)}
    </Carousel>
    {!index && popular.error && <div className="shelf-error" role="status">
      Showing saved catalog picks. {popular.error.message}
      <button className="text-link" onClick={popular.refresh}>Try again</button>
    </div>}
  </section>;
}

export default function Home() {
  const { user } = useAuth();
  const editorial = useResource('/editorial/');
  const picks = useResource(user ? '/recommendations/personalized/' : null);
  const [query, setQuery] = useState('');
  const navigate = useNavigate();
  function begin(text) {
    if (text.trim()) navigate(`/ai-concierge?${new URLSearchParams({ q: text.trim() })}`);
  }

  return <>
    <Hero />
    <FilmShelf />
    <section className="container content-section moods-section">
      <Reveal><SectionHeading label="FOLLOW A FEELING" title="Discover by mood" /></Reveal>
      <div className="mood-grid">{moods.map(([id, name, icon]) => <Link key={id}
        className="mood-card" to={`/discover?mood=${id}`}><span aria-hidden="true">{icon}</span><strong>{name}</strong><ArrowUpRight size={14} /></Link>)}</div>
    </section>
    {user && (picks.pending || picks.error || picks.data?.source === 'personalized') && <section className="container content-section">
      <SectionHeading title="Recommended for you" to="/cinema-dna" action="Cinema DNA" />
      <State pending={picks.pending} error={picks.error} retry={picks.refresh}>
        {picks.data?.source === 'personalized' && <Carousel label="your recommendations">
          {picks.data.results.map(movie => <MovieCard key={movie.movie_id} movie={movie} showReasons />)}
        </Carousel>}
      </State>
    </section>}
    <section className="container content-section">
      <Reveal><SectionHeading label="THE EDITORIAL" title="Curated collections" to="/collections" action="All collections" /></Reveal>
      <State pending={editorial.pending} error={editorial.error} retry={editorial.refresh}>
        {editorial.data && <div className="editorial-grid">{editorial.data.results.slice(0, 3).map(collection =>
          <EditorialCard key={collection.slug} collection={collection} />)}</div>}
      </State>
    </section>
    <section className="container content-section home-features">
      <Reveal className="feature-panel">
        <Orbit className="feature-icon" aria-hidden size={73} strokeWidth={.7} />
        <p className="eyebrow gold">CINEMA DNA</p><h2>See how you watch.</h2>
        <p>Map your favorite genres, languages and themes, then see how your watchlist and ratings shape future recommendations.</p>
        <Link className="btn outline" to="/cinema-dna">Build your taste profile <ArrowRight size={16} /></Link>
      </Reveal>
      <Reveal className="feature-panel concierge-feature">
        <Sparkles className="feature-icon" aria-hidden size={73} strokeWidth={.7} />
        <p className="eyebrow violet">AI CONCIERGE</p><h2>Ask for your next film.</h2>
        <form className="cinema-search" onSubmit={e => { e.preventDefault(); begin(query); }}>
          <Sparkles size={18} aria-hidden="true" /><input aria-label="Describe the movie you want" value={query} maxLength={500}
            onChange={e => setQuery(e.target.value)} placeholder="A sci-fi film with an emotional ending…" />
          <button className="btn primary" type="submit" aria-label="Search with AI" disabled={!query.trim()}><ArrowRight size={18} /></button>
        </form>
        <button type="button" className="example-chat" onClick={() => begin(prompts[1])}>{prompts[1]} <ArrowUpRight size={15} /></button>
      </Reveal>
    </section>
    <section className="container home-project" aria-label="About CineSense">
      <div className="home-project-copy"><Code2 size={22} /><p><strong>How CineSense works</strong>
        <span>{metrics.catalog_movies.toLocaleString('en-US')} films · React, Django REST Framework and scikit-learn</span></p></div>
      <Link className="text-link" to="/engineering">Project overview <ArrowUpRight size={17} /></Link>
    </section>
  </>;
}

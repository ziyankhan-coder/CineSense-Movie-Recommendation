import { ArrowRight, ArrowUpRight, Code2, Film, Orbit, Search, Sparkles } from 'lucide-react';
import * as m from 'motion/react-m';
import { AnimatePresence, useReducedMotion } from 'motion/react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import MovieCard from '../components/MovieCard';
import EditorialCard from '../components/EditorialCard';
import { Carousel, FilmSkeletons, Reveal, SectionHeading, State } from '../components/Shared';
import { moods, prompts } from '../lib/content';
import metrics from '../lib/metrics.json';
import { useResource } from '../lib/useResource';
import { useAuth } from '../context/contexts';

const interstellar = { movie_id: 157336, title: 'Interstellar', year: 2014, genres: ['Science Fiction', 'Adventure'],
  backdrop: '/art/interstellar-1280.webp', backdrop_small: '/art/interstellar-768.webp' };

function Hero({ features }) {
  const [active, setActive] = useState(0);
  const [query, setQuery] = useState('');
  const reduce = useReducedMotion();
  const navigate = useNavigate();
  const available = features?.filter(film => film.backdrop_local || film.backdrop || film.movie_id === interstellar.movie_id);
  const items = available?.length ? available : [interstellar];
  const selected = active < items.length ? active : 0;
  const movie = items[selected];
  const image = movie.movie_id === interstellar.movie_id ? interstellar : movie;
  function search(event) {
    event.preventDefault();
    if (query.trim()) navigate(`/discover?${new URLSearchParams({ q: query.trim() })}`);
  }
  return <section className="hero" aria-labelledby="hero-heading">
    <div className="container hero-main">
      <div className="hero-copy">
        <p className="eyebrow hero-label"><Film size={15} /> Movie discovery</p>
        <h1 id="hero-heading">Find your next <em>favorite film.</em></h1>
        <p className="hero-description">Search for a movie you love, find similar films, and save what you want to watch next.</p>
        <form className="cinema-search hero-search" role="search" aria-label="Find a film" onSubmit={search}>
          <Search size={20} aria-hidden="true" /><input aria-label="Search for a movie" placeholder="Search for a movie…" type="search"
            value={query} maxLength={120} onChange={event => setQuery(event.target.value)} />
          <button className="btn primary" type="submit" disabled={!query.trim()}>Search</button>
        </form>
        <div className="actions">
          <Link className="text-link" to="/discover">Browse all films <ArrowRight size={16} /></Link>
          <Link className="text-link" to="/ai-concierge"><Sparkles size={16} /> Ask the AI Concierge</Link>
        </div>
      </div>
      <div className="hero-feature">
        <AnimatePresence initial={false}>
          <m.div className="hero-picture" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            transition={{ duration: reduce ? 0 : .35 }} key={movie.movie_id}>
            <img src={image.backdrop_local || image.backdrop} alt="" decoding="async" fetchPriority={selected === 0 ? 'high' : 'auto'}
              srcSet={!image.backdrop_local && image.backdrop_small ? `${image.backdrop_small} 768w, ${image.backdrop} 1280w` : undefined}
              sizes="(max-width: 850px) 100vw, 55vw" width="1280" height="720" />
          </m.div>
        </AnimatePresence>
        <div className="hero-shading" />
        <div className="hero-caption">
          <div className="feature-index">Featured film</div>
          <Link to={`/movie/${movie.movie_id}`}>{movie.title} <ArrowUpRight size={19} /></Link>
          <small>{[movie.year, movie.genres?.[0]].filter(Boolean).join(' · ')}</small>
        </div>
        {items.length > 1 && <div className="hero-selector" role="group" aria-label="Featured films">
          {items.map((film, i) => <button key={film.movie_id} type="button" onClick={() => setActive(i)} aria-label={`Feature ${film.title}`}
            aria-pressed={selected === i}><span /></button>)}
        </div>}
      </div>
    </div>
  </section>;
}

export default function Home() {
  const { user } = useAuth();
  const feature = useResource('/movies/featured/');
  const popular = useResource('/movies/trending/');
  const editorial = useResource('/editorial/');
  const picks = useResource(user ? '/recommendations/personalized/' : null);
  const [query, setQuery] = useState('');
  const navigate = useNavigate();
  function begin(text) {
    if (text.trim()) navigate(`/ai-concierge?${new URLSearchParams({ q: text.trim() })}`);
  }

  return <>
    <Hero features={feature.data?.results} />
    <section className="container home-project" aria-label="About CineSense">
      <div className="home-project-copy"><Code2 size={22} /><p><strong>Built for movie discovery</strong>
        <span>{metrics.catalog_movies.toLocaleString('en-US')} films · React, Django REST Framework and scikit-learn</span></p></div>
      <Link className="text-link" to="/engineering">See the project overview <ArrowUpRight size={17} /></Link>
    </section>
    <section className="container content-section">
      <SectionHeading label="THE FILM SHELF" title={popular.data?.source === 'trending' ? 'Trending now' : 'Popular in the catalog'}
        to="/discover?sort=popularity" action="Browse films" />
      {popular.pending ? <FilmSkeletons /> : <State error={popular.error} retry={popular.refresh}>
        {popular.data && <Carousel label="popular films">{popular.data.results.slice(0, 12).map(movie => <MovieCard key={movie.movie_id} movie={movie} />)}</Carousel>}
      </State>}
    </section>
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
  </>;
}

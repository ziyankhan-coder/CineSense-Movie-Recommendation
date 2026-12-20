import { ArrowDown, ArrowRight, ArrowUpRight, Film, Orbit, Search, Sparkles } from 'lucide-react';
import * as m from 'motion/react-m';
import { AnimatePresence, useScroll, useTransform } from 'motion/react';
import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import MovieCard from '../components/MovieCard';
import EditorialCard from '../components/EditorialCard';
import { Carousel, FilmSkeletons, Reveal, SectionHeading, State } from '../components/Shared';
import { moods, prompts } from '../lib/content';
import { useResource } from '../lib/useResource';
import { useAuth } from '../context/contexts';
import { guestKeys, readStorage } from '../lib/storage';

const interstellar = { movie_id: 157336, title: 'Interstellar', year: 2014, genres: ['Science Fiction', 'Adventure'],
  backdrop: '/art/interstellar-1280.webp', backdrop_small: '/art/interstellar-768.webp' };

function Hero({ features }) {
  const [active, setActive] = useState(0);
  const hero = useRef(null);
  const { scrollYProgress } = useScroll({ target: hero, offset: ['start start', 'end start'] });
  const drift = useTransform(scrollYProgress, [0, 1], ['0%', '9%']);
  const items = features?.length ? features.filter(film => film.backdrop || film.movie_id === interstellar.movie_id) : [interstellar];
  const movie = items[active] || interstellar;
  const image = movie.movie_id === interstellar.movie_id ? interstellar : movie;
  return <section ref={hero} className="hero" aria-labelledby="hero-heading">
    <AnimatePresence initial={false}>
      <m.div className="hero-picture" initial={{ opacity: 0 }} animate={{ opacity: 1 }}
        exit={{ opacity: 0 }} transition={{ duration: .5 }} key={movie.movie_id}>
        <m.img style={{ y: drift }} src={image.backdrop_local || image.backdrop} alt="" decoding="async" fetchPriority="high"
          srcSet={!image.backdrop_local && image.backdrop_small ? `${image.backdrop_small} 768w, ${image.backdrop} 1280w` : undefined}
          sizes="100vw" width="1280" height="720" />
      </m.div>
    </AnimatePresence>
    <div className="hero-shading" />
    <div className="container hero-main">
      <div className="hero-copy">
        <p className="eyebrow hero-label"><span /> YOUR PERSONAL CINEMA INTELLIGENCE</p>
        <h1 id="hero-heading">Every story starts<br />with a <em>feeling.</em></h1>
        <p className="hero-description">Discover extraordinary stories through intelligent recommendations built around your unique cinematic taste.</p>
        <div className="actions">
          <Link className="btn primary" to="/discover">Explore films <ArrowRight size={18} /></Link>
          <Link className="btn glass" to="/ai-concierge"><Sparkles size={16} /> Discover with AI</Link>
        </div>
      </div>
      <div className="hero-feature">
        <div className="feature-index"><Film size={15} /> Featured film</div>
        <Link to={`/movie/${movie.movie_id}`}>{movie.title} <ArrowUpRight size={17} /></Link>
        <small>{[movie.year, movie.genres?.[0]].filter(Boolean).join(' · ')}</small>
        {items.length > 1 && <div className="hero-selector" aria-label="Featured films">
          {items.map((film, i) => <button key={film.movie_id} onClick={() => setActive(i)} aria-label={`Feature ${film.title}`}
            aria-pressed={active === i}><span /></button>)}
        </div>}
      </div>
    </div>
    <a href="#search" className="scroll-cue" aria-label="Scroll to cinema search"><ArrowDown size={17} /></a>
  </section>;
}

export default function Home() {
  const { user } = useAuth();
  const feature = useResource('/movies/featured/');
  const popular = useResource('/movies/trending/');
  const editorial = useResource('/editorial/');
  const picks = useResource(user ? '/recommendations/personalized/' : null);
  const guestProfile = readStorage(guestKeys.preferences, {});
  const [query, setQuery] = useState('');
  const navigate = useNavigate();
  function begin(text) {
    if (text.trim()) navigate(`/ai-concierge?${new URLSearchParams({ q: text.trim() })}`);
  }

  return <>
    <Hero features={feature.data?.results} />
    <section id="search" className="container home-search">
      <Reveal className="search-panel">
        <div className="search-copy"><p className="eyebrow violet"><Sparkles size={13} /> AI DISCOVERY</p>
          <h2>What are you in the mood for?</h2></div>
        <div className="search-interaction">
          <form className="cinema-search" onSubmit={e => { e.preventDefault(); begin(query); }}>
            <Search size={20} /><input aria-label="Describe the movie you want" value={query}
              maxLength={500} onChange={e => setQuery(e.target.value)} placeholder="A mind-bending sci-fi movie with an emotional ending…" />
            <button className="btn primary" type="submit" aria-label="Search with AI"><ArrowRight size={18} /></button>
          </form>
          <div className="chips prompt-chips">{prompts.slice(1).map(prompt => <button className="chip" type="button" key={prompt} onClick={() => begin(prompt)}>{prompt}</button>)}</div>
        </div>
      </Reveal>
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
    <section className="container content-section">
      <SectionHeading label="TAILORED TO YOU" title={picks.data?.source === 'personalized' ? 'Recommended for you' : 'Find films for your taste'}
        to="/cinema-dna" action="Cinema DNA" />
      <State pending={picks.pending} error={picks.error} retry={picks.refresh}>
        {picks.data?.source === 'personalized'
          ? <Carousel label="your recommendations">{picks.data.results.map(movie => <MovieCard key={movie.movie_id} movie={movie} showReasons />)}</Carousel>
          : <div className="section-note"><p>{Object.keys(guestProfile || {}).length > 0 && !user
            ? 'Open your guest taste profile to see recommendations based on your picks.'
            : 'Choose a few favorite films and genres to start a recommendation list.'}</p>
          <Link className="text-link" to="/cinema-dna">Open Cinema DNA <ArrowRight size={16} /></Link></div>}
      </State>
    </section>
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
        <button type="button" className="example-chat" onClick={() => begin(prompts[2])}>“{prompts[2]}” <ArrowUpRight size={15} /></button>
        <Link className="text-link" to="/ai-concierge">Open the Concierge <ArrowRight size={16} /></Link>
      </Reveal>
    </section>
  </>;
}

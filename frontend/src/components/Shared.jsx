import { ArrowLeft, ArrowRight, ArrowUpRight, Clapperboard } from 'lucide-react';
import * as m from 'motion/react-m';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useReducedMotion } from 'motion/react';

export function Brand() {
  return <Link to="/" className="wordmark" aria-label="CineSense home">
    <span className="brand-icon"><Clapperboard size={18} strokeWidth={1.8} /></span>
    Cine<span>Sense</span>
  </Link>;
}

export function Reveal({ children, className }) {
  const reduce = useReducedMotion();
  return <m.div className={className}
    initial={reduce ? false : { y: 15 }}
    whileInView={{ y: 0 }} viewport={{ once: true, margin: '0px 0px -20px 0px' }}
    transition={{ duration: .5, ease: [0.22, 1, .36, 1] }}>{children}</m.div>;
}

export function SectionHeading({ label, title, action, to, children }) {
  return <div className="section-heading">
    <div>{label && <p className="eyebrow">{label}</p>}<h2>{title}</h2>{children}</div>
    {to && <Link className="text-link" to={to}>{action} <ArrowUpRight size={16} /></Link>}
  </div>;
}

export function State({ pending, error, retry, empty, children }) {
  if (pending) return <div className="state" role="status"><span className="loader" /> Loading…</div>;
  if (error) return <div className="state error" role="alert"><p>{error.message || 'Unable to load this section.'}</p>
    {retry && <button className="btn outline" onClick={retry}>Try again</button>}</div>;
  if (empty) return <div className="state"><p>{empty}</p></div>;
  return children;
}

export function Artwork({ movie, eager = false, className = '' }) {
  const [failed, setFailed] = useState('');
  const url = movie.poster_local || movie.poster;
  return url && failed !== url
    ? <img className={className} src={url} alt={`${movie.title} poster`} width="342" height="513"
      srcSet={!movie.poster_local && movie.poster_large ? `${url} 342w, ${movie.poster_large} 500w` : undefined}
      sizes="(max-width: 640px) 42vw, 220px" loading={eager ? 'eager' : 'lazy'} decoding="async"
      onError={() => setFailed(url)} />
    : <div className={`poster-fallback ${className}`} data-tone={(movie.movie_id || 0) % 6}>
      <span data-long={movie.title?.length > 25}>{movie.title}</span>
    </div>;
}

export function Carousel({ label, children, heading }) {
  const list = useRef(null);
  const [bounds, setBounds] = useState({ start: true, end: false });
  useEffect(() => {
    const track = list.current;
    function measure() {
      const start = track.scrollLeft <= 1;
      const end = track.scrollLeft + track.clientWidth >= track.scrollWidth - 1;
      setBounds(prev => prev.start === start && prev.end === end ? prev : { start, end });
    }
    const resize = new ResizeObserver(measure);
    resize.observe(track);
    track.addEventListener('scroll', measure, { passive: true });
    measure();
    return () => {
      resize.disconnect();
      track.removeEventListener('scroll', measure);
    };
  }, [children.length]);
  const scroll = (direction) => list.current?.scrollBy({ left: list.current.clientWidth * .8 * direction });
  return <div className="carousel">
    <div className="carousel-bar">
      {heading}
      <div className="carousel-controls">
        <button className="icon-btn" type="button" aria-label={`Previous ${label}`} disabled={bounds.start} onClick={() => scroll(-1)}><ArrowLeft size={16} /></button>
        <button className="icon-btn" type="button" aria-label={`Next ${label}`} disabled={bounds.end} onClick={() => scroll(1)}><ArrowRight size={16} /></button>
      </div>
    </div>
    <div className="carousel-track" role="group" ref={list} aria-label={label}>{children}</div>
  </div>;
}

export function RouteFocus() {
  const { pathname } = useLocation();
  const previous = useRef(pathname);
  useEffect(() => {
    if (previous.current !== pathname) {
      previous.current = pathname;
      window.scrollTo(0, 0);
      document.getElementById('main')?.focus({ preventScroll: true });
    }
  }, [pathname]);
  return null;
}

export function Dialog({ title, onClose, children, className = '' }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    const focus = document.activeElement;
    dialog.showModal();
    dialog.querySelector('[data-initial-focus]')?.focus();
    return () => { if (dialog.open) dialog.close(); focus?.focus?.(); };
  }, []);
  return <dialog ref={ref} className={`dialog ${className}`} onCancel={event => { event.preventDefault(); onClose(); }}
    onClick={event => { if (event.target === event.currentTarget) onClose(); }} aria-label={title}>
    <div className="dialog-content"><div className="dialog-heading"><h2>{title}</h2>
      <button className="icon-btn" onClick={onClose} aria-label="Close dialog">×</button></div>{children}</div>
  </dialog>;
}

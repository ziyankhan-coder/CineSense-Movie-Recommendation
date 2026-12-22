import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Menu, Search, Sparkles, UserRound, X } from 'lucide-react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth, useLibrary } from '../context/contexts';
import { sourceLinks } from '../lib/content';
import { Brand, Dialog } from './Shared';

const links = [
  ['/discover', 'Discover'], ['/ai-concierge', 'AI Concierge'],
  ['/collections', 'Collections'], ['/library', 'My Library'], ['/engineering', 'Project overview'],
];

export function Navigation() {
  const [search, setSearch] = useState(false);
  const [menu, setMenu] = useState(false);
  const [query, setQuery] = useState('');
  const [scrolled, setScrolled] = useState(false);
  const menuButton = useRef(null);
  const menuLinks = useRef(null);
  const { user } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  useEffect(() => {
    const scroll = () => setScrolled(window.scrollY > 25);
    const keydown = event => {
      if (event.key.toLowerCase() === 'k' && (event.ctrlKey || event.metaKey)) {
        event.preventDefault();
        setMenu(false);
        setSearch(value => !value);
      }
    };
    scroll();
    window.addEventListener('scroll', scroll, { passive: true });
    window.addEventListener('keydown', keydown);
    return () => {
      window.removeEventListener('scroll', scroll);
      window.removeEventListener('keydown', keydown);
    };
  }, []);
  useEffect(() => {
    if (menu) menuLinks.current?.querySelector('a')?.focus();
  }, [menu]);
  function submit(event) {
    event.preventDefault();
    if (!query.trim()) return;
    navigate(`/discover?${new URLSearchParams({ q: query.trim() })}`);
    setSearch(false);
    setMenu(false);
  }
  return <>
    <header className={`site-header ${scrolled || pathname !== '/' || menu ? 'solid' : ''}`} onKeyDown={event => {
      if (event.key === 'Escape' && menu) {
        setMenu(false);
        menuButton.current?.focus();
      }
    }}>
      <div className="container header-inner">
        <Brand />
        <nav ref={menuLinks} className={`primary-nav ${menu ? 'is-open' : ''}`} id="primary-nav" aria-label="Main navigation">
          {links.map(([path, text]) => <NavLink key={path} to={path} onClick={() => setMenu(false)}>{text}</NavLink>)}
        </nav>
        <div className="header-actions">
          <button className="nav-search" onClick={() => { setMenu(false); setSearch(true); }} aria-label="Open movie search" aria-keyshortcuts="Control+k Meta+k">
            <Search size={19} />
          </button>
          <Link className="btn nav-account" to={user ? '/library' : '/login'} aria-label={user ? 'My account' : 'Sign in'}>
            <UserRound size={15} /><span>{user ? 'Account' : 'Sign in'}</span>
          </Link>
          <button ref={menuButton} className="nav-menu icon-btn" aria-label={menu ? 'Close navigation' : 'Open navigation'}
            aria-controls="primary-nav" aria-expanded={menu} onClick={() => setMenu(value => !value)}>
            {menu ? <X size={19} /> : <Menu size={21} />}
          </button>
        </div>
      </div>
    </header>
    {search && <Dialog title="Search films" onClose={() => setSearch(false)}>
      <form className="inline-form" onSubmit={submit}>
        <input className="field" aria-label="Movie title" placeholder="Search by title…" value={query} maxLength={120}
          onChange={event => setQuery(event.target.value)} autoFocus />
        <button className="btn primary" type="submit">Search</button>
      </form>
      <Link className="text-link" to="/ai-concierge" onClick={() => setSearch(false)}><Sparkles size={16} /> Search by mood or story</Link>
    </Dialog>}
  </>;
}

export function Footer() {
  const { message } = useLibrary();
  return <footer className="site-footer">
    <div className="container footer-grid">
      <div><Brand /><p>Your personal cinema intelligence.</p></div>
      <nav aria-label="Footer"><Link to="/discover">Discover</Link><Link to="/collections">Collections</Link>
        <Link to="/library">My Library</Link><Link to="/engineering">Project overview</Link><Link to="/privacy">Privacy</Link></nav>
      <div className="footer-external">
        <a href={sourceLinks.github}>GitHub <ArrowUpRight size={14} /></a>
        <a href={sourceLinks.portfolio}>Developer portfolio <ArrowUpRight size={14} /></a>
        <a href={sourceLinks.tmdb}><img className="tmdb-mark" src="/art/tmdb.svg" alt="TMDB" width="48" height="8" /> Film data and images <ArrowUpRight size={14} /></a>
      </div>
    </div>
    <div className="container fine-print">This product uses the TMDB API but is not endorsed or certified by TMDB.</div>
    {message && <div className="toast" role="status">{message}</div>}
  </footer>;
}

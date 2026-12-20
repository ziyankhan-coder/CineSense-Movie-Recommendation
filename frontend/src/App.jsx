import { GoogleOAuthProvider } from '@react-oauth/google';
import { lazy, Suspense } from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { domAnimation, LazyMotion, MotionConfig } from 'motion/react';
import { AuthProvider } from './context/AuthContext';
import { LibraryProvider } from './context/LibraryProvider';
import { Footer, Navigation } from './components/SiteChrome';
import { RouteFocus, State } from './components/Shared';
import Home from './pages/Home';

const Discover = lazy(() => import('./pages/Discover'));
const Movie = lazy(() => import('./pages/Movie'));
const Collections = lazy(() => import('./pages/Collections'));
const Concierge = lazy(() => import('./pages/Concierge'));
const Library = lazy(() => import('./pages/Library'));
const CinemaDNA = lazy(() => import('./pages/CinemaDNA'));
const Login = lazy(() => import('./pages/Login'));
const Engineering = lazy(() => import('./pages/Engineering'));
const Privacy = lazy(() => import('./pages/Engineering').then(module => ({ default: module.Privacy })));
const Chatbot = lazy(() => import('./components/Chatbot'));

function AppRoutes() {
  const { pathname } = useLocation();
  return <>
    <a className="skip-link" href="#main">Skip to content</a>
    <Navigation /><RouteFocus />
    <main id="main" tabIndex={-1}>
      <Suspense fallback={<div className="container page"><State pending /></div>}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/discover" element={<Discover />} />
          <Route path="/movie/:id" element={<Movie />} />
          <Route path="/collections/:slug?" element={<Collections />} />
          <Route path="/ai-concierge" element={<Concierge />} />
          <Route path="/cinema-dna" element={<CinemaDNA />} />
          <Route path="/library" element={<Library />} />
          <Route path="/login" element={<Login />} />
          <Route path="/engineering" element={<Engineering />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/profile" element={<Navigate replace to="/library" />} />
          <Route path="/mood-search" element={<Navigate replace to="/ai-concierge" />} />
          <Route path="/about" element={<Navigate replace to="/engineering" />} />
          <Route path="*" element={<div className="container page"><h1>Page not found</h1><Link className="text-link" to="/">Go home</Link></div>} />
        </Routes>
      </Suspense>
    </main>
    <Footer />
    {pathname !== '/ai-concierge' && <Suspense fallback={null}><Chatbot key={pathname} /></Suspense>}
  </>;
}

export default function App() {
  const shell = <BrowserRouter><MotionConfig reducedMotion="user">
    <LazyMotion features={domAnimation} strict>
      <AuthProvider><LibraryProvider><AppRoutes /></LibraryProvider></AuthProvider>
    </LazyMotion>
  </MotionConfig></BrowserRouter>;
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
  return clientId ? <GoogleOAuthProvider clientId={clientId}>{shell}</GoogleOAuthProvider> : shell;
}

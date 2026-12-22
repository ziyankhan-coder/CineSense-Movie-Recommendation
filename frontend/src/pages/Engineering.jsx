import { ArrowRight, ArrowUpRight, Braces, Database, Film, ScanSearch, ShieldCheck, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { sourceLinks } from '../lib/content';
import metrics from '../lib/metrics.json';
import performance from '../lib/performance.json';

const architecture = [
  [ScanSearch, 'Catalog and discovery', 'A TMDB snapshot provides stable movie IDs, searchable metadata and an offline fallback. Cached TMDB requests add current trending results, enriched details and official trailers.'],
  [Braces, 'Ranking and Concierge', 'Sparse, field-weighted TF-IDF retrieves similar films using cosine similarity. The personal layer ranks results using taste preferences and real activity. Gemini extracts search intent and the server supplies verified film results.'],
  [Database, 'User data', 'Django REST Framework stores preferences, watchlists, reviews, activity and collections in SQLite or PostgreSQL. The React interface keeps guest saves in the browser.'],
  [ShieldCheck, 'Authentication', 'Google sign-in verifies the ID token and binds the account to its subject. Short-lived access tokens live in memory and rotating refresh tokens use an HTTP-only cookie.'],
];
const walkthrough = [
  [Film, 'Explore Interstellar', 'Open the trailer and see why similar films were selected.', '/movie/157336'],
  [Sparkles, 'Try a Concierge search', 'Find Hindi comedies released after 2015.', '/ai-concierge?q=Find+a+Hindi+comedy+released+after+2015'],
  [ScanSearch, 'Build your taste profile', 'Pick genres you like and see how they shape your results.', '/cinema-dna'],
];
const apiDocs = `${import.meta.env.VITE_API_BASE_URL || ''}/api/v1/docs/`;

export default function Engineering() {
  return <div className="container page engineering">
    <div className="project-intro">
      <div className="page-heading">
        <p className="eyebrow violet">Project overview</p>
        <h1>How CineSense <em>works.</em></h1>
        <p>CineSense is a full-stack movie discovery app with a searchable catalog, explainable recommendations, and a personal watchlist.</p>
        <p className="project-byline">Built by <a href={sourceLinks.portfolio}>Ziyan Khan <ArrowUpRight size={14} /></a></p>
        <div className="actions">
          <a className="btn primary" href={sourceLinks.github}>View source <ArrowUpRight size={16} /></a>
          <a className="btn outline" href={apiDocs}>API documentation <ArrowUpRight size={16} /></a>
        </div>
      </div>
      <div className="project-facts">
        <div><strong>{metrics.catalog_movies.toLocaleString('en-US')}</strong><span>films in the bundled catalog</span></div>
        <div><strong>{metrics.users.toLocaleString('en-US')}</strong><span>MovieLens viewers in the evaluation</span></div>
        <div><strong>TF-IDF</strong><span>content-based ranking with cosine similarity</span></div>
      </div>
    </div>
    <section className="content-section" aria-labelledby="guest-demo">
      <h2 id="guest-demo">Try the guest demo</h2>
      <p>You can try each flow without signing in.</p>
      <div className="project-walkthrough">{walkthrough.map(([Icon, title, description, path]) => <Link key={path} to={path}>
        <Icon size={22} aria-hidden="true" /><h3>{title}</h3><p>{description}</p><ArrowRight size={17} className="walkthrough-arrow" aria-hidden="true" />
      </Link>)}</div>
    </section>
    <section className="content-section" aria-labelledby="architecture">
      <h2 id="architecture">System architecture</h2>
      <p>React and Vite serve the interface, Django REST Framework serves the API, and scikit-learn powers ranking.</p>
      <div className="engineering-grid">{architecture.map(([Icon, title, description]) => <div key={title}>
        <Icon size={24} aria-hidden="true" /><h3>{title}</h3><p>{description}</p>
      </div>)}</div>
    </section>
    <section className="content-section" aria-labelledby="model-results">
      <h2 id="model-results">Measured model results</h2>
      <p>The benchmark uses each eligible MovieLens viewer’s last earlier liked film to retrieve films they rated highly later. Both models rank the same candidate catalog.</p>
      {!!metrics.models.length && <div className="table-scroll" role="region" aria-label="Model comparison" tabIndex={0}><table><thead><tr>{['Model', 'Precision@10', 'Recall@10', 'NDCG@10', 'Median latency', 'Index memory'].map(label => <th scope="col" key={label}>{label}</th>)}</tr></thead>
        <tbody>{metrics.models.map(item => <tr key={item.name}><th scope="row">{item.name}</th><td>{item.precision}</td><td>{item.recall}</td>
          <td>{item.ndcg}</td><td>{item.median_ms} ms</td><td>{item.index_mib} MiB</td></tr>)}</tbody></table></div>}
      <p>Both models ranked {metrics.candidate_movies.toLocaleString('en-US')} shared candidate films.</p>
      <a className="text-link" href={`${sourceLinks.github}/blob/main/docs/evaluation.md`}>Read the evaluation methodology <ArrowUpRight size={16} /></a>
    </section>
    <section className="content-section" aria-labelledby="homepage-performance">
      <h2 id="homepage-performance">Homepage performance baseline</h2>
      <p>Measured before this UI refresh using Lighthouse on a local production build with the bundled catalog.</p>
      <div className="table-scroll"><table><thead><tr><th>Profile</th><th>Performance</th><th>Accessibility</th><th>Largest paint</th></tr></thead>
        <tbody>{performance.map(item => <tr key={item.profile}><th>{item.profile}</th><td>{item.performance}/100</td>
          <td>{item.accessibility}/100</td><td>{item.lcp_seconds} s</td></tr>)}</tbody></table></div>
    </section>
  </div>;
}

export function Privacy() {
  return <div className="container page engineering"><div className="page-heading">
    <p className="eyebrow violet">YOUR DATA</p><h1>Privacy.</h1></div>
    <p>Guest watchlists, favorites and taste preferences are saved in your browser. Chat history is kept in the current browser tab for the session.</p>
    <p>Signed-in accounts store movie activity, collections, reviews and preferences in the application database. Reviews and display names are public. You can remove reviews, clear browsing history and reset your taste preferences.</p>
    <p>If configured, Gemini receives the current film query and up to three earlier search messages to extract search intent. CineSense applies your taste profile locally when you opt in to personalized chat.</p>
    <p>TMDB supplies film metadata and artwork. Opening a trailer loads a YouTube embed.</p>
    <Link className="text-link" to="/library">Manage your library <ArrowUpRight size={16} /></Link>
  </div>;
}

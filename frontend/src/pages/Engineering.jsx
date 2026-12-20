import { ArrowUpRight, Braces, Database, ScanSearch, ShieldCheck } from 'lucide-react';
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

export default function Engineering() {
  return <div className="container page engineering">
    <div className="page-heading"><p className="eyebrow violet">BEHIND CINESENSE</p>
      <h1>Engineering <em>overview.</em></h1>
      <p>React, Vite, Django REST Framework and scikit-learn power the film discovery experience.</p></div>
    <div className="engineering-grid">{architecture.map(([Icon, title, description]) => <section key={title}>
      <Icon size={24} /><h2>{title}</h2><p>{description}</p>
    </section>)}</div>
    <section className="content-section">
      <h2>Measured model results</h2>
      <p>The benchmark uses each eligible MovieLens viewer’s last earlier liked film to retrieve films they rated highly later. Both models rank the same candidate catalog.</p>
      {!!metrics.models.length && <div className="table-scroll"><table><thead><tr>{['Model', 'Precision@10', 'Recall@10', 'NDCG@10', 'Median latency', 'Index memory'].map(label => <th key={label}>{label}</th>)}</tr></thead>
        <tbody>{metrics.models.map(item => <tr key={item.name}><th>{item.name}</th><td>{item.precision}</td><td>{item.recall}</td>
          <td>{item.ndcg}</td><td>{item.median_ms} ms</td><td>{item.index_mib} MiB</td></tr>)}</tbody></table></div>}
      <p>Catalog: {metrics.catalog_movies?.toLocaleString()} TMDB films. Evaluation: {metrics.users?.toLocaleString()} anonymous MovieLens users and {metrics.candidate_movies?.toLocaleString()} shared candidate films.</p>
      <h2>Homepage performance</h2>
      <p>Local production build in Lighthouse, with the included catalog and no provider keys.</p>
      <div className="table-scroll"><table><thead><tr><th>Profile</th><th>Performance</th><th>Accessibility</th><th>Largest paint</th></tr></thead>
        <tbody>{performance.map(item => <tr key={item.profile}><th>{item.profile}</th><td>{item.performance}/100</td>
          <td>{item.accessibility}/100</td><td>{item.lcp_seconds} s</td></tr>)}</tbody></table></div>
      <div className="actions">
        <a className="btn outline" href={sourceLinks.github}>GitHub <ArrowUpRight size={16} /></a>
        <a className="btn outline" href={sourceLinks.portfolio}>Developer portfolio <ArrowUpRight size={16} /></a>
        <a className="btn outline" href={`${import.meta.env.VITE_API_BASE_URL || ''}/api/v1/docs/`}>API docs <ArrowUpRight size={16} /></a>
      </div>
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

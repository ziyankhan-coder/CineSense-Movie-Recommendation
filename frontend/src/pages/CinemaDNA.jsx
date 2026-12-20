import { ArrowLeft, ArrowRight, Orbit, Search } from 'lucide-react';
import * as m from 'motion/react-m';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Artwork, SectionHeading, State } from '../components/Shared';
import MovieCard from '../components/MovieCard';
import { useAuth } from '../context/contexts';
import { api } from '../lib/api';
import { languageName, moods } from '../lib/content';
import { guestKeys, readStorage, writeStorage } from '../lib/storage';
import { useDebounced, useResource } from '../lib/useResource';

const empty = { genres: [], languages: [], moods: [], favorites: [], duration: '', pace: '', openness: 50 };
const titles = ['Genres & languages', 'Favorite films', 'Mood & pacing', 'Your taste profile'];

function Chart({ title, data }) {
  const [selected, setSelected] = useState('');
  const rows = Object.entries(data || {});
  if (!rows.length) return <div className="taste-chart"><h3>{title}</h3><p>No activity for this chart yet.</p></div>;
  const top = Math.max(...rows.map(row => row[1]));
  return <div className="taste-chart"><h3>{title}</h3>
    {rows.map(([label, count]) => <button className="chart-row" key={label} type="button"
      aria-pressed={selected === label} onClick={() => setSelected(selected === label ? '' : label)}>
      <span>{label}</span><span className="bar-track"><i style={{ width: `${count / top * 100}%` }} /></span><strong>{count}</strong>
    </button>)}
    {selected && <p role="status">{selected} appears in {data[selected]} tracked records.</p>}
  </div>;
}

function ToggleSet({ values, selected, limit, onToggle }) {
  return <div className="chips dna-chips">
    {values.map(([id, label]) => <button type="button" key={id} className={`chip ${selected.includes(id) ? 'selected' : ''}`}
      aria-pressed={selected.includes(id)} disabled={!selected.includes(id) && selected.length >= limit}
      onClick={() => onToggle(id)}>{label}</button>)}
  </div>;
}

function DNAForm({ draft, analytics, options, user }) {
  const [values, setValues] = useState({ ...empty, ...draft });
  const [step, setStep] = useState(0);
  const [phase, setPhase] = useState({ analytics });
  const [query, setQuery] = useState('');
  const search = useDebounced(query);
  const films = useResource(step === 1 ? `/movies/?${new URLSearchParams({ q: search, page_size: '12', local_only: 'true', sort: search ? 'relevance' : 'popularity' })}` : null);
  const update = (key, value) => setValues(previous => ({ ...previous, [key]: value }));
  const toggle = (key, value) => update(key, values[key].includes(value)
    ? values[key].filter(item => item !== value) : [...values[key], value]);

  async function save(reset = false) {
    setPhase({ ...phase, pending: true, error: undefined, notice: undefined });
    const target = user ? '/users/me/preferences/' : '/taste/preview/';
    try {
      const body = reset ? {} : values;
      let result;
      if (reset && user) {
        await api(target, { method: 'DELETE' });
        result = await api(target);
      } else {
        result = await api(target, { method: user ? 'PATCH' : 'POST', body });
      }
      if (!user) writeStorage(guestKeys.preferences, body);
      const recommendations = reset ? null : await api('/recommendations/personalized/', { method: 'POST', body });
      if (reset) setValues(empty);
      setPhase({ analytics: result.analytics, results: recommendations?.results,
        notice: reset ? 'Taste preferences cleared.' : user ? 'Taste preferences saved.' : 'Guest preferences saved in this browser.' });
    } catch (error) { setPhase(previous => ({ ...previous, error, pending: false })); }
  }

  return <div className="dna-layout">
    <aside className="dna-steps" aria-label="Cinema DNA steps">
      {titles.map((title, i) => <button type="button" key={title} aria-current={step === i ? 'step' : undefined} onClick={() => setStep(i)}>
        <span>{i + 1}</span>{title}<ArrowRight size={15} />
      </button>)}
      {!user && <p>Guest choices stay in this browser. <Link to="/login" className="text-link">Sign in to sync.</Link></p>}
    </aside>
    <section className="dna-panel">
      <m.div key={step} initial={{ y: 8 }} animate={{ y: 0 }} transition={{ duration: .25 }}>
        <h2>{titles[step]}</h2>
        {step === 0 && <>
          <h3>Favorite genres</h3><ToggleSet selected={values.genres} values={options.genres.map(item => [item, item])}
            limit={12} onToggle={id => toggle('genres', id)} />
          <h3>Preferred languages</h3><ToggleSet selected={values.languages} values={options.languages.map(code => [code, languageName(code)])}
            limit={10} onToggle={id => toggle('languages', id)} />
        </>}
        {step === 1 && <>
          <p>{values.favorites.length} of 12 favorites selected</p>
          <div className="cinema-search"><Search size={17} /><input aria-label="Find a favorite film" maxLength={120}
            placeholder="Find a favorite film…" value={query} onChange={e => setQuery(e.target.value)} /></div>
          <State {...films} retry={films.refresh} empty={films.data?.count === 0 ? 'No movies match.' : undefined}>
            <div className="dna-films">{films.data?.results
              .map(movie => <button key={movie.movie_id} className="dna-film" type="button"
                aria-pressed={values.favorites.includes(movie.movie_id)}
                disabled={!values.favorites.includes(movie.movie_id) && values.favorites.length >= 12}
                onClick={() => toggle('favorites', movie.movie_id)}><Artwork movie={movie} /><span>{movie.title}</span></button>)}</div>
          </State>
        </>}
        {step === 2 && <>
          <h3>Favorite moods</h3><ToggleSet selected={values.moods} values={moods.map(([id, label]) => [id, label])}
            limit={8} onToggle={id => toggle('moods', id)} />
          <div className="dna-controls">
            <label>Storytelling pace<select value={values.pace} onChange={e => update('pace', e.target.value)}>
              <option value="">Any pace</option><option value="slow">Slow burn</option><option value="balanced">Balanced</option><option value="fast">Fast</option>
            </select></label>
            <label>Preferred runtime<select value={values.duration} onChange={e => update('duration', e.target.value)}>
              <option value="">Any runtime</option><option value="short">Up to 100 minutes</option>
              <option value="medium">101–125 minutes</option><option value="long">Over 125 minutes</option>
            </select></label>
            <label>Openness to different genres <output>{values.openness}%</output><input type="range" min="0" max="100"
              value={values.openness} onChange={e => update('openness', Number(e.target.value))} /></label>
          </div>
        </>}
        {step === 3 && <>
          <p>{values.genres.length ? values.genres.join(', ') : 'Any genre'} · {values.languages.length ? values.languages.map(languageName).join(', ') : 'Any language'} · {values.favorites.length} favorite films</p>
          <div className="taste-charts">
            <Chart title="Genres you rate" data={phase.analytics?.rated_genres} />
            <Chart title="Genres you save" data={phase.analytics?.saved_genres} />
            <Chart title="Themes in your favorites" data={phase.analytics?.favorite_themes} />
          </div>
          {!!phase.analytics?.saved_genre_count && <p>Discovery diversity · {phase.analytics.saved_genre_count} distinct genres in your watchlist</p>}
          {phase.notice && <p role="status">{phase.notice}</p>}
          {phase.error && <State error={phase.error} retry={() => save()} />}
          {phase.results && <><SectionHeading title="Your film recommendations" /><div className="movie-grid">
            {phase.results.slice(0, 8).map(movie => <MovieCard key={movie.movie_id} movie={movie} showReasons />)}</div></>}
        </>}
        <div className="actions dna-actions">
          {step > 0 && <button className="btn outline" onClick={() => setStep(step - 1)} type="button"><ArrowLeft size={16} /> Back</button>}
          {step < 3 ? <button className="btn primary" onClick={() => setStep(step + 1)} type="button">Continue <ArrowRight size={17} /></button>
            : <><button className="btn primary" disabled={phase.pending} onClick={() => save()} type="button">{phase.pending ? 'Saving…' : 'Save taste profile'}</button>
              <button className="btn outline" disabled={phase.pending} onClick={() => save(true)} type="button">Reset preferences</button></>}
        </div>
      </m.div>
    </section>
  </div>;
}

export default function CinemaDNA() {
  const { user, loading } = useAuth();
  const options = useResource('/movies/options/');
  const profile = useResource(user ? '/users/me/preferences/' : null);
  return <div className="container page">
    <div className="page-heading"><p className="eyebrow violet"><Orbit size={16} /> PERSONAL TASTE</p>
      <h1>Cinema <em>DNA.</em></h1><p>Build a profile from the kinds of stories you like to watch.</p></div>
    <State pending={loading || options.pending || profile.pending} error={options.error || profile.error}
      retry={options.error ? options.refresh : profile.refresh}>
      {options.data && <DNAForm key={user?.id || 'guest'} draft={profile.data?.preferences || readStorage(guestKeys.preferences, {})}
        analytics={profile.data?.analytics} options={options.data} user={user} />}
    </State>
  </div>;
}

import { useEffect, useRef, useState } from 'react';
import { ArrowRight, RotateCcw, Send, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import MovieCard from './MovieCard';
import { Dialog, State } from './Shared';
import { useAuth } from '../context/contexts';
import { prompts } from '../lib/content';
import { api } from '../lib/api';
import { readStorage, writeStorage } from '../lib/storage';

export function Conversation({ compact = false, initial = '' }) {
  const { user } = useAuth();
  return <ConversationBody key={`${user?.id || 'guest'}:${initial}`} user={user} compact={compact} initial={initial} />;
}

function ConversationBody({ user, compact, initial }) {
  const key = `cinesense-chat:${user?.id || 'guest'}`;
  const [history, setHistory] = useState(() => {
    const stored = readStorage(key, [], sessionStorage);
    return Array.isArray(stored) ? stored.slice(-12) : [];
  });
  const [job, setJob] = useState(() => initial ? { message: initial.slice(0, 500), history: [], personalize: false } : null);
  const [failed, setFailed] = useState(null);
  const [error, setError] = useState(null);
  const [message, setMessage] = useState('');
  const [personalize, setPersonalize] = useState(false);
  const latest = useRef(null);

  useEffect(() => {
    if (!job) return;
    const controller = new AbortController();
    api('/ai/chat/', { method: 'POST', body: job, signal: controller.signal }).then(data => {
      if (!controller.signal.aborted) {
        setHistory(previous => [...previous.slice(-11), { message: job.message, ...data }]);
        setFailed(null);
        setJob(null);
      }
    }).catch(problem => {
      if (!controller.signal.aborted) {
        setError(problem);
        setFailed(job);
        setJob(null);
      }
    });
    return () => controller.abort();
  }, [job]);

  useEffect(() => { writeStorage(key, history, sessionStorage); }, [key, history]);
  useEffect(() => {
    if (history.length && latest.current && latest.current.getBoundingClientRect().top > innerHeight) {
      latest.current.scrollIntoView({ block: 'nearest' });
    }
  }, [history]);

  function send(text) {
    if (!text.trim() || job) return;
    setError(null);
    setFailed(null);
    setMessage('');
    setJob({ message: text.trim(), personalize, history: history.slice(-5).map(turn => ({
      message: turn.message, movie_ids: turn.movies.map(movie => movie.movie_id).slice(0, 6),
    })) });
  }

  function clear() {
    setJob(null);
    setHistory([]);
    setFailed(null);
    setError(null);
    setMessage('');
  }

  return <div className={`conversation ${compact ? 'compact' : ''}`}>
    <div className="conversation-tools">
      <button className="btn outline" type="button" onClick={clear} disabled={!history.length && !job && !failed}><RotateCcw size={15} /> Clear chat</button>
      {user && <label className="checkbox"><input type="checkbox" checked={personalize} onChange={e => setPersonalize(e.target.checked)} /> Use my Cinema DNA</label>}
    </div>
    {!history.length && !job && !failed && <div className="chat-welcome">
      <Sparkles size={27} /><p>Give me a mood, a title, or a runtime to work with.</p>
      <div className="chips">{prompts.map(prompt => <button className="chip" key={prompt} onClick={() => send(prompt)}>{prompt}</button>)}</div>
    </div>}
    <div className="conversation-history" aria-label="Conversation" aria-live="polite">
      {history.map((turn, index) => <article className="chat-turn" key={index}>
        <p className="user-message">{turn.message}</p>
        <div className="assistant-message"><p>{turn.reply}</p>
          <span className="data-label">{turn.engine === 'gemini_catalog' ? 'Gemini search · Catalog results' : 'Catalog search'}</span>
          {turn.movies.length > 0 && <div className="chat-movies">{turn.movies.map(movie => <MovieCard key={movie.movie_id} movie={movie} showReasons />)}</div>}
        </div>
      </article>)}
      {(job || failed) && <p className="user-message">{(job || failed).message}</p>}
      {job && <State pending />}
      {error && <State error={error} retry={() => { setError(null); setJob(failed); setFailed(null); }} />}
      <div ref={latest} />
    </div>
    <form className="cinema-search chat-form" onSubmit={e => { e.preventDefault(); send(message); }}>
      <input value={message} maxLength={500} aria-label="Ask the Concierge" placeholder="Ask for a film or compare two titles…" onChange={e => setMessage(e.target.value)} />
      <button className="btn primary" aria-label="Send" disabled={Boolean(job) || !message.trim()} type="submit"><Send size={17} /></button>
    </form>
    <p className="fine-print">{compact ? <Link className="text-link" to="/ai-concierge">Open full Concierge <ArrowRight size={15} /></Link>
      : 'Recommendations use catalog data. Availability and streaming services are outside this search.'}</p>
  </div>;
}

export default function Chatbot() {
  const [open, setOpen] = useState(false);
  return <>
    <button className="floating-ai" type="button" aria-label="Open quick Concierge" onClick={() => setOpen(true)}>
      <Sparkles size={22} />
    </button>
    {open && <Dialog title="Quick Concierge" onClose={() => setOpen(false)} className="chat-dialog">
      <Conversation compact />
    </Dialog>}
  </>;
}

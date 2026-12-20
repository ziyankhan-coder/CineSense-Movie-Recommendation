import { useSearchParams } from 'react-router-dom';
import { Conversation } from '../components/Chatbot';

export default function Concierge() {
  const [params] = useSearchParams();
  return <div className="container page concierge-page">
    <div className="page-heading"><p className="eyebrow violet">ASK ABOUT FILM</p>
      <h1>AI <em>Concierge.</em></h1><p>Describe what you want to watch or compare two titles without spoilers.</p></div>
    <Conversation initial={params.get('q') || ''} />
  </div>;
}

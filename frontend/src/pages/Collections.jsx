import { ArrowLeft } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import EditorialCard from '../components/EditorialCard';
import MovieCard from '../components/MovieCard';
import { State } from '../components/Shared';
import { useResource } from '../lib/useResource';

export default function Collections() {
  const { slug } = useParams();
  const response = useResource(slug ? `/editorial/${encodeURIComponent(slug)}/` : '/editorial/');
  const data = response.data;
  return <div className="container page">
    {slug && <Link className="text-link" to="/collections"><ArrowLeft size={15} /> All collections</Link>}
    <div className="page-heading"><p className="eyebrow gold">THE EDITORIAL</p>
      <h1>{slug ? (data?.title || 'Film collection') : <>Curated <em>collections.</em></>}</h1>
      <p>{slug ? data?.description : 'Explore the catalog through a theme, mood or corner of world cinema.'}</p></div>
    {data?.cover && <img className="collection-hero" width="1280" height="720" src={data.cover} alt="" />}
    <State {...response} retry={response.refresh} empty={data?.results.length === 0 ? 'This collection has no films.' : undefined}>
      <div className={slug ? 'movie-grid' : 'editorial-grid'}>
        {data?.results.map(item => slug ? <MovieCard key={item.movie_id} movie={item} /> : <EditorialCard key={item.slug} collection={item} />)}
      </div>
    </State>
  </div>;
}

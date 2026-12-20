import { ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function EditorialCard({ collection }) {
  return <Link className="editorial-card" to={`/collections/${collection.slug}`}>
    {collection.cover && <img src={collection.cover} alt="" loading="lazy" width="640" height="359" />}
    <div><span className="eyebrow">{collection.count} films</span><h3>{collection.title}</h3><p>{collection.description}</p></div>
    <ArrowUpRight className="editorial-arrow" size={22} />
  </Link>;
}

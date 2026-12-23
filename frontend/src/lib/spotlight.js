import snapshot from './spotlight.json';

export const spotlight = snapshot.films;
export const featured = snapshot.featured.map(id => spotlight.find(row => row.movie_id === id)).filter(Boolean);

export function duration(minutes) {
  if (!minutes) return '';
  const hours = Math.floor(minutes / 60);
  return [hours && `${hours}h`, minutes % 60 && `${minutes % 60}m`].filter(Boolean).join(' ');
}

export function localMatches(query) {
  const term = query.trim().toLowerCase();
  return term ? spotlight.filter(row => row.title.toLowerCase().includes(term))
    .sort((a, b) => a.title.toLowerCase().indexOf(term) - b.title.toLowerCase().indexOf(term)) : [];
}

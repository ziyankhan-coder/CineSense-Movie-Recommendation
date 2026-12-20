export const moods = [
  ['feel-good', 'Feel-good', '☀'], ['thought-provoking', 'Thought-provoking', '◇'],
  ['emotional', 'Emotional', '♡'], ['adventurous', 'Adventurous', '↗'],
  ['mysterious', 'Mysterious', '◐'], ['inspiring', 'Inspiring', '✧'],
  ['nostalgic', 'Nostalgic', '◷'], ['suspenseful', 'Suspenseful', '⌁'],
];

export const prompts = [
  'A mind-bending sci-fi movie with an emotional ending',
  'Find a Hindi comedy released after 2015',
  'Recommend something like Interstellar but under two hours',
];

const languages = new Intl.DisplayNames(['en'], { type: 'language' });
export function languageName(code) {
  if (!code) return 'Unknown language';
  try { return languages.of(code) || code; } catch { return code; }
}

export const sourceLinks = {
  github: 'https://github.com/ziyankhan-coder/CineSense-Movie-Recommendation',
  portfolio: 'https://ziyankhan.vercel.app',
  tmdb: 'https://www.themoviedb.org/',
};

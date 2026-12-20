export function readStorage(key, fallback, storage = localStorage) {
  try { return JSON.parse(storage.getItem(key)) ?? fallback; }
  catch { return fallback; }
}

export function writeStorage(key, value, storage = localStorage) {
  try { storage.setItem(key, JSON.stringify(value)); }
  catch { /* Browsing remains available when browser storage is blocked. */ }
}

export const guestKeys = {
  watchlist: 'cinesense_watchlist',
  favorites: 'cinesense-v2-favorites',
  preferences: 'cinesense-v2-preferences',
};

import { expect, test } from '@playwright/test';

test('guest searches, explores and saves a film across navigation', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Find your next favorite film.' })).toBeVisible();
  await page.getByRole('button', { name: 'Open movie search' }).click();
  const search = page.getByRole('dialog', { name: 'Search films' });
  await search.getByRole('textbox', { name: 'Movie title' }).fill('Interstelar');
  await search.getByRole('button', { name: 'Search', exact: true }).click();
  await expect(page).toHaveURL(/q=Interstelar/);
  await page.getByRole('link', { name: 'Explore Interstellar' }).first().click();
  await expect(page.getByRole('heading', { name: 'Interstellar', exact: true })).toBeVisible();
  await expect(page.getByText('Christopher Nolan', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Watchlist', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Watchlist', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.goto('/library');
  await expect(page.getByRole('link', { name: 'Explore Interstellar' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('link', { name: 'Explore Interstellar' })).toBeVisible();
  await page.getByRole('button', { name: 'Remove', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Your watchlist is empty.' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Browse films' })).toHaveAttribute('href', '/discover');
});

test('loads the official trailer only after Play trailer is selected and returns focus on close', async ({ page }) => {
  await page.route('https://www.youtube-nocookie.com/**', route => route.fulfill({
    contentType: 'text/html',
    body: '<!doctype html><title>Trailer test frame</title>',
  }));

  await page.goto('/movie/157336');
  await expect(page.getByRole('heading', { name: 'Interstellar', exact: true })).toBeVisible();
  const play = page.getByRole('button', { name: 'Play trailer', exact: true });
  await expect(play).toBeVisible();
  await expect(page.locator('iframe')).toHaveCount(0);

  await play.click();
  const dialog = page.getByRole('dialog', { name: 'Interstellar trailer' });
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('iframe')).toHaveAttribute('src', /^https:\/\/www\.youtube-nocookie\.com\/embed\/.+\?autoplay=1$/);
  await expect(dialog.getByRole('link', { name: 'Open on YouTube' })).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(page.locator('iframe')).toHaveCount(0);
  await expect(play).toBeFocused();
});

test('discovery filters round-trip through the URL and handle empty results', async ({ page }) => {
  await page.goto('/discover');
  await expect(page.getByLabel('Genre').locator('option').filter({ hasText: 'Science Fiction' })).toHaveCount(1);
  await page.getByLabel('Genre').selectOption('Science Fiction');
  await page.getByLabel('Maximum minutes').fill('100');
  await expect(page).toHaveURL(/genre=Science\+Fiction&runtime_max=100/);
  await expect(page.getByLabel('Search movie titles')).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Genre')).toHaveValue('Science Fiction');
  await expect(page.getByLabel('Maximum minutes')).toHaveValue('100');
  await page.getByLabel('Search movie titles').fill('qwxzzq unknown impossible film');
  await expect(page.getByText('No films match. Try a different title or reset a filter.')).toBeVisible();
});

test('Concierge displays grounded results and clears the conversation', async ({ page }) => {
  await page.goto('/ai-concierge');
  await page.getByRole('button', { name: 'Find a Hindi comedy released after 2015' }).click();
  await expect(page.getByText('These films match what I could verify in the catalog.')).toBeVisible();
  await expect(page.locator('.chat-movies article').first()).toBeVisible();
  await expect(page.getByText('Catalog search', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Clear chat' }).click();
  await expect(page.locator('.chat-movies article')).toHaveCount(0);
});

test('creates an account, persists a collection and restores the session', async ({ page }) => {
  const username = `cine-test-${Date.now()}`;
  await page.goto('/login');
  await page.getByRole('button', { name: 'Create an account' }).click();
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Email').fill(`${username}@example.com`);
  await page.getByLabel('Password').fill('CinemaOrbit!380');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('status')).toContainText('Account created.');
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Password').fill('CinemaOrbit!380');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(/\/library/);
  await page.getByRole('button', { name: 'My collections' }).click();
  await page.getByLabel('Collection name').fill('Weekend shortlist');
  await page.getByRole('button', { name: 'Create', exact: true }).click();
  await expect(page.getByRole('button', { name: /Weekend shortlist/ })).toBeVisible();
  await page.goto('/movie/157336');
  await page.getByLabel('Choose a collection').selectOption({ label: 'Weekend shortlist' });
  await page.getByRole('button', { name: 'Add to collection' }).click();
  await expect(page.getByText('Added to collection.', { exact: true })).toBeVisible();
  await page.goto('/library?tab=collections');
  await page.getByRole('button', { name: /Weekend shortlist/ }).click();
  await expect(page.getByRole('link', { name: 'Explore Interstellar' })).toBeVisible();
});

test('guest Cinema DNA choices generate real film recommendations', async ({ page }) => {
  await page.goto('/cinema-dna');
  await page.getByRole('button', { name: 'Science Fiction', exact: true }).click();
  await page.getByRole('button', { name: 'Your taste profile' }).click();
  await page.getByRole('button', { name: 'Save taste profile' }).click();
  await expect(page.getByText('Guest preferences saved in this browser.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Your film recommendations' })).toBeVisible();
  await expect(page.getByText(/Preferred genre: Science Fiction/).first()).toBeVisible();
});

test('catalog outage shows a useful shell and a retry action', async ({ page }) => {
  await page.route('**/api/v1/movies/trending/', route => route.fulfill({ status: 503, json: { detail: 'Catalog temporarily unavailable.' } }));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Find your next favorite film.' })).toBeVisible();
  await expect(page.getByText('Catalog temporarily unavailable.').first()).toBeVisible();
  await page.unroute('**/api/v1/movies/trending/');
  await page.getByRole('button', { name: 'Try again' }).first().click();
  await expect(page.getByText(/Catalog temporarily unavailable/)).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Film picks' })).toBeVisible();
  await expect(page.locator('.carousel .movie-card').first()).toBeVisible();
});

test('mobile title search and project walkthrough work without an account', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const search = page.getByRole('search', { name: 'Find a film' });
  await search.getByRole('searchbox', { name: 'Search for a movie' }).fill('Interstellar');
  await search.getByRole('button', { name: 'Search', exact: true }).click();
  await expect(page).toHaveURL(/\/discover\?q=Interstellar/);
  await expect(page.getByRole('link', { name: 'Explore Interstellar' }).first()).toBeVisible();

  await page.getByRole('button', { name: 'Open navigation' }).click();
  await expect(page.getByRole('navigation', { name: 'Main navigation' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Open navigation' })).toBeFocused();
  await page.getByRole('button', { name: 'Open navigation' }).click();
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Project overview' }).click();
  await expect(page.getByRole('heading', { name: 'How CineSense works.' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await page.getByRole('link', { name: /Explore Interstellar/ }).click();
  await expect(page.getByRole('heading', { name: 'Interstellar', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Play trailer', exact: true })).toBeVisible();
});

for (const width of [320, 390, 768, 850, 1024, 1440]) {
  test(`homepage fits ${width}px and navigation is usable`, async ({ page }) => {
    await page.setViewportSize({ width, height: 860 });
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Find your next favorite film.' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    if (width <= 540) {
      const actions = await page.locator('.hero-copy .actions').boundingBox();
      const featured = await page.locator('.hero-feature').boundingBox();
      expect(featured.y + featured.height).toBeLessThan(actions.y);
    }
    if (width <= 800) await page.getByRole('button', { name: 'Open navigation' }).click();
    await expect(page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Discover' })).toBeVisible();
  });
}

test('featured films and shelf controls update the image, destination and watchlist', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Next featured film' }).click();
  const feature = page.getByRole('group', { name: 'Featured films' });
  await expect(feature.getByRole('link', { name: 'Inception' })).toHaveAttribute('href', '/movie/27205');
  await expect(page.locator('.hero-art img').last()).toHaveAttribute('src', '/art/27205-backdrop.webp');
  await feature.getByRole('button', { name: 'Watchlist for featured film Inception' }).click();
  await page.getByRole('button', { name: 'Previous featured film' }).click();
  await expect(feature.getByRole('button', { name: 'Feature Interstellar' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Hindi cinema', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Browse films' })).toHaveAttribute('href', '/discover?language=hi');
  await expect(page.getByRole('group', { name: 'hindi cinema films' }).getByRole('article').first()).toBeVisible();
  await page.getByRole('button', { name: 'Under 2 hours', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Browse films' })).toHaveAttribute('href', '/discover?runtime_max=119');
  await page.goto('/library');
  await expect(page.getByRole('link', { name: 'Explore Inception' })).toBeVisible();
});

test('movie night picker filters, avoids repeats, saves a guest pick and shuffles the watchlist', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Pick for me' }).click();
  const dialog = page.getByRole('dialog', { name: 'Pick for me' });
  await dialog.getByLabel('Genre').selectOption('Comedy');
  await dialog.getByRole('button', { name: '≤ 2h', exact: true }).click();
  await dialog.getByRole('button', { name: 'Choose a film' }).click();
  const title = dialog.getByRole('heading', { level: 3 });
  const first = await title.innerText();
  await dialog.getByRole('button', { name: 'Pick again' }).click();
  await expect(title).not.toHaveText(first);
  const chosen = await title.innerText();
  await dialog.getByRole('button', { name: 'Watchlist', exact: true }).click();
  await expect(dialog.getByRole('button', { name: 'Saved', exact: true })).toBeVisible();
  expect(await dialog.evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);
  await page.keyboard.press('Escape');
  await page.goto('/library');
  await page.getByRole('button', { name: 'Shuffle watchlist' }).click();
  await dialog.getByRole('button', { name: 'Choose a film' }).click();
  await expect(title).toHaveText(chosen);
  await expect(dialog.getByRole('button', { name: 'Pick again' })).toBeDisabled();
  await dialog.getByRole('link', { name: 'View film' }).click();
  await expect(page.getByRole('heading', { name: chosen, exact: true, level: 1 })).toBeVisible();
});

test('title suggestions, featured details and recommendation comparisons work when the API is down', async ({ page }) => {
  await page.route('**/api/v1/**', route => route.fulfill({ status: 503, json: { detail: 'Server unavailable.' } }));
  await page.goto('/');
  const title = page.getByRole('searchbox', { name: 'Search for a movie' });
  await title.fill('Interstellar');
  await expect(page.getByRole('group', { name: 'Suggested films' })).toBeVisible();
  await title.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/movie\/157336$/);
  await page.getByRole('link', { name: 'See similar films' }).click();
  const why = page.getByRole('button', { name: 'Why this match? The Martian', exact: true });
  await why.click();
  const compare = page.getByRole('dialog', { name: 'Why this match?' });
  await expect(compare.getByText('Shared themes: astronaut, nasa')).toBeVisible();
  await expect(compare.getByText(/Both films together take 5h 10m/)).toBeVisible();
  await compare.getByRole('button', { name: 'Watchlist' }).click();
  await page.keyboard.press('Escape');
  await expect(why).toBeFocused();
  await page.goto('/library');
  await expect(page.getByRole('link', { name: 'Explore The Martian' })).toBeVisible();
});

test('cast and director links lead to shareable catalog filters', async ({ page }) => {
  await page.goto('/movie/157336');
  await page.getByRole('link', { name: 'Christopher Nolan', exact: true }).click();
  await expect(page).toHaveURL(/director=Christopher\+Nolan/);
  await expect(page.getByLabel('Director', { exact: true })).toHaveValue('Christopher Nolan');
  await expect(page.getByRole('link', { name: 'Explore Inception' })).toBeVisible();
  await page.getByLabel('Actor', { exact: true }).fill('Matthew McConaughey');
  await expect(page.getByRole('link', { name: 'Explore Inception' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Explore Interstellar' })).toBeVisible();
});

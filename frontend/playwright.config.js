import { defineConfig, devices } from '@playwright/test';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const database = join(mkdtempSync(join(tmpdir(), 'cinesense-e2e-')), 'test.sqlite3');

export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  workers: 1,
  timeout: 45000,
  expect: { timeout: 10000 },
  use: {
    ...devices['Desktop Chrome'],
    baseURL: 'http://127.0.0.1:5175',
    trace: 'retain-on-failure',
    reducedMotion: 'reduce',
    screenshot: 'only-on-failure',
    ...(process.env.CINESENSE_CHROME ? { launchOptions: { executablePath: process.env.CINESENSE_CHROME } } : {}),
  },
  webServer: [
    {
      command: 'python manage.py migrate --noinput && python manage.py runserver 127.0.0.1:8011 --noreload',
      cwd: '../backend',
      env: {
        DJANGO_DEBUG: 'true', DJANGO_SQLITE_PATH: database, DATABASE_URL: '',
        TMDB_READ_TOKEN: '', GEMINI_API_KEY: '', GOOGLE_CLIENT_ID: '',
        DJANGO_CSRF_TRUSTED_ORIGINS: 'http://127.0.0.1:5175',
      },
      url: 'http://127.0.0.1:8011/api/v1/health/',
      timeout: 45000,
    },
    {
      command: 'npm run dev -- --host 127.0.0.1 --port 5175 --strictPort',
      env: { CINESENSE_DEV_BACKEND: 'http://127.0.0.1:8011', VITE_API_BASE_URL: '', VITE_GOOGLE_CLIENT_ID: '' },
      url: 'http://127.0.0.1:5175',
      timeout: 45000,
    },
  ],
});

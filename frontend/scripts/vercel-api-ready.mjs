import { setTimeout as delay } from 'node:timers/promises';

if (['preview', 'development'].includes(process.env.VERCEL_ENV)) {
  process.exit(0);
}

const apiBase = process.env.VITE_API_BASE_URL?.trim().replace(/\/+$/, '');
if (!apiBase) {
  console.error('Set VITE_API_BASE_URL in Vercel’s Production environment before building CineSense.');
  process.exit(1);
}

const healthUrl = new URL(`${apiBase}/api/v1/health/`);
const maxAttempts = 6;

for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
  try {
    const response = await fetch(healthUrl, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(12000),
    });
    if (response.ok && (await response.json()).status === 'ok') {
      console.log('CineSense 2.0 API is ready. Building the frontend.');
      process.exit(0);
    }
    if (response.status === 404) {
      console.error('The CineSense 2.0 health endpoint returned HTTP 404. Check VITE_API_BASE_URL and the Render deployment.');
      process.exit(1);
    }
    console.warn(`API health check ${attempt}/${maxAttempts}: HTTP ${response.status} without a healthy response.`);
  } catch (error) {
    console.warn(`API health check ${attempt}/${maxAttempts}: ${error.message}`);
  }
  if (attempt < maxAttempts) {
    await delay(3000);
  }
}

console.error('CineSense 2.0 API did not become ready. Check the Render service and redeploy the frontend.');
process.exitCode = 1;

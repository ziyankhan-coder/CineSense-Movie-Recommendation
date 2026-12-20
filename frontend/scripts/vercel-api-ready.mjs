// Vercel uses exit 0 to skip a deployment and exit 1 to continue the build.
if (['preview', 'development'].includes(process.env.VERCEL_ENV)) {
  process.exit(1);
}

const apiBase = process.env.VITE_API_BASE_URL?.trim().replace(/\/+$/, '');
if (!apiBase) {
  console.log('CineSense production deployment skipped because VITE_API_BASE_URL is missing.');
  process.exit(0);
}

try {
  const response = await fetch(`${apiBase}/api/v1/health/`, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(12000),
  });
  if (response.ok && (await response.json()).status === 'ok') {
    console.log('CineSense V2 API is ready. Continue the production build.');
    process.exit(1);
  }
  console.log(`CineSense production deployment skipped because V2 API health returned HTTP ${response.status}.`);
} catch {
  console.log('CineSense production deployment skipped because V2 API health could not be verified.');
}
process.exit(0);

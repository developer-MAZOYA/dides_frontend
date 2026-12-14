import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const api = new URL(process.env.DIDES_API_URL ?? '');
if (api.protocol !== 'https:' || api.username || api.password || api.pathname !== '/' || api.search || api.hash) {
  throw new Error('DIDES_API_URL must be an HTTPS origin, such as https://dides-api.onrender.com');
}

execFileSync('npm', ['run', 'build'], { stdio: 'inherit' });
writeFileSync('dist/dides-frontend/browser/dides-config.js',
  `globalThis.DIDES_CONFIG = ${JSON.stringify({ apiUrl: api.origin })};\n`);

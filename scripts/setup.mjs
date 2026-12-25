// One-time setup. Checks the Node version and creates server/.env with a random JWT secret.
// Safe to run again: it never overwrites an existing .env file.
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const REQUIRED = [22, 22];
const [major, minor] = process.versions.node.split('.').map(Number);

if (major < REQUIRED[0] || (major === REQUIRED[0] && minor < REQUIRED[1])) {
  console.error(`Node ${process.versions.node} is too old. Install Node ${REQUIRED.join('.')} or newer from https://nodejs.org`);
  process.exit(1);
}

const example = fileURLToPath(new URL('../server/.env.example', import.meta.url));
const target = fileURLToPath(new URL('../server/.env', import.meta.url));

if (existsSync(target)) {
  console.log('server/.env already exists, leaving it alone.');
} else {
  const secret = randomBytes(48).toString('hex');
  writeFileSync(target, readFileSync(example, 'utf8').replace(/^JWT_SECRET=.*$/m, `JWT_SECRET=${secret}`));
  console.log('Created server/.env with a new random JWT secret.');
}

console.log('\nNext:\n  1. npm run db    (keep this terminal open)\n  2. npm run dev   (in a second terminal)\n  3. open http://localhost:5173');

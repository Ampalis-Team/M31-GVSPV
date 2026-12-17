// Signs a development JWT with the claims of docs/contracts/api.md, so a service
// can be tried before identity offers the login.
// Usage: node scripts/dev-token.mjs <role> <email> [organizationId]
// JWT_SECRET is read from the environment or, if missing, from the .env at the root.
import { createHmac, randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';

const ROLES = ['manufacturer_admin', 'dealer_admin', 'owner'];
const LIFETIME_SECONDS = 8 * 60 * 60;

const [role, email, organizationId] = process.argv.slice(2);

function fail(message) {
  console.error(message);
  console.error('Usage: node scripts/dev-token.mjs <role> <email> [organizationId]');
  process.exit(1);
}

if (!ROLES.includes(role)) fail(`Role must be one of: ${ROLES.join(', ')}.`);
if (!email) fail('Email is required.');
if (role === 'dealer_admin' && !organizationId) fail('A dealer_admin needs the organizationId of its dealer.');
if (role !== 'dealer_admin' && organizationId) fail('Only a dealer_admin has an organizationId.');

const envFile = new URL('../.env', import.meta.url);
if (!process.env.JWT_SECRET && existsSync(envFile)) process.loadEnvFile(envFile);
const secret = process.env.JWT_SECRET;
if (!secret) fail('JWT_SECRET is not set: add it to .env (see .env.example).');

const base64url = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');

const now = Math.floor(Date.now() / 1000);
const payload = {
  sub: randomUUID(),
  email,
  role,
  ...(organizationId && { organizationId }),
  iat: now,
  exp: now + LIFETIME_SECONDS,
};

const unsigned = `${base64url({ alg: 'HS256', typ: 'JWT' })}.${base64url(payload)}`;
const signature = createHmac('sha256', secret).update(unsigned).digest('base64url');
console.log(`${unsigned}.${signature}`);

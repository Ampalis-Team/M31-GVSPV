import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scryptAsync = promisify(scrypt) as (
  password: string,
  salt: Buffer,
  keylen: number,
) => Promise<Buffer>;

// Stored as "<salt>:<hash>" in hex. scrypt comes with Node.js, so no native
// package such as bcrypt has to be built in the Alpine image.
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await scryptAsync(password, salt, 64);
  return `${salt.toString('hex')}:${hash.toString('hex')}`;
}

export async function verifyPassword(
  password: string,
  stored: string,
): Promise<boolean> {
  const [salt, hash] = stored.split(':');
  const expected = Buffer.from(hash, 'hex');
  const actual = await scryptAsync(
    password,
    Buffer.from(salt, 'hex'),
    expected.length,
  );
  // Constant-time comparison: the response time does not reveal how much of the hash matches.
  return timingSafeEqual(actual, expected);
}

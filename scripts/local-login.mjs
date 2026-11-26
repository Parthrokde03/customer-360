import { randomBytes, pbkdf2Sync } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync, linkSync, unlinkSync } from 'node:fs';
import { resolve } from 'node:path';

export function getLocalLogin() {
  const directory = resolve('.sites-runtime');
  const path = resolve(directory, 'local-login.json');
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  if (!readCredentials(path)) {
    const credentials = {
      email: 'reviewer@customer360.local',
      password: randomBytes(18).toString('base64url'),
    };
    // Publish a fully written credential file, even if dev and demo start together.
    const temporary = resolve(directory, 'local-login-' + randomBytes(8).toString('hex') + '.tmp');
    writeFileSync(temporary, JSON.stringify(credentials, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
    try {
      linkSync(temporary, path);
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
    } finally {
      unlinkSync(temporary);
    }
  }
  const { email, password } = readCredentials(path);
  if (email !== 'reviewer@customer360.local' || typeof password !== 'string' || !password) {
    throw new Error('Invalid local reviewer credentials in ' + path);
  }
  const salt = randomBytes(16).toString('hex');
  const passwordHash = pbkdf2Sync(password, salt, 100000, 32, 'sha256').toString('hex');
  console.log('Local sign-in email and password: ' + path);
  return { email, passwordHash, salt };
}

function readCredentials(path) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

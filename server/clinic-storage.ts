import { DatabaseSync } from 'node:sqlite';
import { homedir } from 'node:os';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import postgres from 'postgres';
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
type DbValue = string | number | null;
type Query = (query: string, values?: DbValue[]) => Promise<Record<string, unknown>[]>;
const retention = 90 * 86400000;
export function privateDatabase(now: () => number) {
  const url = process.env.ATHAR_POSTGRES_URL?.trim();
  const enabled = !!url || !process.env.VERCEL;
  let db: Promise<Query> | undefined;
  async function init() {
    if (!enabled) throw Error('Field storage is not configured');
    let query: Query;
    if (url) {
      const pool = postgres(url, {
        max: 2,
        connect_timeout: 8,
        idle_timeout: 12,
        prepare: false,
        ssl: 'require',
      });
      query = async (text, args = []) => {
        let i = 0;
        return pool.unsafe(
          text.replace(/\?/g, () => '$' + ++i).replace(/\b(publications|results|blueprints)\b/g, 'athar_clinic_$1'),
          args,
        );
      };
    } else {
      const dir = join(homedir(), '.athar-data');
      if (!process.env.ATHAR_CLINIC_DB) mkdirSync(dir, { recursive: true, mode: 0o700 });
      const file = process.env.ATHAR_CLINIC_DB || join(dir, 'clinic.sqlite');
      if (file !== ':memory:' && resolve(file).startsWith(resolve('dist') + '/'))
        throw Error('Private path required');
      const conn = new DatabaseSync(file);
      conn.exec('PRAGMA busy_timeout=3000');
      query = async (text, args = []) => conn.prepare(text).all(...args);
    }
    await query(
      'CREATE TABLE IF NOT EXISTS publications(' +
        (url ? 'rowid BIGSERIAL UNIQUE,' : '') +
        'id TEXT PRIMARY KEY,body TEXT NOT NULL)',
    );
    await query(
      'CREATE TABLE IF NOT EXISTS results(id TEXT PRIMARY KEY, stamp BIGINT NOT NULL, body TEXT NOT NULL, receipt TEXT UNIQUE)',
    );
    await query(
      'CREATE TABLE IF NOT EXISTS blueprints(key TEXT PRIMARY KEY, body TEXT NOT NULL, created BIGINT NOT NULL)',
    );
    return query;
  }
  let lastClean = -Infinity;
  const query: Query = async (text, args = []) => {
    if (!db)
      db = init().catch((e) => {
        db = undefined;
        throw e;
      });
    const execute = await db;
    if (now() - lastClean >= 60000) {
      await execute('DELETE FROM results WHERE stamp < ?', [now() - retention]);
      lastClean = now();
    }
    return execute(text, args);
  };
  return { query, enabled, kind: url ? 'postgres' : enabled ? 'sqlite' : 'practice' };
}

// Encrypted continuation for short-lived instances. Never trust a client-supplied score.
// The browser sees only the current screen and an authenticated, opaque continuation.
function sessionKey(purpose: 'source' | 'continuation') {
  const secret = process.env.SESSION_SECRET?.trim();
  const sourceKey = purpose === 'source' && process.env.ATHAR_SOURCE_KEY?.trim();
  const key = sourceKey || (secret && secret.length >= 16 ? secret : process.env.GEMINI_API_KEY?.trim());
  if (!key || key.length < 16) throw Error('Configure a session secret');
  return createHash('sha256')
    .update('ATHAR/clinic/' + purpose + '/v1\0' + key)
    .digest();
}
export function seal(state: unknown, purpose: 'source' | 'continuation' = 'continuation') {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', sessionKey(purpose), iv);
  const body = Buffer.concat([c.update(JSON.stringify(state), 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]).toString('base64url');
}
export function unseal<T>(
  text: unknown,
  purpose: 'source' | 'continuation' = 'continuation',
): T | undefined {
  if (
    typeof text !== 'string' ||
    text.length > (purpose === 'source' ? 650000 : 180000) ||
    !/^[A-Za-z0-9_-]+$/.test(text)
  )
    return;
  try {
    const input = Buffer.from(text, 'base64url');
    const c = createDecipheriv('aes-256-gcm', sessionKey(purpose), input.subarray(0, 12));
    c.setAuthTag(input.subarray(12, 28));
    return JSON.parse(Buffer.concat([c.update(input.subarray(28)), c.final()]).toString('utf8'));
  } catch {
    return;
  }
}

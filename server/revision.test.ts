import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { once } from 'node:events';
import { clinicRouter } from './clinic.ts';
import { releaseId } from './revision.ts';

test('the public release ID follows the current deploy, even with a stale manual label', () => {
  const sha = '0123456789abcdef0123456789abcdef01234567';
  assert.equal(releaseId({ RENDER_GIT_COMMIT: sha, ATHAR_REVISION: 'old' }, 'local'), sha.slice(0, 12));
  assert.equal(releaseId({ VERCEL_GIT_COMMIT_SHA: sha }, 'local'), sha.slice(0, 12));
  assert.equal(releaseId({ ATHAR_REVISION: 'field-3' }, 'local'), 'field-3');
  assert.equal(releaseId({ ATHAR_REVISION: 'invalid label' }, 'local'), 'local');
});

test('Render status identifies local files and never exposes credentials or service IDs', async () => {
  const prev = process.env;
  process.env = {
    ...prev,
    RENDER_GIT_COMMIT: '000000111111222222',
    RENDER_SERVICE_ID: 'private-id',
    ATHAR_CLINIC_DB: ':memory:',
    GEMINI_API_KEY: 'fixture-only',
  };
  delete process.env.VERCEL;
  delete process.env.ATHAR_POSTGRES_URL;
  const app = express();
  try {
    app.use(
      '/local',
      clinicRouter(async () => ({})),
    );
    process.env.ATHAR_POSTGRES_URL = 'postgres://unused:fixture@localhost/no_connection';
    app.use(
      '/remote',
      clinicRouter(async () => ({})),
    );
    const server = app.listen(0, '127.0.0.1');
    try {
      await once(server, 'listening');
      const addr = server.address();
      assert.ok(addr && typeof addr !== 'string');
      for (const local of [true, false]) {
        const res: Response = await fetch(`http://127.0.0.1:${addr.port}/${local ? 'local' : 'remote'}/status`);
        assert.equal(res.status, 200);
        assert.match(res.headers.get('cache-control') || '', /no-store/);
        assert.deepEqual(await res.json(), {
          configured: true,
          build: 'full',
          revision: '000000111111',
          storage: local ? 'sqlite' : 'postgres',
          renderLocal: local,
        });
      }
    } finally {
      server.close();
    }
  } finally {
    process.env = prev;
  }
});

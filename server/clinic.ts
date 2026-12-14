import { randomBytes, createHash, randomInt } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { mkdirSync } from 'node:fs';
import { Router } from 'express';
import { verifySessionToken, extractBearerToken } from './auth.ts';
import { clinicModel } from './gemini.ts';
import { BadInput, blueprint, clean, evaluator, learnerText, type Generator } from './assessor.ts';
import {
  demo,
  internship,
  delay,
  summarise,
  type Listing,
  type Blueprint,
  type Row,
  type Screen,
} from '../src/clinic/core.ts';
import type { Lang } from '../src/types.ts';

const token = () => randomBytes(28).toString('base64url');
const hash = (v: string) => createHash('sha256').update(v).digest('hex');
const validity = 90 * 86400000;
type Publication = Listing & { book: Blueprint; test: boolean };
type Run = {
  book: Blueprint;
  start: number;
  panel: Screen;
  goal: string;
  minutes: number;
  simple: boolean;
  order: number;
  program: string;
  record: boolean;
  answer: string;
  question: string;
  model: string;
  working?: boolean;
  duplicate?: string;
};
class Stop extends Error {
  constructor(public status: number) {
    super();
  }
}
function check(v: unknown, status = 400): asserts v {
  if (!v) throw new Stop(status);
}
export function configured() {
  const key = process.env.GEMINI_API_KEY?.trim();
  return !!key && key !== 'MY_GEMINI_API_KEY';
}
function location() {
  if (process.env.ATHAR_CLINIC_DB) return process.env.ATHAR_CLINIC_DB;
  const folder = join(homedir(), '.athar-data');
  mkdirSync(folder, { recursive: true, mode: 0o700 });
  return join(folder, 'clinic.sqlite');
}
export function clinicRouter(generate?: Generator, now = Date.now) {
  const router = Router();
  const revision =
    [
      process.env.ATHAR_REVISION,
      process.env.RENDER_GIT_COMMIT,
      process.env.COMMIT_SHA,
      process.env.GITHUB_SHA,
      process.env.RAILWAY_GIT_COMMIT_SHA,
      process.env.VERCEL_GIT_COMMIT_SHA,
    ]
      .find((v) => v && /^[a-zA-Z0-9._-]+$/.test(v))
      ?.slice(0, 12) || 'clinic-v1';
  let conn: DatabaseSync;
  function sql() {
    if (!conn) {
      const file = location();
      if (file !== ':memory:') check(!resolve(file).startsWith(resolve('dist') + '/'));
      conn = new DatabaseSync(file);
      conn.exec(`PRAGMA busy_timeout=3000;
   CREATE TABLE IF NOT EXISTS publications(id TEXT PRIMARY KEY,body TEXT NOT NULL);
   CREATE TABLE IF NOT EXISTS results(id TEXT PRIMARY KEY, stamp INTEGER NOT NULL, body TEXT NOT NULL, receipt TEXT UNIQUE);`);
    }
    conn.prepare('DELETE FROM results WHERE stamp < ?').run(now() - validity);
    return conn;
  }
  const live = new Map<string, Run>();
  const openings = new Map<string, string>();
  function purge() {
    for (const [id, r] of live) if (now() - r.start > 45 * 60000) live.delete(id);
    for (const [key, id] of openings) if (!live.has(id)) openings.delete(key);
  }
  if (!generate)
    setInterval(() => {
      purge();
      if (conn) conn.prepare('DELETE FROM results WHERE stamp < ?').run(now() - validity);
    }, 60000).unref();
  const get = (id: string): Publication | undefined => {
    const row = sql().prepare('SELECT body FROM publications WHERE id=?').get(id);
    return row && JSON.parse(String(row.body));
  };
  const publications = (): Publication[] =>
    sql()
      .prepare('SELECT body FROM publications ORDER BY rowid DESC')
      .all()
      .map((r) => JSON.parse(String(r.body)));
  const put = (id: string, update: (r: Row) => void, receipt?: string | null) => {
    const result = sql().prepare('SELECT body FROM results WHERE id=?').get(id);
    check(result, 404);
    const r: Row = JSON.parse(String(result.body));
    update(r);
    if (receipt === undefined)
      sql().prepare('UPDATE results SET body=? WHERE id=?').run(JSON.stringify(r), id);
    else
      sql().prepare('UPDATE results SET body=?,receipt=? WHERE id=?').run(JSON.stringify(r), receipt, id);
  };
  let concurrent = 0;
  const canGenerate = () => !!generate || configured();
  router.use((_req, res, next) => {
    res.set('Cache-Control', 'private, no-store');
    next();
  });
  router.get('/status', (_req, res) => res.json({ configured: canGenerate(), build: 'full', revision }));
  router.post('/:op', async (req, res) => {
    const op = req.params.op,
      b = req.body || {};
    const team = verifySessionToken(extractBearerToken(req));
    const test = b.test === true;
    const lang: Lang = b.lang === 'en' ? 'en' : 'ar';
    const ai = evaluator(lang, generate);
    const reply = (x: unknown) => {
      res.json(x);
    };
    let counted = false;
    const startOp = Date.now();
    try {
      purge();
      if (test || ['draft', 'approve', 'report', 'brief', 'review'].includes(op)) check(team, 403);
      if (['draft', 'brief', 'step'].includes(op)) {
        check(canGenerate(), 503);
        check(concurrent < 8, 429);
        concurrent++;
        counted = true;
      }
      if (op === 'catalog') {
        return reply(
          publications()
            .filter((x) => x.test === test)
            .map(({ book, test, ...item }) => item),
        );
      }
      if (op === 'draft') return reply(await ai.design(learnerText(b.incident, 4800)));
      if (op === 'approve') {
        check(b.approved === true);
        const book = blueprint(b.book);
        const sourceId = b.sourceId ? clean(b.sourceId, 128) : undefined;
        if (sourceId) check(/^[A-Za-z0-9_-]+$/.test(sourceId));
        const version = hash(JSON.stringify([book, lang, sourceId, test])).slice(0, 16);
        const listing: Listing = { id: 'clinic_' + version, lang, title: book.title, version, sourceId };
        const pub: Publication = { ...listing, book, test };
        sql()
          .prepare('INSERT OR IGNORE INTO publications(id,body) VALUES(?,?)')
          .run(pub.id, JSON.stringify(pub));
        return reply(listing);
      }
      if (op === 'report' || op === 'brief') {
        const group = new Set(
          publications()
            .filter((p) => p.test === test && (!b.id || b.id === p.id))
            .map((p) => p.id),
        );
        const rows: Row[] = sql()
          .prepare('SELECT body FROM results ORDER BY stamp DESC')
          .all()
          .map((r) => JSON.parse(String(r.body)) as Row)
          .filter((r) => group.has(r.program));
        const stats = summarise(rows, now());
        if (op === 'brief') {
          check(stats.pairs >= 5 && stats.top.length && stats.top[0][1] >= 3, 422);
          return reply({
            topic: stats.top[0][0],
            count: stats.top[0][1],
            pairs: stats.pairs,
            ...(await ai.brief(stats.top[0][0])),
          });
        }
        return reply({
          stats,
          queue: rows
            .filter((r) => (r.proof && !r.review) || r.appeal)
            .map(({ id, appeal, proof, review }) => ({ id, appeal, proof, review })),
        });
      }
      if (op === 'review') {
        const id = clean(b.id, 80);
        put(id, (r) => {
          check(get(r.program)?.test === test, 403);
          if (b.action === 'acknowledge') {
            check(r.appeal, 409);
            delete r.appeal;
          } else {
            check(r.proof && !r.review && ['supports', 'unclear'].includes(b.action), 409);
            r.review = b.action;
          }
        });
        return reply({ ok: true });
      }
      if (op === 'follow' || op === 'revoke' || op === 'appeal') {
        const result = sql()
          .prepare('SELECT id,body FROM results WHERE receipt=?')
          .get(hash(clean(b.key, 90)));
        check(result, 404);
        const row: Row = JSON.parse(String(result.body));
        if (op === 'revoke') {
          put(row.id, () => {}, null);
          return reply({ ok: true });
        }
        if (op === 'appeal') {
          check(!row.appeal, 409);
          put(row.id, (r) => {
            r.appeal = learnerText(b.reason, 450);
          });
          return reply({ ok: true });
        }
        check(row.finished, 404);
        if (!b.reply)
          return reply({
            due: row.finished + delay,
            eligible: now() >= row.finished + delay,
            done: !!row.reply,
            title: get(row.program)?.title,
          });
        check(!row.reply && now() >= row.finished + delay, 409);
        check(['yes', 'no'].includes(b.reply));
        put(row.id, (r) => {
          r.reply = b.reply;
          if (b.reply === 'yes' && b.proof && b.share === true) r.proof = learnerText(b.proof, 650);
        });
        return reply({ ok: true });
      }
      if (op === 'begin') {
        check(b.consent === true && [5, 8].includes(b.minutes));
        check(canGenerate(), 503);
        const nonce = clean(b.nonce, 100);
        check(nonce.length >= 24);
        const last = openings.get(nonce);
        if (last && live.has(last)) {
          const current = live.get(last)!;
          check(
            current.program === b.id &&
              current.panel.lang === lang &&
              (!current.program.startsWith('clinic_') || get(current.program)?.test === test),
            409,
          );
          return reply(current.panel);
        }
        const id = clean(b.id, 80);
        const publication = id === demo ? null : get(id);
        if (id !== demo) check(publication && publication.test === test, 404);
        const book = publication?.book || internship(lang);
        const order = randomInt(2);
        const sid = token(),
          start = now();
        const record = !!publication && b.record === true && (!team || test);
        const panel: Screen = {
          sid,
          version: publication?.version || 'internship-1',
          title: book.title,
          stage: 'baseline',
          lang,
          seq: 0,
          sample: !publication,
          recorded: record,
          prompt: book.scenarios[order].task,
        };
        const run: Run = {
          program: id,
          start,
          panel,
          book,
          record,
          goal: learnerText(b.goal, 500),
          minutes: b.minutes,
          order,
          simple: b.simple === true,
          answer: '',
          question: '',
          model: clinicModel(),
        };
        check(live.size < 1200, 429);
        if (record) {
          const row = {
            id: hash(sid),
            program: id,
            created: start,
            model: run.model,
            evaluator: 'v1',
            edition: panel.version,
            order,
          };
          sql()
            .prepare('INSERT INTO results(id,stamp,body) VALUES(?,?,?)')
            .run(row.id, start, JSON.stringify(row));
        }
        live.set(sid, run);
        openings.set(nonce, sid);
        return reply(panel);
      }
      const sid = clean(b.sid, 100);
      const run = live.get(sid);
      check(run, 410);
      if (op === 'end') {
        live.delete(sid);
        return reply({ ok: true });
      }
      check(op === 'step', 404);
      check(!run.working, 409);
      const prior = run.panel;
      const fingerprint = hash(JSON.stringify([b.seq, b.answer]));
      if (prior.seq === b.seq + 1 && run.duplicate === fingerprint) return reply(prior);
      check(prior.seq === b.seq && run.model === clinicModel() && lang === prior.lang, 409);
      check(!['result', 'pending'].includes(prior.stage), 409);
      const a = learnerText(b.answer);
      if (prior.stage === 'challenge') {
        // An exact copy provides no independent sample. Do not score or consume the task.
        const plain = (v: string) =>
          v
            .normalize('NFKC')
            .toLowerCase()
            .replace(/[\p{M}\p{P}\p{Z}\s]/gu, '');
        check(
          ![
            prior.practice,
            prior.first,
            prior.first?.split('\n')[0],
            prior.lesson?.example,
            prior.lesson?.template,
            prior.prompt,
          ].some((v) => v && plain(v) === plain(a)),
          422,
        );
      }
      const { book, order } = run;
      const next = { ...prior, seq: prior.seq + 1 };
      run.working = true;
      try {
        if (prior.stage === 'lesson' || prior.stage === 'feedback') {
          const second = prior.stage === 'feedback';
          const note = await ai.coach(
            prior.prompt,
            a,
            prior.focus!.map((i) => book.criteria[i].two),
            second,
          );
          next.feedback = note.feedback;
          next.practice = a;
          if (note.retryTask) {
            next.stage = 'feedback';
            next.prompt = note.retryTask;
          } else {
            next.stage = 'challenge';
            next.prompt = book.scenarios[1 - order].task;
          }
        } else {
          const first = prior.stage === 'baseline' || prior.stage === 'probe';
          const probing = prior.stage === 'probe' || prior.stage === 'clarify';
          const task = book.scenarios[first ? order : 1 - order].task;
          const answer = probing ? run.answer + '\n' + a : a;
          const question = probing ? '' : await ai.probe(book, task, answer);
          if (question) {
            next.stage = first ? 'probe' : 'clarify';
            next.prompt = question;
            run.answer = a;
            run.question = question;
          } else {
            const result = await ai.judge(book, task, answer, probing ? run.question : '');
            next.criteria = book.criteria;
            if (first) {
              next.before = result;
              next.first = answer;
            } else {
              next.after = result;
              next.last = answer;
            }
            if (result.total === null) {
              next.stage = 'pending';
              next.prompt = '';
            } else if (first) {
              const sorted = [...result.marks].sort((a, b) => a.score! - b.score!);
              const focus =
                result.total === 8
                  ? [sorted[0]]
                  : sorted.filter((m) => m.score! < 2).slice(0, run.minutes === 5 ? 1 : 2);
              const lesson = await ai.lesson(book, answer, focus, run.goal, run.minutes, run.simple);
              next.focus = focus.map((m) => m.criterionId);
              next.lesson = lesson;
              next.prompt = lesson.task;
              next.source = book.source;
              next.exception = book.exception;
              next.stage = 'lesson';
            } else {
              check(prior.before?.total != null);
              next.stage = 'result';
              next.prompt = '';
              next.difference = result.total - prior.before.total;
              if (run.record) {
                const key = token(),
                  end = now();
                check(live.has(sid), 410);
                put(
                  hash(sid),
                  (r) => {
                    check(!r.finished, 409);
                    r.before = prior.before!.total!;
                    r.after = result.total!;
                    r.finished = end;
                    Object.assign(r, {
                      baselineMarks: prior.before!.marks.map((m) => m.score),
                      transferMarks: result.marks.map((m) => m.score),
                    });
                    r.gaps = result.marks
                      .filter((m) => m.score! < 2)
                      .map((m) => book.criteria[m.criterionId].name);
                  },
                  hash(key),
                );
                next.returnKey = key;
                next.due = end + delay;
              }
            }
            run.answer = '';
            run.question = '';
          }
        }
        check(live.has(sid), 410);
        run.panel = next;
        run.duplicate = fingerprint;
        return reply(next);
      } finally {
        run.working = false;
      }
    } catch (e) {
      res
        .status(e instanceof Stop ? e.status : e instanceof BadInput ? 400 : 503)
        .json({ error: 'clinic_unavailable' });
    } finally {
      if (counted) {
        concurrent--;
        if (process.env.ATHAR_TIMINGS === '1')
          console.info('[ATHAR clinic]', op, res.statusCode, Date.now() - startOp, 'ms');
      }
    }
  });
  return router;
}

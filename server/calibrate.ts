import 'dotenv/config';
import { readFileSync } from 'node:fs';
import { internship } from '../src/clinic/core.ts';
import { evaluator } from './assessor.ts';
import { clinicModel } from './gemini.ts';
import type { Lang } from '../src/types.ts';
type Human = (number | null)[];
type Item = { id: string; lang: Lang; answer: string; human: Human | null };
const rows: Item[] = JSON.parse(readFileSync(process.argv[2] || 'server/calibration.json', 'utf8'));
const check = (scores: Item['human']) =>
  Array.isArray(scores) && scores.length === 4 && scores.every((x) => [null, 0, 1, 2].includes(x));
const valid = rows.filter((r) => check(r.human) && ['ar', 'en'].includes(r.lang));
console.log(
  JSON.stringify({
    examples: rows.length,
    independentlyRated: valid.length,
    missing: rows.length - valid.length,
  }),
);
if (process.env.RUN_CLINIC_CALIBRATION === '1' && valid.length) {
  const agree = [0, 0, 0, 0],
    same = [0, 0, 0, 0],
    disagreements = [] as string[];
  for (const item of valid) {
    const book = internship(item.lang),
      ai = evaluator(item.lang);
    const score = async () =>
      (await ai.judge(book, book.scenarios[0].task, item.answer, '')).marks.map((m) =>
        m.needsReview ? null : m.score,
      );
    const one = await score(),
      two = await score();
    one.forEach((m, i) => {
      if (m === item.human![i]) agree[i]++;
      else disagreements.push(item.id + ' / ' + book.criteria[i].name);
      if (m === two[i]) same[i]++;
    });
  }
  const percent = (counts: number[]) => counts.map((n) => Math.round((n * 100) / valid.length));
  console.log(
    JSON.stringify(
      {
        model: clinicModel(),
        count: valid.length,
        agreementPercent: percent(agree),
        repeatabilityPercent: percent(same),
        disagreements,
      },
      null,
      2,
    ),
  );
} else console.log('Live calibration pending. No generation requests made.');

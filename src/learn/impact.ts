import type { LearnerSession } from '../types';
import { evidence } from './model';
export const windowMs = 48 * 60 * 60 * 1000;
export const followId = (id: string) => 'follow_' + id;
export function isFollow(s: LearnerSession) {
  return s.id.startsWith('follow_sess_') && s.category === 'action_plans';
}
export function summary(input: LearnerSession[], now: number) {
  const records = new Map(input.map((s) => [s.id, s]));
  let n = 0,
    gaps = 0,
    fixed = 0,
    left = 0,
    assessed = 0,
    eligible = 0,
    responded = 0,
    applied = 0;
  const topics = new Map<string, number>();
  for (const s of records.values()) {
    if (s.category !== 'assessments') continue;
    const data = evidence(s.identifiedGap);
    if (!data || data.after !== s.score) continue;
    assessed++;
    n += data.n;
    gaps += data.gaps;
    fixed += data.fixed;
    left += data.left.length;
    data.left.forEach((k) => topics.set(k, (topics.get(k) || 0) + 1));
    const response = records.get(followId(s.id));
    if (now < s.createdAt + windowMs) continue;
    eligible++;
    if (
      !response ||
      !isFollow(response) ||
      response.initiativeId !== s.initiativeId ||
      response.createdAt < s.createdAt + windowMs ||
      response.createdAt > now ||
      !['yes', 'no'].includes(response.identifiedGap)
    )
      continue;
    responded++;
    if (response.identifiedGap === 'yes') applied++;
  }
  return {
    assessed,
    n,
    gaps,
    fixed,
    left,
    eligible,
    responded,
    applied,
    top: [...topics].sort((a, b) => b[1] - a[1]).slice(0, 5),
    before: n ? Math.round((100 * (n - gaps)) / n) : null,
    after: n ? Math.round((100 * (n - left)) / n) : null,
    closure: gaps ? Math.round((100 * fixed) / gaps) : null,
  };
}

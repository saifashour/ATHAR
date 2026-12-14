import { resolveBlueprint } from './recovery';
import type { Initiative, Lang } from '../types';

export function Review({
  initiative: i,
  lang,
  checked,
  change,
}: {
  initiative: Initiative;
  lang: Lang;
  checked: boolean;
  change: (next: boolean) => void;
}) {
  const ar = lang === 'ar';
  return (
    <section className="space-y-4 border-t border-emeraldBrand/25 pt-4">
      <h4>
        {ar ? 'مراجعة المهارات والقرارات مع صاحب الخبرة' : 'Review skills and decisions with the contributor'}
      </h4>
      <p dir="auto">{i.experienceContext}</p>
      {(['ar', 'en'] as const).map((l) => {
        const resolved = resolveBlueprint(i, l);
        const p = resolved?.plan;
        return p ? (
          <details key={l} dir={l === 'ar' ? 'rtl' : 'ltr'} lang={l} className="space-y-3">
            <summary>
              {l === 'ar' ? 'العربية' : 'English'} · {p.title}
              {resolved?.origin === 'recovered' &&
                (l === 'ar' ? ' · نسخة استرداد موثّقة' : ' · Verified recovery edition')}
            </summary>
            <p>{p.intro}</p>
            {p.profile.map((q, k) => (
              <div key={k}>
                <b>{q.prompt}</b>
                {q.options.map((o, n) => (
                  <p key={n}>
                    {o.label} · {o.units.map((id) => p.units.find((u) => u.id === id)?.title).join(' / ')}
                  </p>
                ))}
              </div>
            ))}
            {p.units.map((u) => (
              <details key={u.id} className="bg-obsidian rounded-xl p-4 space-y-2">
                <summary>
                  {u.title} · {i.components[u.sourceIndex].title}
                </summary>
                <p>{i.components[u.sourceIndex].contentBody}</p>
                <b>{u.goal}</b>
                {u.cards.map((c, k) => (
                  <p key={k}>
                    {c.title} · {c.text}
                  </p>
                ))}
                {[u.before, u.decision, u.after].map((q, k) => (
                  <div key={k}>
                    <b>{q.prompt}</b>
                    {q.options.map((o, j) => (
                      <p key={j}>
                        {j === q.correct ? (l === 'ar' ? 'الإجابة المعتمدة · ' : 'Key · ') : ''}
                        {o} {k === 1 ? ' — ' + u.feedback[j] : ''}
                      </p>
                    ))}
                  </div>
                ))}
                {u.lab && (
                  <p>
                    {u.lab.label} × {u.lab.factor} = {u.lab.resultLabel} · {u.lab.note}
                  </p>
                )}
                <p>{u.remedy}</p>
                <p>{u.action}</p>
              </details>
            ))}
          </details>
        ) : (
          <p key={l} className="text-amber-200">
            {l.toUpperCase()} ·{' '}
            {ar
              ? 'لم تُحفظ خطة لهذه اللغة. سيُولّد مسار عند الطلب مع توضيح ذلك للمستفيد.'
              : 'No fixed edition. On-demand generation will be labelled for learners.'}
          </p>
        );
      })}
      {i.status === 'pending_review' && (
        <label className="flex gap-3 items-center">
          <input
            type="checkbox"
            checked={checked}
            onChange={(e) => change(e.target.checked)}
            className="size-5"
          />
          {ar
            ? 'راجعت المحتوى والأسئلة المتاحة والإجابات قبل النشر.'
            : 'I reviewed the available content, questions and answer keys.'}
        </label>
      )}
    </section>
  );
}

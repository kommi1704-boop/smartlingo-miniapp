// Interactive "fill the gap" practice built automatically from a theme's facts.
import { useMemo, useState } from 'react';
import { haptic } from '../../lib/telegram';
import { playSfx } from '../../lib/sfx';
import { cx } from '../../lib/utils';
import { Button } from '../ui';

interface Gap { before: string; after: string; answer: string; options: string[]; uz: string }
const fmt = (n: number) => n.toLocaleString('en-US');

/** Blank out the number (or else the longest word) and add two believable wrong answers. */
export function makeGap(en: string, uz: string, i: number, all: string[]): Gap | null {
  const words = en.split(' ');
  let idx = words.findIndex((w) => /^\d/.test(w));
  let answer = '';
  let wrong: string[] = [];
  if (idx >= 0) {
    const m = words[idx].match(/^(\d[\d,]*)(.*)$/);
    if (!m) return null;
    const n = parseInt(m[1].replace(/,/g, ''), 10);
    answer = m[1] + m[2].replace(/[.,:;]$/, '');
    wrong = (n < 10 ? [n * 2, n * 10] : [n * 2, Math.max(1, Math.round(n / 2))]).map((x) => fmt(x) + m[2].replace(/[.,]$/, ''));
  } else {
    const clean = (w: string) => w.replace(/[^\p{L}]/gu, '');
    idx = words.reduce((b, w, k) => (clean(w).length > clean(words[b]).length ? k : b), 0);
    answer = clean(words[idx]);
    if (answer.length < 5) return null;
    const pool = all.flatMap((t) => t.split(' ').filter((w) => !/[’']/.test(w)).map(clean)).filter((w) => w.length >= 5 && w.toLowerCase() !== answer.toLowerCase());
    // similar-length words look like believable alternatives
    wrong = [...new Set(pool)].sort((a, b) => Math.abs(a.length - answer.length) - Math.abs(b.length - answer.length)).slice(0, 2);
    if (wrong.length < 2) return null;
  }
  const tail = words[idx].match(/[^\p{L}\p{N}%]+$/u)?.[0] ?? '';
  const options = [...wrong.slice(0, 2)];
  options.splice((i * 2 + 1) % 3, 0, answer);
  return { before: words.slice(0, idx).join(' '), after: tail + (words.length > idx + 1 ? ' ' : '') + words.slice(idx + 1).join(' '), answer, options, uz };
}

export function FactGaps({ facts, onDone }: { facts: { en: string; uz: string }[]; onDone: (right: number) => void }) {
  const gaps = useMemo(() => facts.map((f, i) => makeGap(f.en, f.uz, i, facts.map((x) => x.en))).filter((g): g is Gap => !!g), [facts]);
  const [k, setK] = useState(0);
  const [pick, setPick] = useState<string | null>(null);
  const [right, setRight] = useState(0);
  if (!gaps.length) { queueMicrotask(() => onDone(0)); return null; }
  const g = gaps[k];
  const choose = (o: string) => {
    if (pick) return;
    setPick(o);
    const ok = o === g.answer;
    if (ok) setRight((r) => r + 1);
    haptic(ok ? 'success' : 'error');
    playSfx(ok ? 'correct' : 'wrong');
  };
  const next = () => (k + 1 >= gaps.length ? onDone(right) : (setK(k + 1), setPick(null)));
  return (
    <div className="mt-4 rounded-3xl border-2 border-violet-300 bg-violet-50 p-4 dark:border-violet-500/40 dark:bg-violet-500/10">
      <p className="text-[13px] font-black">🧩 Bo‘sh joyni to‘ldiring ({k + 1}/{gaps.length})</p>
      <p className="mt-2 text-[16px] font-extrabold leading-snug">
        {g.before} <span className={cx('rounded-lg px-2', pick ? (pick === g.answer ? 'bg-emerald-200 dark:bg-emerald-500/30' : 'bg-rose-200 dark:bg-rose-500/30') : 'bg-white/70 text-transparent dark:bg-white/10')}>{pick ? g.answer : '_____'}</span>{g.after}
      </p>
      <div className="mt-3 grid gap-2">
        {g.options.map((o) => (
          <button key={o} type="button" onClick={() => choose(o)} disabled={!!pick}
            className={cx('rounded-2xl border-2 px-4 py-3 text-left text-[15px] font-bold transition active:scale-[0.99]',
              !pick ? 'border-line bg-surface' : o === g.answer ? 'border-emerald-400 bg-emerald-50 dark:bg-emerald-500/15' : o === pick ? 'border-rose-400 bg-rose-50 dark:bg-rose-500/15' : 'border-line bg-surface opacity-60')}>
            {o}
          </button>
        ))}
      </div>
      {pick && (
        <div className="mt-3">
          <p className="text-[13px] font-semibold text-muted">{pick === g.answer ? 'Barakalla! ' : 'To‘g‘ri javob yuqorida. '}{g.uz}</p>
          <Button className="mt-2" full onClick={next}>{k + 1 >= gaps.length ? 'Tekshiruvga o‘tish' : 'Keyingisi'}</Button>
        </div>
      )}
    </div>
  );
}

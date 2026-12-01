import { useMemo } from 'react';
import type { PersistedState } from '../types';
import { A } from '../lib/router';
import { lastDays, today } from '../lib/dates';
import { streakOf } from '../lib/gamification';
import { Icon, type IconName } from './Icon';
import { fmt } from '../lib/utils';

interface Group {
  key: string;
  label: string;
  route: string;
  icon: IconName;
  color: string;
  kinds: string[];
}
const GROUPS: Group[] = [
  { key: 'grammar', label: 'Grammatika', route: '/grammar', icon: 'bulb', color: '#3b82f6', kinds: ['grammar'] },
  { key: 'reading', label: 'O‘qish', route: '/reading', icon: 'book', color: '#8b5cf6', kinds: ['reading'] },
  { key: 'listening', label: 'Tinglash', route: '/listening', icon: 'headphones', color: '#e0b72e', kinds: ['listening'] },
  { key: 'vocab', label: 'So‘zlar', route: '/vocab', icon: 'cards', color: '#34d399', kinds: ['vocab-quiz', 'matching'] },
];

export interface Insight {
  weekXp: number;
  prevXp: number;
  week: number[];
  activeDays: number;
  rows: { g: Group; acc: number | null; attempts: number }[];
  strongest: { g: Group; acc: number } | null;
  weakest: { g: Group; acc: number } | null;
  tip: { text: string; route: string; cta: string };
}

/** Pure: everything is derived from the student's real activity and quiz history. */
export function computeInsight(s: Pick<PersistedState, 'activity' | 'quizHistory' | 'mistakes'>, t: string = today()): Insight {
  const days = lastDays(14, t);
  const xpOf = (k: string) => s.activity[k]?.xp ?? 0;
  const week = days.slice(7).map(xpOf);
  const weekXp = week.reduce((a, b) => a + b, 0);
  const prevXp = days.slice(0, 7).map(xpOf).reduce((a, b) => a + b, 0);
  const rows = GROUPS.map((g) => {
    const items = s.quizHistory.filter((q) => g.kinds.includes(q.kind) && q.total > 0).slice(-15);
    const total = items.reduce((a, q) => a + q.total, 0);
    const score = items.reduce((a, q) => a + q.score, 0);
    return { g, acc: total ? Math.round((score / total) * 100) : null, attempts: items.length };
  });
  const tried = rows.filter((r): r is { g: Group; acc: number; attempts: number } => r.acc !== null);
  const sorted = [...tried].sort((a, b) => b.acc - a.acc);
  const strongest = sorted[0] ? { g: sorted[0].g, acc: sorted[0].acc } : null;
  const low = sorted[sorted.length - 1];
  const weakest = low && tried.length > 1 && low.acc < 85 ? { g: low.g, acc: low.acc } : null;
  const untried = rows.find((r) => r.acc === null);
  const open = s.mistakes.filter((m) => !m.corrected).length;
  let tip: Insight['tip'];
  if (tried.length === 0) tip = { text: 'Hali test topshirilmagan. Grammatika testi bilan boshlang, shunda tavsiyalar aniqlashadi.', route: '/grammar', cta: 'Grammatikaga o‘tish' };
  else if (weakest) tip = { text: `${weakest.g.label} bo‘yicha aniqligingiz ${weakest.acc}%. Shu bo‘limda bitta qisqa mashq qilsangiz, tez yaxshilanadi.`, route: weakest.g.route, cta: `${weakest.g.label} mashqi` };
  else if (open > 0) tip = { text: `Xatolar daftarida ${open} ta ochiq xato bor. Ularni qayta yechish eng tez o‘sish yo‘li.`, route: '/progress', cta: 'Xatolarni ko‘rish' };
  else if (untried) tip = { text: `${untried.g.label} bo‘yicha hali test topshirmagansiz. Yangi bo‘limni sinab ko‘ring.`, route: untried.g.route, cta: `${untried.g.label} testi` };
  else tip = { text: 'Natijalaringiz barqaror. Bugungi safar bilan seriyani davom ettiring.', route: '/journey', cta: 'Kunlik safar' };
  return { weekXp, prevXp, week, activeDays: week.filter((v) => v > 0).length, rows, strongest, weakest, tip };
}

const tone = (acc: number) => (acc >= 80 ? '#34d399' : acc >= 60 ? '#3b82f6' : '#f59e0b');

export function ProgressInsights({ s }: { s: PersistedState }) {
  const ins = useMemo(() => computeInsight(s), [s.activity, s.quizHistory, s.mistakes]);
  const streak = streakOf(s.activity);
  const max = Math.max(10, ...ins.week);
  const delta = ins.prevXp > 0 ? Math.round(((ins.weekXp - ins.prevXp) / ins.prevXp) * 100) : null;
  return (
    <div className="mt-4 space-y-3">
      <div className="today-card">
        <div className="relative flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-300">Shu hafta</p>
            <p className="sora mt-0.5 text-3xl font-extrabold tnum">{fmt(ins.weekXp)} <span className="text-base font-bold text-slate-300">XP</span></p>
            <p className="mt-0.5 text-xs text-slate-300">
              {delta === null ? 'O‘tgan haftada faollik bo‘lmagan' : delta >= 0 ? `O‘tgan haftadan ${delta}% ko‘p` : `O‘tgan haftadan ${Math.abs(delta)}% kam`}
            </p>
          </div>
          <div className="flex gap-1.5 text-center">
            <div className="glass-tile px-2.5 py-1.5"><div className="text-sm font-black">{ins.activeDays}/7</div><div className="text-[10px] text-slate-300">faol kun</div></div>
            <div className="glass-tile px-2.5 py-1.5"><div className="text-sm font-black">{streak}</div><div className="text-[10px] text-slate-300">seriya</div></div>
          </div>
        </div>
        <div className="relative mt-4 flex h-16 items-end gap-1.5" aria-label="So‘nggi 7 kun XP">
          {ins.week.map((v, i) => (
            <div key={i} className="flex-1 rounded-t-md bg-gradient-to-t from-sky-500 to-emerald-300 transition-all duration-700" style={{ height: `${Math.max(v > 0 ? 8 : 3, (v / max) * 100)}%`, opacity: v > 0 ? 1 : 0.25 }} title={`${v} XP`} />
          ))}
        </div>
      </div>

      <div className="rounded-3xl border border-line bg-surface p-4">
        <h3 className="text-sm font-extrabold">Test aniqligi</h3>
        <div className="mt-3 space-y-3">
          {ins.rows.map(({ g, acc, attempts }) => (
            <div key={g.key} style={{ ['--sk' as string]: acc === null ? '#94a3b8' : tone(acc) }}>
              <div className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-2 font-semibold"><span className="flex h-6 w-6 items-center justify-center rounded-lg text-white" style={{ background: g.color }}><Icon name={g.icon} className="h-3.5 w-3.5" /></span>{g.label}</span>
                <span className="text-xs font-bold text-muted tnum">{acc === null ? 'Hali yo‘q' : `${acc}% · ${attempts} ta test`}</span>
              </div>
              <div className="sk-bar mt-1.5" role="progressbar" aria-valuenow={acc ?? 0} aria-valuemin={0} aria-valuemax={100} aria-label={`${g.label} aniqligi`}><span style={{ width: `${acc ?? 0}%` }} /></div>
            </div>
          ))}
        </div>
        {(ins.strongest || ins.weakest) && (
          <div className="mt-4 grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl bg-emerald-500/10 p-3"><p className="text-[11px] font-bold uppercase text-emerald-600 dark:text-emerald-300">Kuchli tomon</p><p className="mt-0.5 text-sm font-bold">{ins.strongest ? `${ins.strongest.g.label} · ${ins.strongest.acc}%` : '—'}</p></div>
            <div className="rounded-2xl bg-amber-500/10 p-3"><p className="text-[11px] font-bold uppercase text-amber-600 dark:text-amber-300">Yaxshilash kerak</p><p className="mt-0.5 text-sm font-bold">{ins.weakest ? `${ins.weakest.g.label} · ${ins.weakest.acc}%` : 'Hammasi yaxshi'}</p></div>
          </div>
        )}
      </div>

      <div className="flex items-center gap-3 rounded-3xl border border-line bg-surface p-4">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 to-violet-500 text-white"><Icon name="bulb" /></span>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-muted">Natijalaringizga asoslangan tavsiya</p>
          <p className="mt-0.5 text-sm font-semibold leading-snug">{ins.tip.text}</p>
          <A to={ins.tip.route} className="mt-2 inline-flex items-center gap-1 rounded-xl bg-sky-500/15 px-3 py-1.5 text-xs font-bold text-sky-700 dark:text-sky-200">{ins.tip.cta} <Icon name="right" className="h-3.5 w-3.5" /></A>
        </div>
      </div>
    </div>
  );
}

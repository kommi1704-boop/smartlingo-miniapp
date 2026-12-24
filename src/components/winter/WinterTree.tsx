// "Yangi yil archasi": every study day since 1 December hangs one toy; twelve toys light the star.
// Purely a view of the learner's own activity — no coins, XP or server data involved.
import { today } from '../../lib/dates';
import { daysToNewYear, TREE_TOYS, winterStudyDays } from '../../lib/season';
import { useApp } from '../../store/store';
import { cx } from '../../lib/utils';

/** Toy positions inside the 120×140 tree, in the order they are hung (bottom first). */
const TOYS: [number, number, string][] = [
  [34, 108, '#ff6b6b'], [62, 113, '#ffd84d'], [88, 106, '#5ad1ff'],
  [50, 94, '#c79bff'], [76, 90, '#ff9f43'], [40, 80, '#ffd84d'],
  [63, 73, '#ff6b6b'], [80, 70, '#5ad1ff'], [51, 58, '#ff9f43'],
  [70, 52, '#c79bff'], [55, 39, '#5ad1ff'], [63, 29, '#ff6b6b'],
];

export function WinterTree() {
  const s = useApp();
  const studied = winterStudyDays(s.activity);
  const hung = Math.min(TREE_TOYS, studied);
  const full = hung === TREE_TOYS;
  const left = daysToNewYear(today());

  return (
    <section className="winter-tree rise-in mt-4 flex items-center gap-4 rounded-[24px] p-4 text-white" data-testid="winter-tree">
      <svg viewBox="0 0 120 140" className="h-32 w-28 shrink-0" role="img" aria-label={`Archada ${hung} ta o‘yinchoq, jami ${TREE_TOYS} ta`}>
        <rect x="53" y="118" width="14" height="14" rx="2" fill="#7a4a2b" />
        <path d="M60 14 L84 50 H74 L96 86 H84 L108 122 Q60 132 12 122 L36 86 H24 L46 50 H36 Z" fill="#1f8a5b" stroke="#1f8a5b" strokeWidth="4" strokeLinejoin="round" />
        <path d="M60 14 L74 35 q-6 5 -11 0 q-6 6 -12 1 l-5 1 Z M46 50 q8 8 15 2 q7 6 13 -2 M36 86 q11 9 23 2 q12 7 25 -2" fill="#eef7ff" stroke="#eef7ff" strokeWidth="3" strokeLinejoin="round" />
        <ellipse cx="60" cy="133" rx="52" ry="6" fill="#eef7ff" />
        {TOYS.map(([x, y, color], i) =>
          i < hung ? (
            <circle key={i} cx={x} cy={y} r="5.5" fill={color} className="winter-toy" style={{ animationDelay: `${(i % 5) * 0.45}s` }} />
          ) : (
            <circle key={i} cx={x} cy={y} r="4" fill="none" stroke="#ffffff" strokeOpacity="0.4" strokeDasharray="2 2" />
          ),
        )}
        <path d="M60 2 l3.6 7.6 8.4 1 -6.2 5.7 1.7 8.3 -7.5 -4.2 -7.5 4.2 1.7 -8.3 -6.2 -5.7 8.4 -1 Z" fill={full ? '#ffd84d' : '#ffffff33'} className={cx(full && 'winter-toy')} />
      </svg>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-extrabold uppercase tracking-wider text-sky-200">
          {left === null ? 'Qishki archa' : `Yangi yilgacha ${left} kun`}
        </p>
        <p className="mt-0.5 text-base font-black leading-snug">{full ? 'Archa bezandi! 🎉' : 'Archani birga bezaymiz'}</p>
        <p className="mt-1 text-xs font-semibold text-slate-300">
          {full ? `Qishda ${studied} kun o‘qidingiz. Zo‘r natija!` : 'Dekabrdan boshlab har bir o‘qigan kun — bitta yangi o‘yinchoq.'}
        </p>
        <p className="mt-2 inline-block rounded-full bg-white/10 px-3 py-1 text-xs font-extrabold tabular-nums">
          {hung}/{TREE_TOYS} o‘yinchoq
        </p>
      </div>
    </section>
  );
}

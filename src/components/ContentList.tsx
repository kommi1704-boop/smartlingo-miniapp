import { useState } from 'react';
import type { Level } from '../types';
import { LEVELS } from '../types';
import { A } from '../lib/router';
import { Chip, LevelBadge, Pill } from './ui';
import { Icon } from './Icon';
import { cx } from '../lib/utils';

export interface ListItem {
  id: string;
  title: string;
  subtitle?: string;
  level: Level;
  emoji?: string;
  status?: { label: string; tone: 'neutral' | 'green' | 'amber' | 'indigo' };
  done?: boolean;
}

// One accent per skill, shared with the learning hub (src/pages/Learn.tsx).
const ACCENT: Record<string, string> = { grammar: '#3b82f6', reading: '#8b5cf6', listening: '#e0b72e', speaking: '#38bdf8', writing: '#fb923c' };

/** 1-3 dots: up to A2 easy, B1-B2 medium, C1+ hard. */
function difficulty(level: Level): number {
  const i = LEVELS.indexOf(level);
  return i <= 2 ? 1 : i <= 4 ? 2 : 3;
}
const DIFF_LABEL = ['', 'Oson', 'O‘rta', 'Qiyin'];

export function ContentList({ items, base, filter = true }: { items: ListItem[]; base: string; filter?: boolean }) {
  const [level, setLevel] = useState<Level | 'all'>('all');
  const levels = LEVELS.filter((l) => items.some((i) => i.level === l));
  const shown = items.filter((i) => level === 'all' || i.level === level);
  const doneCount = items.filter((i) => i.done).length;
  const pct = items.length ? Math.round((doneCount / items.length) * 100) : 0;
  const nextId = shown.find((i) => !i.done)?.id;
  const accent = ACCENT[base.replace(/^\//, '').split('/')[0] ?? ''] ?? '#3b82f6';

  return (
    <div style={{ ['--sk' as string]: accent }}>
      {items.length > 0 && (
        <div className="mb-3 flex items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between text-sm">
              <span className="font-bold">Bajarilgan darslar</span>
              <span className="text-xs font-extrabold text-muted tnum">{doneCount}/{items.length}</span>
            </div>
            <div className="sk-bar mt-2" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Bajarilgan darslar">
              <span style={{ width: `${Math.max(pct, pct ? 4 : 0)}%` }} />
            </div>
          </div>
        </div>
      )}
      {filter && levels.length > 2 && (
        <div className="no-scrollbar mb-3 flex gap-2 overflow-x-auto pb-1">
          <Chip active={level === 'all'} onClick={() => setLevel('all')}>Barchasi · {items.length}</Chip>
          {levels.map((l) => (
            <Chip key={l} active={level === l} onClick={() => setLevel(l)}>{l} · {items.filter((i) => i.level === l).length}</Chip>
          ))}
        </div>
      )}
      <ul className="grid grid-cols-[minmax(0,1fr)] gap-2.5 lg:grid-cols-[repeat(2,minmax(0,1fr))]">
        {shown.map((i, idx) => {
          const dots = difficulty(i.level);
          const next = i.id === nextId;
          return (
            <li key={i.id} className="pg-pop min-w-0" style={{ animationDelay: `${Math.min(idx, 10) * 35}ms` }}>
              <A
                to={`${base}/${i.id}`}
                className={cx(
                  'lesson-card group flex items-center gap-3.5 rounded-3xl border bg-surface p-3.5 transition active:scale-[0.985]',
                  i.done ? 'border-emerald-400/50' : next ? 'border-[color:var(--sk)]' : 'border-line',
                  next && 'lesson-next',
                )}
              >
                <span className="lesson-art" aria-hidden>
                  <i />
                  <span className={cx('lesson-tile', i.done && 'is-done')}>{i.done ? <Icon name="check" className="h-6 w-6" /> : <span className="text-2xl leading-none">{i.emoji ?? '📘'}</span>}</span>
                </span>
                <div className="min-w-0 flex-1">
                  {next && <p className="text-[10px] font-extrabold uppercase tracking-wider text-[color:var(--sk)]">Keyingi dars</p>}
                  <p className="truncate font-bold leading-tight">{i.title}</p>
                  {i.subtitle && <p className="truncate text-sm text-muted">{i.subtitle}</p>}
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="flex items-center gap-0.5" role="img" aria-label={`Qiyinlik: ${DIFF_LABEL[dots]}`}>
                      {[1, 2, 3].map((d) => <span key={d} className={cx('h-1.5 w-3 rounded-full', d <= dots ? 'bg-[color:var(--sk)]' : 'bg-line')} />)}
                    </span>
                    <span className="text-[11px] font-semibold text-muted">{DIFF_LABEL[dots]}</span>
                    {i.status && <Pill tone={i.status.tone} className="whitespace-nowrap">{i.status.label}</Pill>}
                  </div>
                </div>
                <LevelBadge level={i.level} />
                <Icon name="right" className="h-4 w-4 shrink-0 text-muted transition group-hover:translate-x-0.5" />
              </A>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

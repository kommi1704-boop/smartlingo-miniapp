import type { ReactNode } from 'react';
import { Icon } from './Icon';
import { cx } from '../lib/utils';

/** Progress indicator for a lesson: Read/Listen -> Questions -> Result. `current` is the active step (0-based). */
export function LessonSteps({ steps, current, done, accent }: { steps: string[]; current: number; done?: boolean; accent: string }) {
  return (
    <ol className="lesson-steps mb-3 flex items-center" style={{ ['--sk' as string]: accent }} aria-label="Dars bosqichlari">
      {steps.map((label, i) => {
        const complete = done || i < current;
        const active = !done && i === current;
        return (
          <li key={label} className={cx('flex items-center', i < steps.length - 1 && 'flex-1')} aria-current={active ? 'step' : undefined}>
            <span className={cx('step-dot', complete && 'is-done', active && 'is-active')}>{complete ? <Icon name="check" className="h-3.5 w-3.5" /> : i + 1}</span>
            <span className={cx('ml-1.5 whitespace-nowrap text-xs font-bold', active ? 'text-ink' : 'text-muted')}>{label}</span>
            {i < steps.length - 1 && <span className={cx('step-line mx-2 h-0.5 flex-1 rounded-full', complete && 'is-done')} />}
          </li>
        );
      })}
    </ol>
  );
}

/** Animated audio-wave bars; they only move while `on`. */
export function Wave({ on }: { on: boolean }) {
  return (
    <span className={cx('wave', on && 'is-on')} aria-hidden>
      {Array.from({ length: 18 }, (_, i) => <i key={i} style={{ animationDelay: `${(i % 6) * 0.11}s`, height: `${30 + ((i * 37) % 60)}%` }} />)}
    </span>
  );
}

/** Premium audio player card used by Listening and Reading. Children = speed chips etc. (render on the navy surface). */
export function Player({ playing, onToggle, title, hint, accent, children }: { playing: boolean; onToggle: () => void; title: string; hint: string; accent: string; children?: ReactNode }) {
  return (
    <div className="player-card" style={{ ['--sk' as string]: accent }}>
      <div className="relative flex items-center gap-4">
        <button type="button" onClick={onToggle} className={cx('player-btn', playing && 'is-on')} aria-label={playing ? 'To‘xtatish' : 'Tinglash'} aria-pressed={playing}>
          <Icon name={playing ? 'stop' : 'play'} className="h-7 w-7" />
        </button>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-extrabold">{playing ? 'Eshitilmoqda…' : title}</p>
          <Wave on={playing} />
          <p className="mt-1 truncate text-[11px] text-slate-300">{hint}</p>
        </div>
      </div>
      {children && <div className="relative mt-3 border-t border-white/10 pt-3">{children}</div>}
    </div>
  );
}

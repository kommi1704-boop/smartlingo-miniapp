import { useEffect, useRef, useState, type ReactNode } from 'react';
import { cx } from '../lib/utils';

/** The six core expressions, plus two bonus poses (love, proud) and the older names the app already uses. */
export type Mood =
  | 'happy' | 'excited' | 'confused' | 'think' | 'sleep' | 'celebrate'
  | 'love' | 'proud'
  | 'cheer' | 'wow' | 'sad' | 'wink';

type Pose = 'happy' | 'excited' | 'confused' | 'thinking' | 'sleeping' | 'celebrating' | 'love' | 'cool';

const POSE: Record<Mood, Pose> = {
  happy: 'happy', wink: 'happy',
  excited: 'excited', wow: 'excited',
  confused: 'confused', sad: 'confused',
  think: 'thinking',
  sleep: 'sleeping',
  celebrate: 'celebrating', cheer: 'celebrating',
  love: 'love',
  proud: 'cool',
};

const POSES: Pose[] = ['happy', 'excited', 'confused', 'thinking', 'sleeping', 'celebrating', 'love', 'cool'];
const src = (p: Pose | 'head') => `/lingo/${p}.webp`;

const TAP_MOODS: Mood[] = ['excited', 'love', 'celebrate', 'proud'];
const TAP_EMOJI: Partial<Record<Mood, string>> = { excited: '✨', love: '💙', celebrate: '🎉', proud: '⭐' };

/** Below this size only the head is drawn: the full body is unreadable there. */
const HEAD_ONLY_BELOW = 44;

const reduced = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Fetch every expression once, when the browser is idle, so a mood change never flashes empty. */
let preloaded = false;
function preloadPoses() {
  if (preloaded || typeof window === 'undefined') return;
  preloaded = true;
  const run = () => POSES.forEach((p) => { new window.Image().src = src(p); });
  if ('requestIdleCallback' in window) window.requestIdleCallback(run, { timeout: 4000 });
  else globalThis.setTimeout(run, 1500);
}

/** Lingo's head as a tiny inline icon (replaces the chat-bubble / robot emoji wherever it meant Lingo). */
export function LingoIcon({ size = 20, className }: { size?: number; className?: string }) {
  return <img src={src('head')} alt="" aria-hidden="true" width={size} height={size} draggable={false} className={cx('inline-block shrink-0 select-none align-[-0.25em]', className)} style={{ width: size, height: size }} />;
}

/**
 * "Lingo" — SmartLingo's official mascot: a small floating robot with a white body, a navy LED face,
 * glowing blue ears and a graduation cap. Pre-rendered 3D poses (public/lingo/*.webp) + CSS motion.
 *  • hovers above a glowing ring,
 *  • leans towards your finger / cursor,
 *  • tap it → it squishes, changes expression and pops a little emoji.
 * `animate={false}` makes it fully static; `interactive={false}` keeps the motion but ignores touch.
 */
export function Mascot({
  mood = 'happy',
  size = 96,
  animate = true,
  interactive = true,
  className,
  title,
}: {
  mood?: Mood;
  size?: number;
  animate?: boolean;
  interactive?: boolean;
  className?: string;
  title?: string;
}) {
  const headOnly = size < HEAD_ONLY_BELOW;
  const live = animate && interactive && !headOnly;
  const wrap = useRef<HTMLDivElement>(null);
  const tilt = useRef<HTMLDivElement>(null);
  const [temp, setTemp] = useState<Mood | null>(null);
  const [tapKey, setTapKey] = useState(0);
  const [burst, setBurst] = useState<{ id: number; ch: string } | null>(null);
  const tempTimer = useRef<number | undefined>(undefined);

  const m: Mood = temp ?? mood;
  const pose = POSE[m];
  const asleep = pose === 'sleeping';

  useEffect(preloadPoses, []);

  // lean towards the pointer (rAF-throttled, writes straight to the DOM — no re-render)
  useEffect(() => {
    if (!live || size < 64 || reduced()) return;
    let raf = 0;
    let lx = 0;
    let ly = 0;
    const apply = () => {
      raf = 0;
      const box = wrap.current?.getBoundingClientRect();
      const el = tilt.current;
      if (!box || !el) return;
      const dx = lx - (box.left + box.width / 2);
      const dy = ly - (box.top + box.height / 2);
      const k = Math.min(1, Math.hypot(dx, dy) / 160);
      const ang = Math.atan2(dy, dx);
      el.style.transform = `translate(${(Math.cos(ang) * 3 * k).toFixed(1)}px, ${(Math.sin(ang) * 2 * k).toFixed(1)}px) rotate(${(Math.cos(ang) * 5 * k).toFixed(1)}deg)`;
    };
    const on = (e: PointerEvent) => {
      lx = e.clientX;
      ly = e.clientY;
      if (!raf) raf = requestAnimationFrame(apply);
    };
    window.addEventListener('pointermove', on, { passive: true });
    window.addEventListener('pointerdown', on, { passive: true });
    return () => {
      window.removeEventListener('pointermove', on);
      window.removeEventListener('pointerdown', on);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [live, size]);

  // a new mood from the app wins over a tap reaction that is still showing
  useEffect(() => {
    setTemp(null);
    setBurst(null);
    window.clearTimeout(tempTimer.current);
  }, [mood]);

  useEffect(() => () => window.clearTimeout(tempTimer.current), []);

  const poke = () => {
    if (!live) return;
    const pool = TAP_MOODS.filter((x) => POSE[x] !== pose);
    const next = pool[Math.floor(Math.random() * pool.length)];
    setTemp(next);
    setTapKey((k) => k + 1);
    setBurst({ id: Date.now(), ch: TAP_EMOJI[next] ?? '✨' });
    window.clearTimeout(tempTimer.current);
    tempTimer.current = window.setTimeout(() => {
      setTemp(null);
      setBurst(null);
    }, 1600);
    try {
      navigator.vibrate?.(12);
    } catch {
      /* ignore */
    }
  };

  const fx = animate && !headOnly;

  return (
    <div
      ref={wrap}
      className={cx('lingo relative inline-block shrink-0', live && 'cursor-pointer select-none touch-manipulation', className)}
      style={{ width: size, height: size }}
      role="img"
      aria-label={title ?? 'Lingo maskoti'}
      data-pose={headOnly ? 'head' : pose}
      onPointerDown={live ? poke : undefined}
    >
      {headOnly ? (
        <img src={src('head')} alt="" draggable={false} decoding="async" className="h-full w-full object-contain" />
      ) : (
        <>
          <span className={cx('lingo-ring', fx && !asleep && 'lingo-ring-on')} aria-hidden="true" />
          <div className={cx('relative h-full w-full', fx && (asleep ? 'lingo-breathe' : pose === 'celebrating' || pose === 'excited' ? 'lingo-hop' : 'lingo-hover'))}>
            <div ref={tilt} className="lingo-tilt h-full w-full">
              <img
                key={`${pose}-${tapKey}`}
                src={src(pose)}
                alt=""
                draggable={false}
                decoding="async"
                className={cx('h-full w-full object-contain', fx && (tapKey > 0 ? 'lingo-squish' : 'lingo-swap'))}
              />
            </div>
          </div>
          {asleep && (
            <span className="lingo-fx" aria-hidden="true" style={{ fontSize: size * 0.14 }}>
              <b className={cx('lingo-z', fx && 'lingo-z-on')} style={{ right: '8%', top: '22%' }}>z</b>
              <b className={cx('lingo-z', fx && 'lingo-z-on')} style={{ right: '-2%', top: '8%', fontSize: '1.3em', animationDelay: '0.8s' }}>Z</b>
            </span>
          )}
          {pose === 'confused' && (
            <span className="lingo-fx" aria-hidden="true" style={{ fontSize: size * 0.24 }}>
              <b className={cx('lingo-q', fx && 'lingo-q-on')}>?</b>
            </span>
          )}
          {pose === 'thinking' && fx && (
            <span className="lingo-fx" aria-hidden="true">
              <i className="lingo-dot" style={{ right: '16%', top: '14%', width: '5%', height: '5%' }} />
              <i className="lingo-dot" style={{ right: '7%', top: '7%', width: '7%', height: '7%', animationDelay: '0.25s' }} />
              <i className="lingo-dot" style={{ right: '-4%', top: '-2%', width: '9%', height: '9%', animationDelay: '0.5s' }} />
            </span>
          )}
          {(pose === 'celebrating' || pose === 'excited') && fx && (
            <span className="lingo-fx" aria-hidden="true" style={{ fontSize: size * 0.15 }}>
              <b className="lingo-star" style={{ left: '0%', top: '22%' }}>✦</b>
              <b className="lingo-star" style={{ right: '0%', top: '40%', animationDelay: '0.4s' }}>✦</b>
              <b className="lingo-star" style={{ left: '10%', bottom: '14%', animationDelay: '0.8s' }}>✦</b>
            </span>
          )}
        </>
      )}
      {burst && (
        <span key={burst.id} className="mascot-burst pointer-events-none absolute left-1/2 top-0" style={{ fontSize: Math.max(16, size * 0.24) }} aria-hidden="true">
          {burst.ch}
        </span>
      )}
    </div>
  );
}

/** A small in-lesson reaction: Lingo next to a short piece of feedback. */
export function LingoReaction({ correct, children, size = 56 }: { correct: boolean; children: ReactNode; size?: number }) {
  return (
    <div className="flex items-start gap-2.5">
      <Mascot mood={correct ? 'excited' : 'confused'} size={size} interactive={false} />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

/** Speech bubble that types its text out letter by letter (Lingo talking). */
export function LingoBubble({ text, className, speed = 22 }: { text: string; className?: string; speed?: number }) {
  const [n, setN] = useState(() => (reduced() ? text.length : 0));
  useEffect(() => {
    if (reduced()) {
      setN(text.length);
      return;
    }
    setN(0);
    let i = 0;
    const id = window.setInterval(() => {
      i += 1;
      setN(i);
      if (i >= text.length) window.clearInterval(id);
    }, speed);
    return () => window.clearInterval(id);
  }, [text, speed]);
  return (
    <div className={cx('lingo-bubble relative rounded-2xl rounded-bl-md px-3.5 py-2.5 text-[13px] font-semibold leading-snug', className)} aria-live="polite">
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {text.slice(0, n)}
        {n < text.length && <span className="lingo-caret" />}
      </span>
    </div>
  );
}

/** Soft floating stars / dots used as decoration behind hero cards (purely visual). */
export function Sparkles({ className }: { className?: string }) {
  const items: { l: string; t: string; s: number; d: string; ch: string }[] = [
    { l: '8%', t: '14%', s: 18, d: '0s', ch: '✨' },
    { l: '78%', t: '10%', s: 14, d: '1.2s', ch: '⭐' },
    { l: '90%', t: '56%', s: 16, d: '0.6s', ch: '✨' },
    { l: '66%', t: '82%', s: 12, d: '1.8s', ch: '💫' },
    { l: '4%', t: '70%', s: 12, d: '2.2s', ch: '⭐' },
  ];
  return (
    <div className={cx('pointer-events-none absolute inset-0 overflow-hidden', className)} aria-hidden="true">
      {items.map((it, i) => (
        <span key={i} className="sparkle-float absolute opacity-70" style={{ left: it.l, top: it.t, fontSize: it.s, animationDelay: it.d }}>
          {it.ch}
        </span>
      ))}
    </div>
  );
}

const CONFETTI = ['#f472b6', '#fbbf24', 'var(--c-leaf-sprout)', '#60a5fa', '#a78bfa', '#fb7185'];

/** A one-shot burst of confetti pieces (CSS only). Place inside a relatively positioned box. */
export function Confetti({ count = 26 }: { count?: number }) {
  const pieces = Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * Math.PI * 2 + (i % 3) * 0.3;
    const dist = 90 + ((i * 37) % 70);
    return {
      x: Math.cos(angle) * dist,
      y: Math.sin(angle) * dist - 30,
      r: (i * 53) % 360,
      c: CONFETTI[i % CONFETTI.length],
      d: (i % 6) * 40,
      w: 6 + (i % 3) * 3,
    };
  });
  return (
    <div className="pointer-events-none absolute left-1/2 top-24 h-0 w-0" aria-hidden="true">
      {pieces.map((p, i) => (
        <span
          key={i}
          className="confetti-piece absolute block rounded-sm"
          style={{ background: p.c, width: p.w, height: p.w * 0.55, animationDelay: `${p.d}ms`, ['--cx' as string]: `${p.x}px`, ['--cy' as string]: `${p.y}px`, ['--cr' as string]: `${p.r}deg` }}
        />
      ))}
    </div>
  );
}

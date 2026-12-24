import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react';
import { cx } from '../lib/utils';
import { useWinter } from '../lib/season';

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

const TAP_MOODS: Mood[] = ['happy', 'excited', 'love', 'celebrate', 'proud'];
const TAP_EMOJI: Partial<Record<Mood, string>> = { happy: '✨', excited: '✨', love: '💙', celebrate: '🎉', proud: '⭐' };

/** Below this size only the head is drawn: the full body is unreadable there. */
const HEAD_ONLY_BELOW = 44;
/** Eyes and arm only move from this size up. */
const RIG_FROM = 48;

/** One-off body movements. Idle floating, blinking and looking around run separately. */
export type LingoAction = 'jump' | 'dance' | 'wave' | 'puzzle';

/**
 * Extra layers cut from the sprites so that parts can move on their own.
 * Eye positions are percentages of the sprite box (the pivot of a blink).
 */
const EYES: Partial<Record<Pose, { l: [number, number]; r: [number, number] }>> = {
  happy: { l: [33.4, 33.8], r: [55.3, 38.1] },
  confused: { l: [32.6, 45.8], r: [49.2, 49.9] },
};
const RIG: Partial<Record<Pose, string[]>> = {
  happy: ['happy-base', 'happy-eye-l', 'happy-eye-r', 'happy-eyes-closed'],
  confused: ['confused-base', 'confused-eye-l', 'confused-eye-r'],
  celebrating: ['celebrating-arm', 'celebrating-base'],
};
const file = (name: string) => `/lingo/${name}.webp`;

const reduced = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Follows the OS "reduce motion" setting, including changes while the app is open. */
function useReducedMotion() {
  return useSyncExternalStore(
    (onChange) => {
      const q = window.matchMedia?.('(prefers-reduced-motion: reduce)');
      q?.addEventListener?.('change', onChange);
      return () => q?.removeEventListener?.('change', onChange);
    },
    () => !!reduced(),
    () => false,
  );
}

const loaded = new Set<string>();
const loading = new Map<string, Promise<void>>();
function load(url: string) {
  let p = loading.get(url);
  if (!p) {
    p = new Promise<void>((done) => {
      const img = new window.Image();
      img.onload = () => {
        loaded.add(url);
        done();
      };
      img.onerror = () => {
        loading.delete(url);
        done();
      };
      img.src = url;
    });
    loading.set(url, p);
  }
  return p;
}

/** Layers are only used once all of them have arrived, so a face never shows up without eyes. */
function useLayersReady(pose: Pose, wanted: boolean) {
  const urls = wanted ? RIG[pose]?.map(file) : undefined;
  const ready = !!urls && urls.every((u) => loaded.has(u));
  const [, redraw] = useState(0);
  useEffect(() => {
    if (!urls || ready) return;
    let alive = true;
    Promise.all(urls.map(load)).then(() => alive && redraw((n) => n + 1));
    return () => {
      alive = false;
    };
  }, [pose, wanted, ready]); // eslint-disable-line react-hooks/exhaustive-deps
  return ready;
}

/** Fetch every expression once, when the browser is idle, so a mood change never flashes empty. */
let preloaded = false;
function preloadPoses() {
  if (preloaded || typeof window === 'undefined') return;
  preloaded = true;
  const run = () => {
    POSES.forEach((p) => void load(src(p)));
    Object.values(RIG).forEach((names) => names?.forEach((n) => void load(file(n))));
  };
  if ('requestIdleCallback' in window) window.requestIdleCallback(run, { timeout: 4000 });
  else globalThis.setTimeout(run, 1500);
}

/** The welcome wave happens once per app open. */
let greeted = false;

const between = (min: number, max: number) => min + Math.random() * (max - min);

/** Lingo's head as a tiny inline icon (replaces the chat-bubble / robot emoji wherever it meant Lingo). */
export function LingoIcon({ size = 20, className }: { size?: number; className?: string }) {
  return <img src={src('head')} alt="" aria-hidden="true" width={size} height={size} draggable={false} className={cx('inline-block shrink-0 select-none align-[-0.25em]', className)} style={{ width: size, height: size }} />;
}

/** The picture for one expression: a single sprite, or its layers when parts of it can move. */
function Face({ pose, layered, squint }: { pose: Pose; layered: boolean; squint: boolean }) {
  const winter = useWinter();
  const img = (name: string, className?: string, style?: CSSProperties) => (
    <img src={file(name)} alt="" draggable={false} decoding="async" className={cx('lingo-layer', className)} style={style} />
  );
  // winter: a layer of snow on the graduation cap, cut to each pose's outline
  const snow = winter && img(`snow-${pose}`);
  if (!layered) return (
    <>
      {img(pose)}
      {snow}
    </>
  );
  if (pose === 'celebrating') {
    return (
      <>
        {img('celebrating-arm', 'lingo-arm')}
        {img('celebrating-base')}
        {snow}
      </>
    );
  }
  const eyes = EYES[pose]!;
  return (
    <>
      {img(`${pose}-base`)}
      {(['l', 'r'] as const).map((side) => (
        <span key={side} className={cx('lingo-gaze', squint && 'opacity-0')}>
          {img(`${pose}-eye-${side}`, 'lingo-eye', { transformOrigin: `${eyes[side][0]}% ${eyes[side][1]}%` })}
        </span>
      ))}
      {pose === 'happy' && img('happy-eyes-closed', cx('lingo-squint', !squint && 'opacity-0'))}
      {snow}
    </>
  );
}

/**
 * "Lingo" — SmartLingo's official mascot: a small floating robot with a white body, a navy LED face,
 * glowing blue ears and a graduation cap. Pre-rendered 3D poses (public/lingo/*.webp) + CSS motion.
 *  • floats above a glowing ring, blinks and looks around,
 *  • turns towards your finger / cursor,
 *  • jumps when happy, dances after achievements, waves hello when the app opens,
 *  • tap it → it changes expression and pops a little emoji.
 * `animate={false}` makes it fully static; `interactive={false}` keeps the motion but ignores touch.
 * `greet` waves once per app open; `action` plays one movement when it appears.
 * With "reduce motion" on, only the original still sprites are shown.
 */
export function Mascot({
  mood = 'happy',
  size = 96,
  animate = true,
  interactive = true,
  className,
  title,
  greet = false,
  action,
}: {
  mood?: Mood;
  size?: number;
  animate?: boolean;
  interactive?: boolean;
  className?: string;
  title?: string;
  greet?: boolean;
  action?: LingoAction;
}) {
  const calm = useReducedMotion();
  const headOnly = size < HEAD_ONLY_BELOW;
  const fx = animate && !headOnly && !calm;
  const rig = fx && size >= RIG_FROM;
  const live = animate && interactive && !headOnly;
  const wrap = useRef<HTMLDivElement>(null);
  const onScreen = useRef(true);
  const pointerAt = useRef(0);
  const [temp, setTemp] = useState<Mood | null>(null);
  const [burst, setBurst] = useState<{ id: number; ch: string } | null>(null);
  const [act, setAct] = useState<LingoAction | null>(null);
  const [ghost, setGhost] = useState<Pose | null>(null);
  const tempTimer = useRef<number | undefined>(undefined);
  const lastPose = useRef<Pose | null>(null);
  const lastShown = useRef<Pose | null>(null);
  const settling = useRef(false);
  const [phase] = useState(() => -between(0, 4).toFixed(2));

  const m: Mood = temp ?? mood;
  const pose = POSE[m];
  // while waving, borrow the pose with the raised arm
  const shown: Pose = act === 'wave' ? 'celebrating' : pose;
  const asleep = shown === 'sleeping';
  const layered = useLayersReady(shown, rig);

  const play = useCallback((next: LingoAction) => {
    setAct(null);
    window.requestAnimationFrame(() => setAct(next));
  }, []);

  useEffect(preloadPoses, []);

  // cross-fade from the previous expression
  useLayoutEffect(() => {
    const prev = lastShown.current;
    lastShown.current = shown;
    if (prev && prev !== shown && fx) setGhost(prev);
  }, [shown, fx]);

  // the right movement for each new expression
  useEffect(() => {
    const prev = lastPose.current;
    lastPose.current = pose;
    if (!fx || prev === pose) return;
    // going back to the resting mood after a tap is not a new event
    if (settling.current) {
      settling.current = false;
      return;
    }
    const first = prev === null;
    if (first && greet && !greeted) return;
    if (first && action) play(action);
    else if (pose === 'celebrating') play('dance');
    else if (pose === 'excited') play('jump');
    else if (pose === 'confused') play('puzzle');
    else if (!first && prev !== 'excited' && prev !== 'celebrating' && prev !== 'sleeping' && (pose === 'happy' || pose === 'love' || pose === 'cool')) play('jump');
    else setAct(null);
  }, [pose, fx, greet, action, play]);

  // welcome wave: waits until Lingo can actually be seen (not behind a dialog or scrolled away)
  useEffect(() => {
    if (!greet || !rig || greeted) return;
    let timer: number | undefined;
    let alive = true;
    const attempt = () => {
      if (!alive || greeted) return;
      if (document.hidden || !onScreen.current || document.querySelector('[role="dialog"]')) {
        timer = window.setTimeout(attempt, 600);
        return;
      }
      greeted = true;
      play('wave');
    };
    Promise.all((RIG.celebrating ?? []).map((n) => load(file(n)))).then(() => {
      if (alive) timer = window.setTimeout(attempt, 450);
    });
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [greet, rig, play]);

  // pause everything when off screen or the app is in the background
  useEffect(() => {
    const el = wrap.current;
    if (!fx || !el) return;
    let seen = true;
    const update = () => {
      onScreen.current = seen;
      el.classList.toggle('lingo-paused', !seen || document.hidden);
    };
    const io =
      'IntersectionObserver' in window
        ? new IntersectionObserver(([e]) => {
            seen = e.isIntersecting;
            update();
          })
        : null;
    io?.observe(el);
    document.addEventListener('visibilitychange', update);
    return () => {
      io?.disconnect();
      document.removeEventListener('visibilitychange', update);
    };
  }, [fx]);

  /** Point eyes and head: -1…1 on both axes. Written straight to CSS variables (no re-render). */
  const look = useCallback((x: number, y: number) => {
    wrap.current?.style.setProperty('--gx', x.toFixed(2));
    wrap.current?.style.setProperty('--gy', y.toFixed(2));
  }, []);

  // natural blinking and glancing around, at irregular intervals
  useEffect(() => {
    if (!rig || asleep) {
      look(0, 0);
      return;
    }
    const timers = new Set<number>();
    const later = (ms: number, fn: () => void) => {
      const id = window.setTimeout(() => {
        timers.delete(id);
        fn();
      }, ms);
      timers.add(id);
    };
    const idle = () => !document.hidden && onScreen.current;
    const shut = (on: boolean) => wrap.current?.classList.toggle('lingo-blink', on);
    const once = () => {
      shut(true);
      later(130, () => shut(false));
    };
    const blink = () => {
      if (idle()) {
        once();
        if (Math.random() < 0.15) later(300, once);
      }
      later(between(2400, 5600), blink);
    };
    const glance = () => {
      if (idle() && Date.now() - pointerAt.current > 2500) {
        const side = Math.random() < 0.5 ? -1 : 1;
        look(side * between(0.55, 1), between(-0.4, 0.3));
        if (Math.random() < 0.35) {
          later(1100, () => look(-side * between(0.5, 0.9), between(-0.3, 0.3)));
          later(2300, () => look(0, 0));
        } else {
          later(between(1100, 1900), () => look(0, 0));
        }
      }
      later(between(5000, 10000), glance);
    };
    later(between(1200, 2800), blink);
    later(between(3000, 6000), glance);
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      shut(false);
    };
  }, [rig, asleep, look]);

  // turn towards the pointer (rAF-throttled), then drift back to centre
  useEffect(() => {
    if (!rig || !interactive || asleep || size < 64) return;
    let raf = 0;
    let back = 0;
    let lx = 0;
    let ly = 0;
    const apply = () => {
      raf = 0;
      const box = wrap.current?.getBoundingClientRect();
      if (!box || !onScreen.current) return;
      const dx = lx - (box.left + box.width / 2);
      const dy = ly - (box.top + box.height / 2);
      const k = Math.min(1, Math.hypot(dx, dy) / 160);
      const ang = Math.atan2(dy, dx);
      look(Math.cos(ang) * k, Math.sin(ang) * k);
    };
    const on = (e: PointerEvent) => {
      lx = e.clientX;
      ly = e.clientY;
      pointerAt.current = Date.now();
      window.clearTimeout(back);
      back = window.setTimeout(() => look(0, 0), 1800);
      if (!raf) raf = requestAnimationFrame(apply);
    };
    window.addEventListener('pointermove', on, { passive: true });
    window.addEventListener('pointerdown', on, { passive: true });
    return () => {
      window.removeEventListener('pointermove', on);
      window.removeEventListener('pointerdown', on);
      window.clearTimeout(back);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [rig, interactive, asleep, size, look]);

  // a new mood from the app wins over a tap reaction that is still showing
  useEffect(() => {
    settling.current = false;
    setTemp(null);
    setBurst(null);
    window.clearTimeout(tempTimer.current);
  }, [mood]);

  useEffect(() => () => window.clearTimeout(tempTimer.current), []);

  const poke = () => {
    if (!live) return;
    const pool = TAP_MOODS.filter((x) => POSE[x] !== pose);
    const next = pool[Math.floor(Math.random() * pool.length)];
    settling.current = false;
    setTemp(next);
    setBurst({ id: Date.now(), ch: TAP_EMOJI[next] ?? '✨' });
    window.clearTimeout(tempTimer.current);
    tempTimer.current = window.setTimeout(
      () => {
        settling.current = POSE[next] !== POSE[mood];
        setTemp(null);
        setBurst(null);
      },
      next === 'celebrate' ? 2700 : 1600,
    );
    try {
      navigator.vibrate?.(12);
    } catch {
      /* ignore */
    }
  };

  const busy = act === 'jump' || act === 'dance';
  const style = { width: size, height: size, '--lingo-phase': `${phase}s` } as CSSProperties;

  return (
    <div
      ref={wrap}
      className={cx('lingo relative inline-block shrink-0', fx && act && `lingo-is-${act}`, live && 'cursor-pointer select-none touch-manipulation', className)}
      style={style}
      role="img"
      aria-label={title ?? 'Lingo maskoti'}
      data-pose={headOnly ? 'head' : shown}
      data-action={act ?? undefined}
      onPointerDown={live ? poke : undefined}
    >
      {headOnly ? (
        <img src={src('head')} alt="" draggable={false} decoding="async" className="h-full w-full object-contain" />
      ) : (
        <>
          <span className={cx('lingo-ring', fx && !asleep && 'lingo-ring-on')} aria-hidden="true" />
          <div className={cx('relative h-full w-full', fx && (asleep ? 'lingo-breathe' : shown === 'thinking' ? 'lingo-ponder' : 'lingo-hover'))}>
            <div
              className={cx('relative h-full w-full', fx && act && `lingo-act-${act}`)}
              onAnimationEnd={(e) => {
                if (e.target === e.currentTarget) setAct(null);
              }}
            >
              <div className="lingo-tilt relative h-full w-full">
                {ghost && fx && (
                  <div key={`out-${ghost}`} className="lingo-out" onAnimationEnd={(e) => e.target === e.currentTarget && setGhost(null)}>
                    <Face pose={ghost} layered={false} squint={false} />
                  </div>
                )}
                <div key={shown} className={cx('lingo-face', fx && 'lingo-in')}>
                  <Face pose={shown} layered={layered} squint={busy} />
                </div>
              </div>
            </div>
          </div>
          {asleep && (
            <span className="lingo-fx" aria-hidden="true" style={{ fontSize: size * 0.14 }}>
              <b className={cx('lingo-z', fx && 'lingo-z-on')} style={{ right: '8%', top: '22%' }}>z</b>
              <b className={cx('lingo-z', fx && 'lingo-z-on')} style={{ right: '-2%', top: '8%', fontSize: '1.3em', animationDelay: '0.8s' }}>Z</b>
            </span>
          )}
          {shown === 'confused' && (
            <span className="lingo-fx" aria-hidden="true" style={{ fontSize: size * 0.24 }}>
              <b className={cx('lingo-q', fx && 'lingo-q-on')}>?</b>
            </span>
          )}
          {shown === 'thinking' && fx && (
            <span className="lingo-fx" aria-hidden="true">
              <i className="lingo-dot" style={{ right: '16%', top: '14%', width: '5%', height: '5%' }} />
              <i className="lingo-dot" style={{ right: '7%', top: '7%', width: '7%', height: '7%', animationDelay: '0.25s' }} />
              <i className="lingo-dot" style={{ right: '-4%', top: '-2%', width: '9%', height: '9%', animationDelay: '0.5s' }} />
            </span>
          )}
          {busy && fx && (
            <span className="lingo-fx" aria-hidden="true" style={{ fontSize: size * 0.15 }}>
              <b className="lingo-star" style={{ left: '0%', top: '22%' }}>✦</b>
              <b className="lingo-star" style={{ right: '0%', top: '40%', animationDelay: '0.25s' }}>✦</b>
              <b className="lingo-star" style={{ left: '10%', bottom: '14%', animationDelay: '0.5s' }}>✦</b>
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

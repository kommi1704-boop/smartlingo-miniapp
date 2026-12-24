// Falling snow on one full-screen canvas. Never catches taps, stops while the app is hidden,
// and is not drawn at all when the device asks for reduced motion.
import { useEffect, useRef } from 'react';

interface Flake {
  x: number;
  y: number;
  r: number;
  speed: number;
  sway: number;
  phase: number;
}

/** A soft dot (and a six-arm crystal for the big ones), drawn once and then only stamped. */
function sprite(color: string, crystal: boolean): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  g.translate(32, 32);
  if (crystal) {
    g.strokeStyle = color;
    g.lineWidth = 4;
    g.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      g.rotate(Math.PI / 3);
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(0, -28);
      g.moveTo(0, -16);
      g.lineTo(-8, -24);
      g.moveTo(0, -16);
      g.lineTo(8, -24);
      g.stroke();
    }
  } else {
    const fill = g.createRadialGradient(0, 0, 0, 0, 0, 30);
    fill.addColorStop(0, color);
    fill.addColorStop(0.55, color);
    fill.addColorStop(1, 'transparent');
    g.fillStyle = fill;
    g.fillRect(-32, -32, 64, 64);
  }
  return c;
}

export function Snowfall() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const g = canvas?.getContext('2d');
    if (!canvas || !g) return;
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    // white snow disappears on a light page, so light mode gets blue-grey flakes
    const art = {
      dark: [sprite('#ffffff', false), sprite('#e4f0ff', true)],
      light: [sprite('#8dbbe8', false), sprite('#6fa8e0', true)],
    };
    let w = 0;
    let h = 0;
    let flakes: Flake[] = [];
    let raf = 0;
    let last = 0;

    const make = (y: number): Flake => {
      const big = Math.random() < 0.14;
      const r = big ? 5 + Math.random() * 3 : 1.4 + Math.random() * 2.2;
      return { x: Math.random() * w, y, r, speed: 14 + r * 7, sway: 6 + Math.random() * 16, phase: Math.random() * 6.28 };
    };
    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.min(90, Math.round((w * h) / 7500));
      flakes = Array.from({ length: count }, () => make(Math.random() * h));
    };
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (now - last < 32) return; // ~30 fps is plenty for drifting snow and saves battery
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const set = document.documentElement.classList.contains('dark') ? art.dark : art.light;
      g.clearRect(0, 0, w, h);
      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        f.y += f.speed * dt;
        f.phase += dt * 0.9;
        if (f.y > h + 10) flakes[i] = make(-10);
        const x = f.x + Math.sin(f.phase) * f.sway;
        g.globalAlpha = f.r > 4 ? 0.45 : 0.65;
        g.drawImage(set[f.r > 4 ? 1 : 0], x - f.r, f.y - f.r, f.r * 2, f.r * 2);
      }
    };
    const run = () => {
      cancelAnimationFrame(raf);
      g.clearRect(0, 0, w, h);
      if (document.hidden || still?.matches) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };

    resize();
    run();
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', run);
    still?.addEventListener?.('change', run);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', run);
      still?.removeEventListener?.('change', run);
    };
  }, []);

  return <canvas ref={ref} aria-hidden="true" data-testid="snowfall" className="pointer-events-none fixed inset-0 z-[45] h-full w-full" />;
}

// First-run guided tour: Lingo flies from page to page and spotlights each section.
import { useEffect, useState } from 'react';
import { useApp } from '../store/store';
import { updateSettings } from '../store/actions';
import { haptic } from '../lib/telegram';
import { navigate } from '../lib/router';
import { APP_VERSION } from '../lib/version';
import { Mascot, type Mood } from './Mascot';
import { Button } from './ui';

const NAV = '[aria-label="Pastki menyu"], [aria-label="Asosiy menyu"]';
const HEAD = 'main h1, main h2, main';
const STEPS: [path: string, target: string, mood: Mood, title: string, text: string][] = [
  ['/', '', 'wow', 'Salom, men Lingoman!', 'Hozir butun ilovani birga aylanib chiqamiz.'],
  ['/', NAV, 'wink', 'Asosiy menyu', 'Istalgan bo‘limga shu yerdan o‘tasiz.'],
  ['/journey', HEAD, 'happy', 'Kunlik safari', 'Har kuni shundan boshlang: kashfiyot, so‘z va mini-o‘yin.'],
  ['/vocab', HEAD, 'think', 'So‘zlar', 'Yangi so‘zlarni shu yerda o‘rganib, takrorlaysiz.'],
  ['/tutor', HEAD, 'love', 'AI ustoz', 'Menga savol bering yoki ingliz tilida suhbatlashing.'],
  ['/games', HEAD, 'cheer', 'O‘yinlar', 'O‘ynab mashq qiling va Coin yig‘ing.'],
  ['/battle', HEAD, 'wow', 'Janglar', 'Do‘stingiz bilan bellashib, reytingingizni oshiring.'],
  ['/championship', HEAD, 'proud', 'Haftalik chempionat', 'Top-3 ga Coin va XP, 1-o‘ringa chempion ramkasi ham beriladi.'],
  ['/shop', HEAD, 'happy', 'Do‘kon', 'Coinlaringizni avatar va ramkalarga almashtiring.'],
  ['/', '', 'cheer', 'Tayyorsiz!', 'Birinchi safaringizni boshlaymiz.'],
];

export function IntroTour() {
  const active = useApp().settings.introDone === false;
  const [step, setStep] = useState(0);
  const [box, setBox] = useState<DOMRect | null>(null);
  const [path, target, mood, title, text] = STEPS[step];

  useEffect(() => {
    if (!active) return;
    setBox(null);
    navigate(path, { replace: true });
    let el: Element | null = null;
    const measure = () => {
      // first visible match, in selector priority order
      el = target.split(', ').flatMap((q) => [...document.querySelectorAll(q)]).find((e) => e.getClientRects().length > 0) ?? null;
      setBox(el ? el.getBoundingClientRect() : null);
    };
    const scroll = () => el && setBox(el.getBoundingClientRect());
    // pages load lazily and animate in, so measure more than once
    const timers = target ? [150, 500, 1100].map((ms) => window.setTimeout(measure, ms)) : [];
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', scroll, true);
    return () => {
      timers.forEach(clearTimeout);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', scroll, true);
    };
  }, [active, path, target]);

  if (!active) return null;
  const last = step === STEPS.length - 1;
  const h = box ? Math.min(box.height, 200) : 0;
  const low = box ? box.top > window.innerHeight / 2 : false; // card goes opposite the target
  const finish = () => {
    haptic('success');
    updateSettings({ introDone: true, seenVersion: APP_VERSION });
    setStep(0);
    navigate('/', { replace: true });
  };

  return (
    <div className="fixed inset-0 z-[85]" role="dialog" aria-modal="true" aria-label="Tanishuv">
      {box ? (
        <div
          className="pointer-events-none absolute rounded-2xl ring-4 ring-white transition-all duration-500 motion-reduce:transition-none"
          style={{ top: box.top - 6, left: box.left - 6, width: box.width + 12, height: h + 12, boxShadow: '0 0 0 9999px rgba(8,8,30,.68)' }}
        />
      ) : (
        <div className="absolute inset-0 bg-black/70" />
      )}
      <div
        className="absolute left-1/2 w-[min(92vw,24rem)] -translate-x-1/2 transition-all duration-700 motion-reduce:transition-none"
        style={{ top: !box ? '28%' : low ? '8%' : Math.min(box.top + h + 20, window.innerHeight - 330) }}
      >
        {/* Lingo swings side to side on every step: that is the "flight" */}
        <div className="w-fit transition-transform duration-700 motion-reduce:transition-none" style={{ transform: `translateX(${step % 2 ? 'min(62vw, 16rem)' : '0px'}) rotate(${step % 2 ? 8 : -8}deg)` }}>
          <Mascot mood={mood} size={96} />
        </div>
        <div className="rounded-3xl bg-surface p-5 shadow-2xl" aria-live="polite">
          <h2 className="text-lg font-black">{title}</h2>
          <p className="mt-1 text-sm font-semibold text-muted">{text}</p>
          <div className="mt-4 flex gap-2">
            {step > 0 && <Button variant="secondary" onClick={() => setStep(step - 1)}>Orqaga</Button>}
            <Button className="flex-1" onClick={() => { haptic('light'); if (last) finish(); else setStep(step + 1); }}>
              {last ? 'Boshlash' : `Keyingisi (${step + 1}/${STEPS.length})`}
            </Button>
          </div>
          {!last && <button type="button" className="mt-3 w-full text-xs font-bold text-muted" onClick={finish}>O‘tkazib yuborish</button>}
        </div>
      </div>
    </div>
  );
}

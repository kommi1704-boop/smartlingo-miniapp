import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { LingoIcon, Mascot } from '../components/Mascot';
import { navigate } from '../lib/router';
import { WebLogin } from '../components/WebLogin';
import { hasSession, isTelegram, openExternal } from '../lib/telegram';
import { BOT_USERNAME, botLoginLink, startBotLogin } from '../lib/webSession';
import { useApp } from '../store/store';
import { Modal } from '../components/ui';
import { VOCAB } from '../data/vocab';
import { GRAMMAR } from '../data/grammar';

const HeroPlanet = lazy(() => import('../components/HeroPlanet'));

/** 3D planet failing (no WebGL, old device) must never break the page: fall back to the CSS planet. */
class Safe extends Component<{ children: ReactNode; fallback: ReactNode }, { bad: boolean }> {
  state = { bad: false };
  static getDerivedStateFromError() {
    return { bad: true };
  }
  render() {
    return this.state.bad ? this.props.fallback : this.props.children;
  }
}

const CssPlanet = () => (
  <div className="relative flex h-full w-full items-center justify-center">
    <div className="lp-planet lp-float h-56 w-56 rounded-full sm:h-72 sm:w-72" />
    <div className="absolute h-[19rem] w-[19rem] rotate-[-18deg] rounded-full border border-amber-200/40 sm:h-[23rem] sm:w-[23rem]" style={{ transform: 'rotateX(72deg)' }} />
    {['A', 'Aa', 'ABC', 'Hi'].map((c, i) => (
      <span key={c} className="lp-float sora absolute rounded-xl bg-white/10 px-3 py-2 text-sm font-bold backdrop-blur" style={{ left: `${12 + i * 22}%`, top: `${14 + ((i * 37) % 60)}%`, animationDelay: `${i * 0.7}s` }}>{c}</span>
    ))}
  </div>
);

function useReveal() {
  useEffect(() => {
    const els = document.querySelectorAll('.lp-reveal');
    // threshold 0 (not 0.12): a tall element on a small phone screen may never reach
    // a 12% intersection ratio, leaving the section stuck invisible forever.
    const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && (e.target.classList.add('in'), io.unobserve(e.target))), { threshold: 0, rootMargin: '0px 0px -8% 0px' });
    els.forEach((el) => io.observe(el));
    // Safety net: content must NEVER stay hidden (slow phones / IO hiccups).
    const t = window.setTimeout(() => els.forEach((el) => el.classList.add('in')), 2500);
    return () => {
      io.disconnect();
      window.clearTimeout(t);
    };
  }, []);
}

function Tilt({ className = '', children }: { className?: string; children: ReactNode }) {
  return (
    <div
      className={`lp-card ${className}`}
      onMouseMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        e.currentTarget.style.setProperty('--ry', `${((e.clientX - r.left) / r.width - 0.5) * 12}deg`);
        e.currentTarget.style.setProperty('--rx', `${-((e.clientY - r.top) / r.height - 0.5) * 12}deg`);
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.setProperty('--rx', '0deg');
        e.currentTarget.style.setProperty('--ry', '0deg');
      }}
    >
      {children}
    </div>
  );
}

const SKILLS = [
  { g: 'Aa', t: 'Reading', d: 'Matnlarni tushunish, yangi so‘zlarni kontekstda o‘rganish.', c: 'from-sky-400 to-blue-600' },
  { g: '♫', t: 'Listening', d: 'Talaffuz va tabiiy nutqni quloq bilan ilg‘ash.', c: 'from-violet-400 to-purple-600' },
  { g: '✎', t: 'Writing', d: 'Qisqa yozuvlardan insho darajasigacha, AI fikr-mulohaza bilan.', c: 'from-emerald-400 to-green-600' },
  { g: '◉', t: 'Speaking', d: 'Ovoz bilan mashq qiling, javoblaringizni baholang.', c: 'from-amber-300 to-orange-500' },
];
const CHAT = [
  ['me', 'Present Perfect ni oddiy tushuntirib ber'],
  ['ai', 'Qulay: “I have finished” — ish hozir ham muhim. Vaqt aytilmaydi, natija muhim.'],
  ['me', 'Misol yozib ko‘ring'],
  ['ai', 'She has visited London twice. ✓ Endi o‘zingiz bitta gap tuzing!'],
] as const;
const STEPS = ['Daraja testi', 'Shaxsiy reja', 'Kundalik mashq', 'Haftalik chempionat', 'B1 darajasi'];
const GAME = [['XP', '12 480', 'text-sky-300'], ['Coin', '860', 'text-amber-300'], ['Streak', '27 kun', 'text-emerald-300'], ['Yutuqlar', '14/40', 'text-violet-300']];

export function Landing() {
  const s = useApp();
  const [loginOpen, setLoginOpen] = useState(false);
  const [autoWait, setAutoWait] = useState(false);
  const [botToken, setBotToken] = useState<string | null>(null);
  const [msgs, setMsgs] = useState(1);
  const [step, setStep] = useState(1);
  useReveal();
  useEffect(() => {
    const a = setInterval(() => setMsgs((m) => (m >= CHAT.length ? 1 : m + 1)), 2200);
    const b = setInterval(() => setStep((x) => (x >= STEPS.length - 1 ? 0 : x + 1)), 1800);
    return () => (clearInterval(a), clearInterval(b));
  }, []);
  const canLogin = !isTelegram() && !hasSession(); // plain browser, no signed session yet

  // Pre-create the one-time bot-login token so the "Start Learning" click can jump
  // straight to Telegram (a real user gesture opens the tab; popup blockers never
  // stop a synchronously opened link). TTL is 10 min — refresh well before that.
  useEffect(() => {
    if (!canLogin || !BOT_USERNAME) return;
    let stop = false;
    const prepare = () => {
      startBotLogin()
        .then((t) => !stop && setBotToken(t))
        .catch(() => {
          /* offline / server not configured: the modal button retries on demand */
        });
    };
    prepare();
    const iv = window.setInterval(prepare, 4 * 60 * 1000);
    return () => {
      stop = true;
      window.clearInterval(iv);
    };
  }, [canLogin]);

  const start = () => {
    if (s.profile) {
      navigate('/');
      return;
    }
    // A brand-new learner in a plain browser has no signed session: cloud sync never
    // runs, so their results stay local-only (no database row, no rating, no leaderboard).
    // Route them through the Telegram bot first — the bot deep-link (wl_) links this
    // browser automatically on /start, and learning continues on any device afterwards.
    if (canLogin) {
      setAutoWait(true);
      setLoginOpen(true); // keeps polling; signs the browser in the moment the bot confirms
      if (BOT_USERNAME && botToken) openExternal(botLoginLink(botToken));
      return;
    }
    navigate('/onboarding'); // inside Telegram, or a browser that is already signed in
  };
  const explore = () => document.getElementById('explore')?.scrollIntoView({ behavior: 'smooth' });
  const btn = 'lp-btn rounded-full px-7 py-3.5 text-sm font-bold';
  return (
    <div className="lp min-h-dvh overflow-x-hidden">
      <header className="fixed inset-x-0 top-0 z-40 border-b border-white/10 bg-[#070b1a]/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3">
          <span className="sora text-lg font-extrabold tracking-tight">Smart<span className="text-emerald-300">Lingo</span> AI</span>
          {s.profile ? (
            <button className={`${btn} border border-white/20 !py-2`} onClick={() => navigate('/')}>Ilovaga qaytish</button>
          ) : (
            canLogin && <button className={`${btn} border border-white/20 !py-2`} onClick={() => setLoginOpen(true)}>Kirish</button>
          )}
        </div>
      </header>

      {/* HERO */}
      <section className="relative overflow-hidden pt-24">
        <div className="pointer-events-none absolute -left-32 top-10 h-96 w-96 rounded-full bg-blue-600/25 blur-[110px]" />
        <div className="pointer-events-none absolute -right-24 top-40 h-96 w-96 rounded-full bg-violet-600/25 blur-[110px]" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-4 px-5 pb-20 md:grid-cols-2 md:pb-28">
          <div className="min-w-0 text-center md:text-left">
            <p className="mx-auto mb-5 w-fit rounded-full border border-emerald-300/30 bg-emerald-300/10 px-3 py-1 text-xs font-semibold text-emerald-200 md:mx-0">AI bilan ingliz tili · 8–17 yosh</p>
            <h1 className="sora text-[clamp(30px,9.5vw,60px)] font-extrabold uppercase leading-[1.05] tracking-tight">
              Learn English.<br /><span className="lp-grad">Unlock your universe.</span>
            </h1>
            <p className="mx-auto mt-5 max-w-md text-base text-slate-300 md:mx-0">Darajangizni aniqlang, AI tutor bilan mashq qiling va har kuni yangi dunyo oching.</p>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row md:justify-start">
              <button className={`${btn} bg-gradient-to-r from-emerald-400 to-sky-400 text-slate-900 shadow-[0_0_40px_#34d39955]`} onClick={start}>{s.profile ? 'Continue Learning' : 'Start Learning'} →</button>
              <button className={`${btn} border border-white/25 hover:bg-white/10`} onClick={explore}>Explore SmartLingo</button>
            </div>
            <p className="mt-4 text-xs text-slate-400">{canLogin ? 'Ilova Telegram orqali boshlanadi — so‘ngra istalgan qurilmada davom etasiz · bepul' : 'Ro‘yxatdan o‘tish shart emas · bepul demo'}</p>
          </div>
          <div className="relative h-[340px] w-full min-w-0 sm:h-[460px]">
            <Safe fallback={<CssPlanet />}>
              <Suspense fallback={<CssPlanet />}><HeroPlanet /></Suspense>
            </Safe>
            <Mascot mood="happy" action="wave" size={132} className="!absolute bottom-0 left-0 z-10 sm:!h-48 sm:!w-48" title="Lingo — SmartLingo maskoti" />
          </div>
        </div>
        <div className="mx-auto grid max-w-3xl grid-cols-3 gap-px overflow-hidden rounded-2xl border border-white/10 bg-white/10 text-center">
          {[[`${VOCAB.length}`, 'so‘z'], [`${GRAMMAR.length}`, 'grammatika darsi'], ['7', 'CEFR darajasi']].map(([n, l]) => (
            <div key={l} className="bg-[#0b1230] py-4"><div className="sora text-2xl font-extrabold text-sky-300">{n}</div><div className="text-xs text-slate-400">{l}</div></div>
          ))}
        </div>
      </section>

      {/* SKILLS (light) */}
      <section id="explore" className="mt-24 rounded-t-[2.5rem] bg-[#f3f6ff] px-5 py-20 text-slate-900">
        <div className="mx-auto max-w-6xl">
          <h2 className="lp-reveal sora text-center text-3xl font-extrabold tracking-tight sm:text-4xl">To‘rt ko‘nikma. <span className="text-blue-600">Bitta koinot.</span></h2>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {SKILLS.map((k, i) => (
              <div key={k.t} className="lp-reveal" style={{ transitionDelay: `${i * 90}ms` }}>
                <Tilt className="h-full rounded-3xl bg-white p-6 shadow-xl shadow-blue-900/10">
                  <div className="relative mb-5 h-28" style={{ transform: 'translateZ(40px)' }}>
                    <div className={`absolute left-4 top-6 h-20 w-20 rotate-12 rounded-2xl bg-gradient-to-br ${k.c} opacity-30`} />
                    <div className={`absolute left-8 top-3 h-20 w-20 -rotate-6 rounded-2xl bg-gradient-to-br ${k.c} opacity-60`} />
                    <div className={`sora lp-float absolute left-12 top-0 flex h-20 w-20 items-center justify-center rounded-2xl bg-gradient-to-br ${k.c} text-3xl font-extrabold text-white shadow-lg`}>{k.g}</div>
                  </div>
                  <h3 className="sora text-lg font-bold">{k.t}</h3>
                  <p className="mt-1 text-sm text-slate-600">{k.d}</p>
                </Tilt>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* AI TUTOR (dark) */}
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-24 md:grid-cols-2">
        <div className="lp-reveal">
          <p className="text-xs font-bold uppercase tracking-widest text-violet-300">AI Tutor</p>
          <h2 className="sora mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">Har savolga <span className="lp-grad">o‘zbekcha</span> javob beradigan ustoz</h2>
          <p className="mt-3 text-slate-300">Grammatikani tushuntiradi, xatolaringizni tuzatadi va darajangizga mos misollar keltiradi — 24/7.</p>
        </div>
        <div className="lp-reveal rounded-3xl border border-white/10 bg-white/[0.04] p-4 shadow-[0_0_60px_#8b5cf633] backdrop-blur">
          <div className="mb-3 flex items-center gap-2 text-xs text-slate-400"><LingoIcon size={28} /> <span className="h-2 w-2 rounded-full bg-emerald-400" style={{ animation: 'lp-glow 1.6s infinite' }} /> Lingo · SmartLingo Tutor · online</div>
          <div className="min-h-[15rem] space-y-2.5">
            {CHAT.slice(0, msgs).map(([w, t], i) => (
              <div key={`${i}-${msgs > i}`} className={`lp-pop max-w-[85%] rounded-2xl px-4 py-2.5 text-sm ${w === 'me' ? 'ml-auto bg-blue-600' : 'bg-white/10'}`}>{t}</div>
            ))}
          </div>
        </div>
      </section>

      {/* JOURNEY */}
      <section className="mx-auto max-w-6xl px-5 pb-24">
        <h2 className="lp-reveal sora text-center text-3xl font-extrabold tracking-tight sm:text-4xl">Sizning <span className="lp-grad">shaxsiy yo‘lingiz</span></h2>
        <div className="lp-reveal relative mt-12">
          <div className="absolute left-0 right-0 top-5 hidden h-1 rounded bg-white/10 md:block"><div className="h-full rounded bg-gradient-to-r from-emerald-400 to-sky-400 transition-all duration-700" style={{ width: `${(step / (STEPS.length - 1)) * 100}%` }} /></div>
          <ol className="relative grid gap-5 md:grid-cols-5">
            {STEPS.map((t, i) => (
              <li key={t} className="flex items-center gap-4 md:flex-col md:text-center">
                <span className={`sora flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-extrabold transition-all duration-500 ${i <= step ? 'scale-110 bg-gradient-to-br from-emerald-400 to-sky-400 text-slate-900 shadow-[0_0_24px_#34d39988]' : 'bg-[#16204a] text-slate-400'}`}>{i + 1}</span>
                <span className={`text-sm font-semibold ${i <= step ? 'text-white' : 'text-slate-500'}`}>{t}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* GAMIFICATION (light) */}
      <section className="bg-[#f3f6ff] px-5 py-20 text-slate-900">
        <div className="mx-auto max-w-6xl">
          <h2 className="lp-reveal sora text-center text-3xl font-extrabold tracking-tight sm:text-4xl">O‘rganish — <span className="text-emerald-600">o‘yindek.</span></h2>
          <div className="mt-10 grid grid-cols-2 gap-4 lg:grid-cols-4">
            {GAME.map(([l, v], i) => (
              <div key={l} className="lp-reveal rounded-3xl bg-[#0b1230] p-5 text-white shadow-xl" style={{ transitionDelay: `${i * 80}ms` }}>
                <div className="text-xs text-slate-400">{l}</div>
                <div className={`sora mt-1 text-2xl font-extrabold ${GAME[i]![2]}`}>{v}</div>
              </div>
            ))}
          </div>
          <p className="lp-reveal mx-auto mt-6 max-w-xl text-center text-sm text-slate-600">Kundalik seriya, yutuqlar va haftalik chempionat — har kuni qaytish uchun sabab.</p>
        </div>
      </section>

      {/* DASHBOARD PREVIEW */}
      <section className="mx-auto max-w-5xl px-5 py-24">
        <h2 className="lp-reveal sora text-center text-3xl font-extrabold tracking-tight sm:text-4xl">Hammasi <span className="lp-grad">bir panelda</span></h2>
        <div className="lp-reveal mt-10 rounded-[2rem] border border-white/10 bg-gradient-to-b from-white/[0.08] to-white/[0.02] p-3 shadow-[0_30px_120px_#3b82f633]">
          <div className="rounded-3xl bg-[#0b1230] p-5">
            <div className="flex items-center justify-between"><div><div className="text-xs text-slate-400">Xush kelibsiz</div><div className="sora text-lg font-bold">Bugungi reja</div></div><div className="rounded-full bg-emerald-400/15 px-3 py-1 text-xs font-bold text-emerald-300">🔥 27 kun</div></div>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {[['Lug‘at', 72, 'bg-sky-400'], ['Grammatika', 48, 'bg-violet-400'], ['Speaking', 30, 'bg-emerald-400']].map(([n, p, c]) => (
                <div key={n as string} className="rounded-2xl bg-white/5 p-4"><div className="text-sm font-semibold">{n}</div><div className="mt-3 h-2 rounded-full bg-white/10"><div className={`h-full rounded-full ${c}`} style={{ width: `${p}%` }} /></div><div className="mt-1 text-xs text-slate-400">{p}%</div></div>
              ))}
            </div>
            <div className="mt-4 flex h-24 items-end gap-2 rounded-2xl bg-white/5 p-4">{[30, 55, 40, 75, 60, 90, 70].map((h, i) => <div key={i} className="flex-1 rounded-t bg-gradient-to-t from-blue-600 to-sky-300" style={{ height: `${h}%` }} />)}</div>
          </div>
        </div>
      </section>

      {/* FINAL CTA + FOOTER */}
      <section className="px-5 pb-20">
        <div className="lp-reveal relative mx-auto max-w-4xl overflow-hidden rounded-[2rem] border border-white/10 bg-gradient-to-br from-blue-700/40 via-violet-700/30 to-emerald-600/30 p-6 text-center sm:p-10">
          <h2 className="sora text-3xl font-extrabold tracking-tight sm:text-4xl">Koinotingizni bugun oching</h2>
          <p className="mt-2 text-slate-300">5 daqiqalik test — va shaxsiy rejangiz tayyor.</p>
          <button className={`${btn} mt-6 bg-white text-slate-900`} onClick={start}>{s.profile ? 'Continue Learning' : 'Start Learning'} →</button>
        </div>
      </section>
      <footer className="border-t border-white/10 px-5 py-8 text-center text-xs text-slate-500">
        <div className="sora text-sm font-bold text-slate-300">SmartLingo AI</div>
        <p className="mt-1">Your personal English-learning companion · Demo versiya · CEFR darajasi taxminiy baho.</p>
      </footer>

      <Modal
        open={loginOpen}
        onClose={() => {
          setLoginOpen(false);
          setAutoWait(false);
        }}
        title={autoWait ? 'Telegramda boshlash' : 'Kirish'}
      >
        {loginOpen && <WebLogin compact initialToken={autoWait ? botToken : null} autoWait={autoWait} />}
      </Modal>
    </div>
  );
}

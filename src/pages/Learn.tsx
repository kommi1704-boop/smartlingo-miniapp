// Learning hub — one place for every study tool ("O‘rganish" tab).
// All content numbers are derived from the REAL data arrays, so newly added
// material (reading/listening/…) is reflected here automatically.
import { LingoIcon } from '../components/Mascot';
import { useMemo } from 'react';
import { A } from '../lib/router';
import { useApp } from '../store/store';
import { buildPlan, planSummary } from '../lib/plan';
import { PageHeader, Section } from '../components/ui';
import { Icon, type IconName } from '../components/Icon';
import { VOCAB } from '../data/vocab';
import { GRAMMAR } from '../data/grammar';
import { READING } from '../data/reading';
import { LISTENING } from '../data/listening';
import { SPEAKING } from '../data/speaking';
import { WRITING } from '../data/writing';
import { RESOURCES } from '../data/resources';
import { GAMES } from '../lib/games';

interface SkillTile {
  path: string;
  label: string;
  desc: string;
  icon: IconName;
  emoji: string;
  done: number;
  total: number;
  tile: string;
}

export function Learn() {
  const s = useApp();
  const plan = useMemo(() => buildPlan(s), [s]);
  const sum = planSummary(plan);
  const next = plan.find((i) => !i.done);

  const completed = (kind: string) => Object.entries(s.lessons).filter(([k, v]) => k.startsWith(`${kind}:`) && v.completed).length;
  const learned = Object.values(s.vocab).filter((v) => v.status === 'learned').length;
  const writingDone = new Set(s.writing.map((w) => w.promptId)).size;

  const skills: SkillTile[] = [
    { path: '/vocab', label: 'So‘z boyligi', desc: 'Kartochkalar va takrorlash', icon: 'cards', emoji: '🃏', done: learned, total: VOCAB.length, tile: 'tile-green' },
    { path: '/grammar', label: 'Grammatika', desc: 'Qoida + test savollari', icon: 'bulb', emoji: '🧩', done: completed('grammar'), total: GRAMMAR.length, tile: 'tile-blue' },
    { path: '/reading', label: 'O‘qish', desc: 'Matn va savollar', icon: 'book', emoji: '📖', done: completed('reading'), total: READING.length, tile: 'tile-purple' },
    { path: '/listening', label: 'Tinglash', desc: 'Audio + transkript', icon: 'headphones', emoji: '🎧', done: completed('listening'), total: LISTENING.length, tile: 'tile-yellow' },
    { path: '/speaking', label: 'Gaplashish', desc: 'AI tekshiradigan topshiriqlar', icon: 'mic', emoji: '🗣️', done: Object.keys(s.speakingDone).length, total: SPEAKING.length, tile: 'tile-coral' },
    { path: '/writing', label: 'Yozish', desc: 'Insholar va tekshiruv', icon: 'pen', emoji: '✍️', done: writingDone, total: WRITING.length, tile: 'tile-sky' },
  ];

  const tools: { path: string; label: string; desc: string; icon: IconName; emoji: string }[] = [
    { path: '/games', label: 'O‘yinlar', desc: `${GAMES.length} ta o‘yin + kunlik challenge`, icon: 'game', emoji: '🎮' },
    { path: '/battle', label: 'Do‘stona jang', desc: 'Raqibga qarshi reyting uchun', icon: 'swords', emoji: '⚔️' },
    { path: '/journey', label: 'Kunlik safari', desc: 'AI sessiya · bitta tugma', icon: 'calendar', emoji: '🚀' },
    { path: '/roadmap', label: 'Yo‘l xaritasi', desc: 'Bosqichma-bosqich reja', icon: 'map', emoji: '🗺️' },
    { path: '/tutor', label: 'Lingo (AI)', desc: 'Erkin suhbat mashqi', icon: 'chat', emoji: '🤖' },
    { path: '/resources', label: 'Resurslar', desc: `${RESOURCES.length} ta tanlangan manba`, icon: 'globe', emoji: '🌍' },
  ];

  const accent: Record<string, string> = { '/vocab': '#34d399', '/grammar': '#3b82f6', '/reading': '#8b5cf6', '/listening': '#e0b72e', '/speaking': '#38bdf8', '/writing': '#fb923c' };
  const lvl = s.profile?.estimatedLevel;

  return (
    <div>
      <PageHeader emo="grad" tone="green" title="O‘quv markazi" subtitle={lvl ? `Sizning darajangiz: ${lvl} · barcha ko‘nikmalar bir joyda` : 'Barcha ko‘nikmalar va vositalar bir joyda'} />

      {/* Today's journey: the main visual focus */}
      <A to="/journey" className="today-card rise-in flex items-center gap-3 transition active:scale-[0.98]">
        <span className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/12 backdrop-blur"><Icon name="calendar" className="h-6 w-6" /></span>
        <span className="relative min-w-0 flex-1">
          <span className="block text-[11px] font-extrabold uppercase tracking-wider text-emerald-300">Bugungi safari · {sum.pct}%</span>
          <span className="block truncate text-base font-black">{next ? next.title : 'Barcha mashqlar bajarildi'}</span>
          <span className="block truncate text-xs text-slate-300">{next ? 'Davom ettirish uchun bosing' : 'Barakalla! Xohlasangiz o‘yin yoki jang bilan yakunlang'}</span>
          <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-white/15" role="progressbar" aria-valuenow={sum.pct} aria-valuemin={0} aria-valuemax={100} aria-label="Kunlik reja progressi">
            <span className="block h-full rounded-full bg-gradient-to-r from-emerald-300 to-sky-300 transition-all duration-700" style={{ width: `${sum.pct}%` }} />
          </span>
        </span>
        <Icon name="right" className="relative h-5 w-5 shrink-0 text-white/80" />
      </A>

      {/* Skills with live counts */}
      <Section title="Ko‘nikmalar">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          {skills.map((sk, i) => {
            const pct = sk.total ? Math.min(100, Math.round((sk.done / sk.total) * 100)) : 0;
            return (
              <A key={sk.path} to={sk.path} className="sk-card pg-pop" style={{ ['--sk' as string]: accent[sk.path], animationDelay: `${i * 50}ms` }}>
                <div className="flex items-start justify-between">
                  <span className="sk-art" aria-hidden><i /><i /><span className="sk-ico"><Icon name={sk.icon} className="h-6 w-6" /></span></span>
                  <span className="relative rounded-full border border-line bg-surface2 px-2 py-0.5 text-[11px] font-extrabold tnum">{sk.done}/{sk.total}</span>
                </div>
                <span className="relative mt-auto text-base font-black leading-tight">{sk.label}</span>
                <span className="relative mb-2.5 truncate text-[11px] font-semibold text-muted">{sk.desc}</span>
                <span className="sk-bar relative" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${sk.label} progressi`}><span style={{ width: `${Math.max(pct, pct ? 4 : 0)}%` }} /></span>
              </A>
            );
          })}
        </div>
      </Section>

      {/* Tools & games */}
      <Section title="Vositalar va o‘yinlar">
        <div className="grid gap-2.5 sm:grid-cols-2">
          {tools.map((t) => (
            <A key={t.path} to={t.path} className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-3 transition hover:-translate-y-0.5 hover:border-accent/40 active:scale-[0.98]">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500/20 to-violet-500/20 text-sky-400">{t.path === '/tutor' ? <LingoIcon size={34} /> : <Icon name={t.icon} className="h-5 w-5" />}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-bold">{t.label}</span>
                <span className="block truncate text-xs text-muted">{t.desc}</span>
              </span>
              <Icon name="right" className="h-4 w-4 shrink-0 text-muted" />
            </A>
          ))}
        </div>
      </Section>
    </div>
  );
}

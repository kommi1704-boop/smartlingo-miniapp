import { useEffect, useRef, useState } from 'react';
import { Mascot } from '../components/Mascot';
import { LessonSteps } from '../components/LessonKit';
import { SPEAKING, SPEAKING_CHECKLIST } from '../data/speaking';
import { useApp } from '../store/store';
import { completeSpeaking } from '../store/actions';
import { navigate } from '../lib/router';
import { ContentList, type ListItem } from '../components/ContentList';
import { Button, Card, Empty, LevelBadge, Notice, PageHeader, Pill, Section, Tabs } from '../components/ui';
import { SpeakButton } from '../components/SpeakButton';
import { Highlightable } from '../components/Highlightable';
import { toast } from '../store/ui';
import { cx } from '../lib/utils';

export function SpeakingList() {
  const s = useApp();
  const [kind, setKind] = useState<'conversation' | 'ielts'>('conversation');
  const list = SPEAKING.filter((x) => x.kind === kind);
  const items: ListItem[] = list.map((x) => {
    const n = s.speakingDone[x.id]?.length ?? 0;
    return {
      id: x.id,
      title: x.title,
      subtitle: x.promptUz,
      level: x.level,
      emoji: kind === 'ielts' ? '🎓' : '🗣️',
      done: n > 0,
      status: n > 0 ? { label: `${n} marta bajarilgan`, tone: 'green' } : { label: 'Yangi', tone: 'neutral' },
    };
  });
  return (
    <div>
      <PageHeader emo="mic" title="Gaplashish" subtitle="Ovoz chiqarib mashq qiling va o‘zingizni baholang" />
      <div className="mb-3"><Notice>Hozircha talaffuz tahlil qilinmaydi (ovoz yozib olish va tekshirish yo‘q). Mashq: ovoz chiqarib ayting, namuna bilan solishtiring va ro‘yxat bo‘yicha o‘zingizni baholang.</Notice></div>
      <Tabs<'conversation' | 'ielts'>
        value={kind}
        onChange={setKind}
        tabs={[
          { id: 'conversation', label: 'Suhbat mashqlari' },
          { id: 'ielts', label: 'IELTS uslubi (ilg‘or)' },
        ]}
      />
      <div className="mt-4"><ContentList items={items} base="/speaking" filter={false} /></div>
    </div>
  );
}

/** Circular speaking timer: fills towards the target, turns green once it is reached. */
function TimerRing({ secs, target, running }: { secs: number; target: number; running: boolean }) {
  const r = 54;
  const c = 2 * Math.PI * r;
  const frac = Math.min(1, secs / target);
  const reached = secs >= target;
  const mm = String(Math.floor(secs / 60)).padStart(2, '0');
  const ss = String(secs % 60).padStart(2, '0');
  return (
    <div className="relative mx-auto h-36 w-36" role="timer" aria-label={`${mm}:${ss}`}>
      <svg viewBox="0 0 128 128" className="h-full w-full -rotate-90">
        <circle cx="64" cy="64" r={r} fill="none" strokeWidth="9" className="stroke-[color:var(--c-line)]" />
        <circle cx="64" cy="64" r={r} fill="none" strokeWidth="9" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - frac)} stroke={reached ? '#34d399' : '#38bdf8'} style={{ transition: 'stroke-dashoffset 1s linear, stroke .4s ease' }} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-3xl font-extrabold tabular-nums">{mm}:{ss}</span>
        <span className="text-[11px] font-bold text-muted">{reached ? 'Maqsadga yetdingiz' : running ? 'Gapiring…' : `Maqsad ${target}s`}</span>
      </div>
    </div>
  );
}

export function SpeakingPage({ id }: { id: string }) {
  const s = useApp();
  const p = SPEAKING.find((x) => x.id === id);
  const [showSample, setShowSample] = useState(false);
  const [checks, setChecks] = useState<boolean[]>(() => SPEAKING_CHECKLIST.map(() => false));
  const [done, setDone] = useState<number | null>(null);
  const [secs, setSecs] = useState(0);
  const [running, setRunning] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!running) return;
    timer.current = setInterval(() => setSecs((x) => x + 1), 1000);
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, [running]);

  if (!p) return <Empty emoji="🤔" title="Mashq topilmadi" action={<Button onClick={() => navigate('/speaking')}>Ro‘yxat</Button>} />;
  const count = checks.filter(Boolean).length;
  const times = s.speakingDone[p.id]?.length ?? 0;
  const target = p.kind === 'ielts' && p.level !== 'B1' ? 120 : 60;

  return (
    <div style={{ ['--sk' as string]: '#38bdf8' }}>
      <PageHeader back="/speaking" emoji={p.kind === 'ielts' ? '🎓' : '🗣️'} title={p.title} subtitle={p.kind === 'ielts' ? 'IELTS uslubidagi mashq' : 'Suhbat mashqi'} right={<LevelBadge level={p.level} />} />
      <LessonSteps steps={['Tayyorlaning', 'Gapiring', 'Baholang']} current={done !== null ? 2 : count > 0 ? 2 : secs > 0 || running ? 1 : 0} done={done !== null} accent="#38bdf8" />

      <div className="today-card">
        <p className="relative text-[11px] font-extrabold uppercase tracking-wider text-emerald-300">Topshiriq</p>
        <p className="relative mt-1 whitespace-pre-line text-lg font-bold leading-snug">{p.prompt}</p>
        <p className="relative mt-2 text-sm text-slate-300">{p.promptUz}</p>
        {times > 0 && <Pill tone="green" className="relative mt-3">{times} marta bajarilgan</Pill>}
      </div>

      <Section title="Gapirish taymeri">
        <Card className="text-center">
          <TimerRing secs={secs} target={target} running={running} />
          <p className="mt-2 text-xs text-muted">Taxminan {target} soniya to‘xtamasdan gapirishga harakat qiling</p>
          <div className="mt-3 flex justify-center gap-2">
            <Button icon={running ? 'stop' : 'play'} onClick={() => setRunning(!running)}>{running ? 'To‘xtatish' : 'Boshlash'}</Button>
            <Button variant="secondary" icon="refresh" onClick={() => { setRunning(false); setSecs(0); }}>Nolga</Button>
          </div>
        </Card>
      </Section>

      <Section title="Foydali iboralar">
        <ul className="space-y-2">
          {p.expressions.map((e) => (
            <li key={e.en} className="flex items-center gap-3 rounded-2xl border border-line bg-surface px-3.5 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{e.en}</p>
                <p className="text-sm text-muted">{e.uz}</p>
              </div>
              <SpeakButton text={e.en} />
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Namunaviy javob">
        {showSample ? (
          <Card className="slide-up">
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1"><Highlightable storeKey={`speaking:${p.id}`} paragraphs={p.sample.split(/\n+/)} className="space-y-2 leading-relaxed" showHint={false} /></div>
              <SpeakButton text={p.sample} />
            </div>
          </Card>
        ) : (
          <Button variant="secondary" icon="eye" full onClick={() => setShowSample(true)}>Avval o‘zingiz ayting, keyin namunani ko‘ring</Button>
        )}
      </Section>

      <Section title="O‘zingizni baholash">
        <Card>
          <ul className="space-y-2">
            {SPEAKING_CHECKLIST.map((c, i) => (
              <li key={i}>
                <label className={cx('flex cursor-pointer items-start gap-3 rounded-xl px-2 py-1.5 text-sm hover:bg-surface2', checks[i] && 'font-semibold')}>
                  <input
                    type="checkbox"
                    checked={checks[i]}
                    onChange={() => setChecks((a) => a.map((v, j) => (j === i ? !v : v)))}
                    className="mt-0.5 h-5 w-5 shrink-0 accent-sky-600"
                  />
                  {c}
                </label>
              </li>
            ))}
          </ul>
          <div className="sk-bar mt-3" role="progressbar" aria-valuenow={count} aria-valuemin={0} aria-valuemax={SPEAKING_CHECKLIST.length} aria-label="Baholash"><span style={{ width: `${(count / SPEAKING_CHECKLIST.length) * 100}%` }} /></div>
          <p className="mt-1.5 text-xs text-muted">Belgilangan: {count}/{SPEAKING_CHECKLIST.length}</p>
        </Card>
      </Section>

      <div className="mt-5">
        {done === null ? (
          <Button size="lg" full icon="check" onClick={() => { const xp = completeSpeaking(p.id, count, SPEAKING_CHECKLIST.length); setDone(xp); toast(`+${xp} XP`, 'success'); setRunning(false); }}>
            Mashqni bajardim
          </Button>
        ) : (
          <div className="reward-card pop-in">
            <div className="relative flex justify-center"><Mascot mood="celebrate" size={112} /></div>
            <div className="relative flex justify-center gap-1.5">
              {[0, 1, 2].map((n) => <span key={n} className={cx('reward-star', n >= Math.round((count / SPEAKING_CHECKLIST.length) * 3) && 'off')} style={{ animationDelay: `${n * 0.18}s` }}>★</span>)}
            </div>
            <p className="relative mt-2 text-lg font-bold">Barakalla!</p>
            <div className="relative mt-2"><span className="xp-chip">+{done} XP</span></div>
            <p className="relative mt-2 text-sm text-slate-300">Keyingi safar boshqa mavzuni sinab ko‘ring.</p>
            <Button className="relative mt-3" onClick={() => navigate('/speaking')}>Boshqa mashqlar</Button>
          </div>
        )}
      </div>
    </div>
  );
}

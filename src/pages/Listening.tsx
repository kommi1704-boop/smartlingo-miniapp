import { useEffect, useMemo, useState } from 'react';
import { LISTENING } from '../data/listening';
import { useApp } from '../store/store';
import { navigate } from '../lib/router';
import { ContentList, type ListItem } from '../components/ContentList';
import { QuizRunner } from '../components/QuizRunner';
import { Button, Card, Empty, LevelBadge, Notice, PageHeader, Pill } from '../components/ui';
import { parseTranscript, playLines, setPrefs, stopSpeaking, ttsAvailable } from '../lib/tts';
import { Highlightable } from '../components/Highlightable';
import { SpeedChips, VoicePicker, useVoices } from '../components/VoicePicker';
import { LessonSteps, Player } from '../components/LessonKit';

export function ListeningList() {
  const s = useApp();
  const done = LISTENING.filter((l) => s.lessons[`listening:${l.id}`]?.completed).length;
  const tts = ttsAvailable();
  const items: ListItem[] = LISTENING.map((l) => {
    const res = s.lessons[`listening:${l.id}`];
    return {
      id: l.id,
      title: l.title,
      subtitle: l.audioUrl ? 'Audio + transkript' : tts ? 'Qurilma ovozi (TTS) + transkript' : 'Transkript asosidagi mashq',
      level: l.level,
      emoji: '🎧',
      done: !!res?.completed,
      status: res ? { label: `Natija: ${res.bestScore}/${res.total}`, tone: res.completed ? 'green' : 'amber' } : { label: 'Yangi', tone: 'neutral' },
    };
  });
  return (
    <div>
      <PageHeader emo="headset" title="Tinglash" subtitle={`${LISTENING.length} ta mashq · ${done} tasi tugatilgan`} />
      <div className="mb-3">
        <Notice>
          {tts
            ? 'Bu mashqlarda yozib olingan audio yo‘q: matnni qurilmangizning sintez qilingan ovozi (TTS) o‘qib beradi. Transkript ham mavjud.'
            : 'Qurilmangiz matnni ovoz chiqarib o‘qishni qo‘llamaydi, shuning uchun mashqlar transkript asosida bajariladi (audio yo‘q).'}
        </Notice>
      </div>
      <ContentList items={items} base="/listening" />
    </div>
  );
}

export function ListeningPage({ id }: { id: string }) {
  const s = useApp();
  const act = LISTENING.find((l) => l.id === id);
  const tts = ttsAvailable();
  const { prefs } = useVoices();
  const [playing, setPlaying] = useState(false);
  const [active, setActive] = useState(-1);
  const [showText, setShowText] = useState(!tts);
  const [showVoice, setShowVoice] = useState(false);
  const [quiz, setQuiz] = useState(false);

  const lines = useMemo(() => (act ? parseTranscript(act.transcript) : []), [act]);

  useEffect(() => () => stopSpeaking(), []);

  if (!act) return <Empty emoji="🤔" title="Mashq topilmadi" action={<Button onClick={() => navigate('/listening')}>Mashqlar ro‘yxati</Button>} />;
  const res = s.lessons[`listening:${act.id}`];
  const idx = LISTENING.findIndex((l) => l.id === id);
  const next = LISTENING[idx + 1];

  function play(from = 0, rate?: number) {
    setPlaying(true);
    setActive(from);
    playLines(lines.map((l) => ({ text: l.speak, role: l.role })), {
      startAt: from,
      rate,
      onLine: setActive,
      onEnd: () => {
        setPlaying(false);
        setActive(-1);
      },
    });
  }

  function toggle() {
    if (playing) {
      stopSpeaking();
      setPlaying(false);
      setActive(-1);
    } else {
      play(0);
    }
  }

  function changeSpeed(r: number) {
    setPrefs({ rate: r });
    if (playing) play(Math.max(0, active), r);
  }

  return (
    <div>
      <PageHeader back="/listening" emo="headset" title={act.title} subtitle="Tinglash mashqi" right={<LevelBadge level={act.level} />} />
      <LessonSteps steps={['Tinglang', 'Savollar', 'Natija']} current={quiz ? 1 : 0} accent="#e0b72e" />
      <Card>
        <p className="text-sm font-semibold text-muted">Vaziyat</p>
        <p className="mt-1">{act.situationUz}</p>

        <div className="mt-4">
          {tts ? (
            <>
              <Player playing={playing} onToggle={toggle} title="Tinglashni boshlang" hint="Qurilma ovozi (TTS)" accent="#e0b72e">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <SpeedChips rate={prefs.rate} onChange={changeSpeed} />
                  <button type="button" className="text-xs font-semibold text-sky-300 underline" onClick={() => setShowVoice(!showVoice)} aria-expanded={showVoice}>
                    {showVoice ? 'Ovoz sozlamalarini yopish' : 'Ovozni almashtirish'}
                  </button>
                </div>
              </Player>
              {showVoice && <div className="slide-up mt-2 rounded-2xl border border-line bg-surface2 p-3"><VoicePicker /></div>}
            </>
          ) : (
            <p className="rounded-2xl bg-surface2 p-3.5 text-sm">Bu qurilmada ovoz mavjud emas. Mashq transkript asosida bajariladi.</p>
          )}
        </div>

        <div className="mt-3">
          <button type="button" className="text-sm font-semibold text-sky-600 underline dark:text-sky-300" onClick={() => setShowText(!showText)} aria-expanded={showText}>
            {showText ? 'Transkriptni yashirish' : 'Transkriptni ko‘rsatish'}
          </button>
          {showText && (
            <div className="slide-up mt-2 rounded-2xl border border-line p-3 text-[15px] leading-relaxed">
              <Highlightable
                storeKey={`listening:${act.id}`}
                paragraphs={lines.map((l) => l.display)}
                activeIndex={active}
                onPlayLine={tts ? (i) => play(i) : undefined}
                className="space-y-1.5"
              />
            </div>
          )}
        </div>
        {res && <Pill tone={res.completed ? 'green' : 'amber'} className="mt-3">Eng yaxshi natija: {res.bestScore}/{res.total}</Pill>}
      </Card>

      <div className="mt-4">
        {!quiz ? (
          <Button size="lg" full icon="play" onClick={() => { stopSpeaking(); setPlaying(false); setActive(-1); setQuiz(true); }}>{res ? 'Savollarni qayta yechish' : 'Savollarga o‘tish'}</Button>
        ) : (
          <>
            <QuizRunner
              title={`Tinglash: ${act.title}`}
              kind="listening"
              lessonKey={`listening:${act.id}`}
              questions={act.questions}
              exitLabel={next ? 'Keyingi mashq' : 'Mashqlar ro‘yxati'}
              onExit={() => navigate(next ? `/listening/${next.id}` : '/listening')}
            />
            <div className="mt-3 text-center">
              <button type="button" className="text-sm font-semibold text-muted underline" onClick={() => setQuiz(false)}>← Mashqqa qaytish</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

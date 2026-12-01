import { Mascot } from '../components/Mascot';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { A } from '../lib/router';
import { getState, useApp } from '../store/store';
import { appendMessage, deleteConversation, newConversation, recordTutorMessage } from '../store/actions';
import { askLiveTutor, tutorIsLive, tutorErrorHint } from '../lib/api';
import { demoReply, SUGGESTIONS } from '../lib/tutorDemo';
import { learnerDigestLines } from '../lib/learner';
import { generateRoadmap } from '../lib/roadmap';
import { Button, Modal } from '../components/ui';
import { Icon } from '../components/Icon';
import { prettyDateTime } from '../lib/dates';
import { toast } from '../store/ui';
import { cx } from '../lib/utils';

const PREFILL_KEY = 'smartlingo:tutor-prefill';

// Learning modes: each pre-fills a starter the student completes (nothing is sent automatically).
const MODES = [
  { label: 'Grammatika', icon: 'bulb', color: '#3b82f6', text: 'Present Simple ni oddiy tushuntirib ber' },
  { label: 'Tarjima', icon: 'globe', color: '#34d399', text: 'Inglizchaga tarjima qil: ' },
  { label: 'Suhbat mashqi', icon: 'chat', color: '#8b5cf6', text: 'Keling, inglizcha suhbatlashamiz. Men o‘zimni tanishtiraman: ' },
  { label: 'So‘z ma’nosi', icon: 'book', color: '#e0b72e', text: 'Bu so‘z nimani anglatadi: ' },
] as const;

// Voice input uses the browser's speech recognition where it exists (hidden elsewhere, e.g. some WebViews).
interface Recognizer {
  lang: string;
  interimResults: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start(): void;
  stop(): void;
}
const SpeechRec: (new () => Recognizer) | undefined =
  typeof window === 'undefined' ? undefined : ((window as unknown as { SpeechRecognition?: new () => Recognizer; webkitSpeechRecognition?: new () => Recognizer }).SpeechRecognition ?? (window as unknown as { webkitSpeechRecognition?: new () => Recognizer }).webkitSpeechRecognition);

export function Tutor() {
  const s = useApp();
  const p = s.profile!;
  const [activeId, setActiveId] = useState<string | null>(() => s.conversations[0]?.id ?? null);
  const [input, setInput] = useState(() => {
    try {
      const v = window.sessionStorage.getItem(PREFILL_KEY);
      if (v) window.sessionStorage.removeItem(PREFILL_KEY);
      return v ?? '';
    } catch {
      return '';
    }
  });
  const [live, setLive] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const bottom = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const recRef = useRef<Recognizer | null>(null);
  const [listening, setListening] = useState(false);

  const conv = s.conversations.find((c) => c.id === activeId);
  const messages = conv?.messages ?? [];

  useEffect(() => {
    let alive = true;
    tutorIsLive().then((v) => alive && setLive(v));
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: 'end' });
  }, [messages.length, busy]);

  async function send(textRaw: string) {
    const text = textRaw.trim();
    if (!text || busy) return;
    let id = activeId;
    if (!id || !getState().conversations.some((c) => c.id === id)) {
      id = newConversation();
      setActiveId(id);
    }
    setInput('');
    appendMessage(id, { role: 'user', text });
    recordTutorMessage();

    const current = getState().conversations.find((c) => c.id === id)!;
    if (live) {
      setBusy(true);
      try {
        const history = current.messages.slice(-10).map((m) => ({ role: m.role, text: m.text }));
        // Privacy-safe learning profile: aggregates only (levels, weak topics, counts).
        const stageFocus = generateRoadmap(p, getState())[0]?.focus;
        const profile = learnerDigestLines(getState(), stageFocus).join(' ');
        const reply = await askLiveTutor({ messages: history, level: p.estimatedLevel, name: p.name, age: p.age, profile });
        appendMessage(id, { role: 'assistant', text: reply });
      } catch (e) {
        toast(`Jonli AI javob bermadi (${tutorErrorHint(e instanceof Error ? e.message : 'unknown')}). Demo javob ko‘rsatildi`, 'warn', 6000);
        const d = demoReply(text, { level: p.estimatedLevel, name: p.name });
        appendMessage(id, { role: 'assistant', text: d.text, link: d.link, demo: true });
      } finally {
        setBusy(false);
      }
      return;
    }

    setBusy(true);
    const d = demoReply(text, { level: p.estimatedLevel, name: p.name, scriptId: current.scriptId, scriptStep: current.scriptStep });
    setTimeout(() => {
      appendMessage(id!, { role: 'assistant', text: d.text, link: d.link, demo: true }, { scriptId: d.scriptId, scriptStep: d.scriptStep });
      setBusy(false);
    }, 450);
  }

  function toggleVoice() {
    if (!SpeechRec) return;
    if (listening) {
      recRef.current?.stop();
      return;
    }
    try {
      const r = new SpeechRec();
      r.lang = 'en-US';
      r.interimResults = false;
      r.onresult = (e) => {
        const t = e.results?.[0]?.[0]?.transcript;
        if (t) setInput((v) => (v ? `${v} ${t}` : t));
      };
      r.onend = () => setListening(false);
      r.onerror = () => {
        setListening(false);
        toast('Mikrofon ishlamadi. Ruxsatni tekshiring', 'warn');
      };
      recRef.current = r;
      r.start();
      setListening(true);
    } catch {
      setListening(false);
    }
  }

  function pickMode(text: string) {
    setInput(text);
    inputRef.current?.focus();
  }

  function newChat() {
    setActiveId(newConversation());
    setHistoryOpen(false);
  }

  return (
    <div className="flex h-full min-h-[28rem] flex-col">
      <header className="tutor-head mb-3 flex items-center gap-3">
        <Mascot size={52} mood={busy ? 'think' : 'happy'} title="Lingo" />
        <div className="min-w-0 flex-1">
          <h1 className="text-lg font-black leading-tight">Lingo · AI Tutor</h1>
          <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-300">
            {live === null ? <span>Tekshirilmoqda…</span> : live ? <span className="flex items-center gap-1.5"><span className="live-dot" />Jonli AI</span> : <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-amber-300" />Demo rejim</span>}
            <span className="truncate">· Daraja {p.estimatedLevel}</span>
          </div>
        </div>
        <Button variant="secondary" size="sm" icon="refresh" onClick={() => setHistoryOpen(true)} aria-label="Suhbatlar tarixi">
          <span className="hidden sm:inline">Tarix</span>
        </Button>
        <Button size="sm" icon="plus" onClick={newChat} aria-label="Yangi suhbat">
          <span className="hidden sm:inline">Yangi</span>
        </Button>
      </header>

      {live === false && (
        <p className="mb-2 rounded-2xl border border-amber-300/60 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-400/30 dark:bg-amber-500/10 dark:text-amber-100">
          <b>Demo rejim:</b> Lingo hozir jonli sun’iy intellekt emas — tayyor javoblar, so‘z/grammatika bazasi va oddiy qoidalar bilan ishlaydi.
        </p>
      )}

      {live === true && (
        <p className="mb-2 rounded-2xl border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-900 dark:border-sky-400/30 dark:bg-sky-500/10 dark:text-sky-100">
          <b>Jonli AI:</b> yozganlaringiz sun’iy intellekt xizmatiga yuboriladi. Ism-familiya, telefon raqam, manzil yoki parol yozmang.
        </p>
      )}

      <div className="tutor-log min-h-0 flex-1 space-y-3 overflow-y-auto p-3.5" role="log" aria-live="polite" aria-label="Suhbat">
        <Bubble role="assistant" demo={live === false}>
          Salom, {p.name}! Men Lingoman. Grammatika, so‘z ma’nolari yoki inglizcha suhbat mashqi bo‘yicha yordam beraman. Pastdagi savollardan birini tanlang yoki o‘zingiz yozing.
        </Bubble>
        {messages.map((m) => (
          <Bubble key={m.id} role={m.role} demo={m.demo} link={m.link}>{m.text}</Bubble>
        ))}
        {busy && (
          <div className="flex items-end gap-1.5" aria-label="Lingo yozmoqda">
            <Mascot size={30} animate={false} className="mb-1" />
            <div className="bubble-ai flex gap-1.5 px-4 py-3.5">
              {[0, 1, 2].map((i) => <span key={i} className="bounce-soft h-2 w-2 rounded-full bg-sky-400" style={{ animationDelay: `${i * 0.15}s` }} />)}
            </div>
          </div>
        )}
        <div ref={bottom} />
      </div>

      <div className="no-scrollbar mt-2.5 flex gap-2 overflow-x-auto pb-1" aria-label="O‘rganish rejimlari">
        {MODES.map((m) => (
          <button key={m.label} type="button" className="mode-chip" style={{ ['--sk' as string]: m.color }} onClick={() => pickMode(m.text)}>
            <span><Icon name={m.icon} className="h-4 w-4" /></span>
            {m.label}
          </button>
        ))}
      </div>

      {messages.length < 3 && (
        <div className="no-scrollbar mt-2.5 flex gap-2 overflow-x-auto pb-1" aria-label="Tavsiya etilgan savollar">
          {SUGGESTIONS.map((q) => (
            <button key={q} type="button" onClick={() => send(q)} className="shrink-0 rounded-full border-2 border-sky-200 bg-sky-50 px-3.5 py-2 text-sm font-semibold text-sky-700 transition hover:-translate-y-0.5 hover:bg-sky-100 active:scale-95 dark:border-sky-400/30 dark:bg-sky-500/15 dark:text-sky-200">
              {q}
            </button>
          ))}
        </div>
      )}

      <form
        className="mt-2.5 flex items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
      >
        <label htmlFor="chat-input" className="sr-only">Xabar yozing</label>
        <textarea
          id="chat-input"
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              send(input);
            }
          }}
          rows={1}
          maxLength={800}
          placeholder="Savol yoki gap yozing…"
          className="max-h-32 min-h-[2.75rem] flex-1 resize-none rounded-2xl border-2 border-line bg-surface px-3.5 py-2.5 text-base outline-none focus:border-leaf"
        />
        {SpeechRec && (
          <Button type="button" variant="secondary" size="lg" icon="mic" onClick={toggleVoice} aria-label={listening ? 'Yozishni to‘xtatish' : 'Ovoz bilan yozish'} aria-pressed={listening} className={cx('!px-3.5', listening && 'mic-on')} />
        )}
        <Button type="submit" size="lg" disabled={!input.trim() || busy} aria-label="Yuborish" className="!px-4">
          <Icon name="send" />
        </Button>
      </form>

      <Modal open={historyOpen} onClose={() => setHistoryOpen(false)} title="Suhbatlar tarixi">
        {s.conversations.length === 0 ? (
          <p className="text-sm text-muted">Hali suhbat yo‘q.</p>
        ) : (
          <ul className="space-y-2">
            {s.conversations.map((c) => (
              <li key={c.id} className={cx('flex items-center gap-2 rounded-2xl border-2 p-3', c.id === activeId ? 'border-leaf' : 'border-line')}>
                <button type="button" className="min-w-0 flex-1 text-left" onClick={() => { setActiveId(c.id); setHistoryOpen(false); }}>
                  <span className="block truncate font-semibold">{c.title}</span>
                  <span className="block text-xs text-muted">{prettyDateTime(new Date(c.updatedAt).toISOString())} · {c.messages.length} ta xabar</span>
                </button>
                <button
                  type="button"
                  aria-label="Suhbatni o‘chirish"
                  className="rounded-xl p-2 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                  onClick={() => {
                    deleteConversation(c.id);
                    if (c.id === activeId) setActiveId(null);
                  }}
                >
                  <Icon name="trash" className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <Button className="mt-4" full icon="plus" onClick={newChat}>Yangi suhbat</Button>
      </Modal>
    </div>
  );
}

function Bubble({ role, children, demo, link }: { role: 'user' | 'assistant'; children: ReactNode; demo?: boolean; link?: { label: string; route: string } }) {
  const mine = role === 'user';
  return (
    <div className={cx('flex items-end gap-1.5', mine ? 'justify-end' : 'justify-start')}>
      {!mine && <Mascot size={30} animate={false} className="mb-1" />}
      <div className={cx('max-w-[84%] px-4 py-2.5 text-[15px] leading-relaxed', mine ? 'bubble-me' : 'bubble-ai')}>
        <p className="whitespace-pre-line">{children}</p>
        {link && (
          <A to={link.route} className="mt-2 inline-flex items-center gap-1 rounded-xl bg-sky-500/15 px-3 py-1.5 text-xs font-bold text-sky-700 dark:bg-white/15 dark:text-white">
            {link.label} <Icon name="right" className="h-3.5 w-3.5" />
          </A>
        )}
        {!mine && demo && <span className="mt-1.5 block text-[10px] font-semibold uppercase tracking-wide text-muted">Demo javob</span>}
      </div>
    </div>
  );
}

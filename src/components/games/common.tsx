import { useState, type ReactNode } from 'react';
import type { GameOutcome } from '../../store/actions';
import { markManyForReview } from '../../store/actions';
import { type GameInfo, type GameResult } from '../../lib/games';
import { Emo } from '../Emo';
import { Mascot, Confetti } from '../Mascot';
import { SpeakButton } from '../SpeakButton';
import { Button, Pill } from '../ui';
import { cx } from '../../lib/utils';

export interface GameProps {
  daily: boolean;
  onFinish: (r: GameResult) => void;
}

export function Stars({ n, size = 'text-4xl', animate }: { n: number; size?: string; animate?: boolean }) {
  return (
    <div className="flex items-center justify-center gap-1" role="img" aria-label={`${n} ta yulduz, 3 tadan`}>
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className={cx(size, i < n ? '' : 'opacity-25 grayscale', animate && i < n && 'pop-in')}
          style={animate ? { animationDelay: `${i * 220}ms` } : undefined}
        >
          <Emo n="star" />
        </span>
      ))}
    </div>
  );
}

export function Hud({ items }: { items: { label: string; value: ReactNode; tone?: 'normal' | 'bad' | 'good' }[] }) {
  return (
    <div className="mb-3 grid gap-2" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
      {items.map((it) => (
        <div key={it.label} className="rounded-2xl border border-line bg-surface px-3 py-2 text-center">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-muted">{it.label}</div>
          <div className={cx('text-lg font-extrabold leading-tight', it.tone === 'bad' && 'text-rose-600 dark:text-rose-400', it.tone === 'good' && 'text-emerald-600 dark:text-emerald-400')}>{it.value}</div>
        </div>
      ))}
    </div>
  );
}

const STAR_MSG = ['Bu safar chiqmadi — mayli, yana urinamiz. Xatolar ustoz-ku', 'Yaxshi boshlanish! Bir-ikki xato oddiy gap', 'Juda zo‘r ketyapsiz — shunday davom eting', 'Toza o‘ynadingiz! Aynan shunday bo‘ladi'];

export function GameEnd({ info, result, outcome, daily, onAgain, onExit }: { info: GameInfo; result: GameResult; outcome: GameOutcome; daily: boolean; onAgain: () => void; onExit: () => void }) {
  const [added, setAdded] = useState(false);
  const mood = result.stars >= 3 ? 'celebrate' : result.stars >= 1 ? 'happy' : 'think';
  return (
    <div className="relative">
      {result.stars >= 2 && <Confetti />}
      <div className="reward-card">
        <div className="relative flex justify-center"><Mascot mood={mood} action={mood === 'happy' ? 'jump' : undefined} size={128} /></div>
        <h2 className="relative mt-1 flex items-center justify-center gap-2 text-xl font-extrabold"><Emo n={info.emo} size={22} /> {info.title}</h2>
        <div className="relative mt-2"><Stars n={result.stars} animate /></div>
        <p className="relative mt-1 text-sm text-slate-300">{STAR_MSG[result.stars]}</p>

        <div className="relative mt-4 grid grid-cols-3 gap-2 text-center">
          <div className="glass-tile p-2.5"><div className="text-xl font-extrabold">{result.score}</div><div className="text-[11px] font-semibold text-slate-300">BALL</div></div>
          <div className="glass-tile p-2.5"><div className="text-xl font-extrabold">{result.correct}/{result.total}</div><div className="text-[11px] font-semibold text-slate-300">TO‘G‘RI</div></div>
          <div className="glass-tile p-2.5"><div className="text-xl font-extrabold">{outcome.pending ? '…' : `+${outcome.xp + outcome.dailyBonus}`}</div><div className="text-[11px] font-semibold text-slate-300">XP</div></div>
        </div>

        <div className="relative mt-3 flex flex-wrap justify-center gap-2">
          {outcome.pending && <Pill tone="neutral">XP server hisoblanmoqda…</Pill>}
          {outcome.record && <Pill tone="amber"><Emo n="trophy" size={14} /> Yangi rekord!</Pill>}
          {outcome.coins > 0 && <Pill tone="amber"><Emo n="coin" size={14} /> +{outcome.coins} Coin</Pill>}
          {outcome.dailyBonus > 0 && <Pill tone="green"><Emo n="cal" size={14} /> Kunlik challenge bajarildi +{outcome.dailyBonus} XP</Pill>}
          {daily && !outcome.pending && outcome.dailyBonus === 0 && result.stars === 0 && <Pill tone="neutral">Kunlik challenge uchun kamida 1 yulduz kerak</Pill>}
        </div>
        {result.note && <p className="relative mt-2 text-xs text-slate-300">{result.note}</p>}
        {outcome.capped && (
          <p className="mt-2 rounded-2xl bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">
            Bugungi o‘yin XP limiti to‘ldi. O‘ynayverishingiz mumkin, lekin XP uchun darslarga ham qaytib keling
          </p>
        )}

        {result.missed.length > 0 && (
          <div className="relative mt-4 rounded-2xl border border-white/15 bg-white/5 p-3 text-left">
            <div className="text-sm font-bold">Qiyin bo‘lgan so‘zlar</div>
            <ul className="mt-2 space-y-1.5">
              {result.missed.slice(0, 8).map((w) => (
                <li key={w.id} className="flex items-center gap-2 text-sm">
                  <SpeakButton text={w.en} className="h-8 w-8" />
                  <span className="font-bold">{w.en}</span>
                  <span className="text-slate-300">— {w.uz}</span>
                </li>
              ))}
            </ul>
            <Button
              size="sm"
              variant="secondary"
              className="mt-3"
              disabled={added}
              onClick={() => {
                markManyForReview(result.missed.map((w) => w.id));
                setAdded(true);
              }}
            >
              {added ? 'Qo‘shildi' : 'Takrorlashga qo‘shish'}
            </Button>
          </div>
        )}

        <div className="relative mt-5 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Button size="lg" icon="refresh" onClick={onAgain}>Yana o‘ynash</Button>
          <Button size="lg" variant="secondary" onClick={onExit}>Barcha o‘yinlar</Button>
        </div>
      </div>
    </div>
  );
}

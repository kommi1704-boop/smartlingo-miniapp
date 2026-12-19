// One-time popup when the learner finished top-3 in a settled weekly championship.
import { useEffect, useState } from 'react';
import { useApp } from '../store/store';
import { updateSettings } from '../store/actions';
import { hasSession, haptic } from '../lib/telegram';
import { xpApi } from '../lib/xpApi';
import { playSfx } from '../lib/sfx';
import { navigate } from '../lib/router';
import { checkPendingCredits } from '../lib/billing';
import { Mascot } from './Mascot';
import { Button } from './ui';

interface Win { week: string; place: number; xp: number; coins: number; bonusXp: number; frame: boolean }
const MEDAL = ['🥇', '🥈', '🥉'];

export function ChampCelebration() {
  const st = useApp();
  const [win, setWin] = useState<Win | null>(null);
  const ready = !!st.profile && st.settings.introDone !== false; // never on top of the intro tour

  useEffect(() => {
    if (!ready || !hasSession()) return;
    let live = true;
    xpApi.championship().then((r) => {
      const latest = r.champions[0]; // the most recent settled week
      const mine = latest?.winners.find((w) => w.uid === r.me.uid);
      if (!live || !latest || !mine || st.settings.champSeen === latest.week) return;
      setWin({ week: latest.week, place: mine.rank, xp: mine.xp, coins: mine.prizes?.coins ?? 0, bonusXp: mine.prizes?.xp ?? 0, frame: !!mine.prizes?.frame });
      haptic('success'); playSfx('achievement');
      void checkPendingCredits(); // make sure the prize coins are in the wallet when the popup shows
    }).catch(() => undefined);
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  if (!win) return null;
  const close = (go?: boolean) => { updateSettings({ champSeen: win.week }); setWin(null); if (go) navigate('/championship'); };
  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 p-5" role="dialog" aria-modal="true" aria-label="Chempionat mukofoti">
      <div className="w-full max-w-sm rounded-3xl bg-surface p-6 text-center shadow-2xl">
        <Mascot mood="cheer" size={96} />
        <p className="mt-2 text-5xl" aria-hidden>{MEDAL[win.place - 1] ?? '🏅'}</p>
        <h2 className="mt-2 text-xl font-black">Tabriklaymiz! {win.place}-o‘rin!</h2>
        <p className="mt-1 text-sm font-semibold text-muted">O‘tgan hafta {win.xp} XP to‘plab, haftalik chempionatda top-3 ga kirdingiz.</p>
        <div className="mt-4 space-y-1.5 rounded-2xl bg-bg p-3 text-left text-sm font-extrabold">
          {win.coins > 0 && <p>🪙 +{win.coins} Coin</p>}
          {win.bonusXp > 0 && <p>⭐ +{win.bonusXp} XP</p>}
          {win.frame && <p>🏆 Shaxsiy Chempion ramkasi</p>}
        </div>
        <Button className="mt-4" full onClick={() => close(true)}>Chempionatni ko‘rish</Button>
        <button type="button" className="mt-3 text-xs font-bold text-muted" onClick={() => close()}>Yopish</button>
      </div>
    </div>
  );
}

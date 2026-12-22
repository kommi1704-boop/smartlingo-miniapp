import { useRef, useState } from 'react';
import { useApp } from '../store/store';
import { buyAvatar, buyBg, buyFrame, buyFreeze, buyNameStyle, buyTitle, buyXpBoost, claimQuest, equipAvatar, equipNameColor, equipNameFx, equipTitle, isOwnedActive, isXpBoosted, openChest, renewFrame, updateSettings } from '../store/actions';
import {
  BG_ITEMS, CHEST_PRICE, FREEZE_PRICE, FRAME_DAYS, FRAMES, FREE_AVATARS, NAME_COLORS, NAME_FXS, NAME_STYLE_DAYS, PREMIUM_AVATARS, TITLES, XP_BOOST_HOURS, XP_BOOST_PRICE,
  chestRewardText, nameColorById, nameFxById, nameStyleClasses, questStateOf, todaysQuests,
  type ChestReward, type FrameItem, type NameColorItem, type NameFxItem,
} from '../lib/shop';
import { pct, cx, fmt, fileToBgDataUrl } from '../lib/utils';
import { canUseTelegramFeatures, haptic } from '../lib/telegram';
import { toast } from '../store/ui';
import { Button, Card, Modal, PageHeader, Pill, ProgressBar, Section, Tabs } from '../components/ui';
import { FramedEmoji } from '../components/Avatar';
import { Glyph } from '../components/Emo';
import { Icon } from '../components/Icon';
import { Confetti, LingoIcon } from '../components/Mascot';
import { navigate } from '../lib/router';

type TabId = 'frames' | 'avatars' | 'names' | 'titles' | 'gifts';

const REWARD_EMOJI: Record<ChestReward['kind'], string> = { coins: '🪙', xp: '⭐', freeze: '🧊', boost: '⚡', avatar: '🎭', title: '📛', nameColor: '🎨', nameFx: '✨', frame: '🖼️' };

function CoinPill({ price }: { price: number }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-extrabold text-amber-700 dark:bg-amber-500/20 dark:text-amber-200">
      🪙 {fmt(price)}
    </span>
  );
}

function FrameCard({ item, avatarEmoji }: { item: FrameItem; avatarEmoji: string }) {
  const s = useApp();
  const owned = isOwnedActive(item.id);
  const expired = !!s.shop.owned[item.id] && !owned;
  const equipped = s.shop.equipped.frame === item.id;
  const affordable = s.coins.balance >= item.price;

  let action;
  if (owned && equipped) {
    action = <Button size="sm" variant="secondary" disabled icon="check">Taqilgan</Button>;
  } else if (owned) {
    action = <Button size="sm" variant="secondary" onClick={() => buyFrame(item)}>Taqish</Button>;
  } else if (expired) {
    action = <Button size="sm" onClick={() => renewFrame(item)} disabled={!affordable}>{affordable ? 'Yangilash' : <><Icon name="lock" className="h-3.5 w-3.5" /> Yangilash</>}</Button>;
  } else {
    action = (
      <Button size="sm" onClick={() => buyFrame(item)} disabled={!affordable}>
        {affordable ? 'Sotib olish' : <><Icon name="lock" className="h-3.5 w-3.5" /> Yopiq</>}
      </Button>
    );
  }

  return (
    <Card className="!p-3.5 text-center">
      <div className="flex justify-center">
        <FramedEmoji emoji={avatarEmoji} frameCls={item.cls} size={72} />
      </div>
      <p className="mt-2 truncate text-sm font-bold">{item.name}</p>
      <div className="mt-1.5 flex items-center justify-center gap-1.5">
        <CoinPill price={item.price} />
        <Pill tone="neutral">7 kun</Pill>
      </div>
      <div className="mt-3">{action}</div>
    </Card>
  );
}

export function Shop() {
  const s = useApp();
  const [tab, setTab] = useState<TabId>('frames');
  const [chest, setChest] = useState<{ phase: 'shake' | 'done'; reward: ChestReward } | null>(null);
  const bgFileRef = useRef<HTMLInputElement>(null);

  /** Upload the learner's own backdrop photo (bg-custom, already-owned shop item). */
  async function onShopBgPicked(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!isOwnedActive('bg-custom')) {
      toast('Avval «Shaxsiy fon»ni sotib oling', 'warn');
      return;
    }
    if (!file.type.startsWith('image/')) {
      toast('Faqat rasm faylini tanlang', 'warn');
      return;
    }
    try {
      const dataUrl = await fileToBgDataUrl(file);
      updateSettings({ bg: 'custom', customBg: dataUrl });
      haptic('success');
      toast('Shaxsiy fon o‘rnatildi! 🖼️', 'success');
    } catch {
      toast('Rasmni yuklab bo‘lmadi — kichikroq rasm tanlang', 'warn');
    }
  }

  const balance = s.coins.balance;
  const avatarEmoji = s.shop.equipped.avatar ?? '🙂';
  const nameCls = nameStyleClasses(s.shop.equipped, isOwnedActive);
  const myName = s.profile?.name?.trim() || 'Ismingiz';
  const quests = todaysQuests();
  const qs = questStateOf(s);
  const boosted = isXpBoosted(s);
  const boostLeft = boosted && s.shop.xpBoostUntil ? Math.max(1, Math.ceil((new Date(s.shop.xpBoostUntil).getTime() - Date.now()) / 3600000)) : 0;

  function handleOpenChest() {
    const reward = openChest();
    if (!reward) return;
    setChest({ phase: 'shake', reward });
    window.setTimeout(() => setChest((c) => (c ? { ...c, phase: 'done' } : null)), 950);
  }

  return (
    <div>
      <PageHeader emo="cart" title="Do‘kon" subtitle="Coin yig‘ing va o‘zingizni yangilang!" />

      {/* Balance hero */}
      <div className="relative overflow-hidden rounded-[1.75rem] bg-gradient-to-br from-amber-400 to-orange-500 p-5 text-white shadow-lg shadow-amber-500/25">
        <div className="pointer-events-none absolute -right-4 -top-6 text-[7rem] opacity-20 select-none">🪙</div>
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-bold uppercase tracking-wide text-amber-100">Sizning hisobingiz</div>
            <div className="mt-1 text-4xl font-black leading-none">{fmt(balance)} 🪙</div>
            <div className="mt-1 text-sm text-amber-100">Coin · vazifalar va o‘yinlarda yig‘iladi</div>
            {!canUseTelegramFeatures() && <div className="mt-1 text-[11px] font-semibold text-amber-100">Stars bilan olish uchun Telegram bilan kiring</div>}
          </div>
          <div className="text-right text-xs font-semibold text-amber-100">
            <div>🎁 {s.shop.chestsOpened} quti ochilgan</div>
            <div className="mt-1">🧊 {s.shop.streakFreezes} muzlatgich</div>
            {boosted && <div className="mt-1">⚡ 2x XP · {boostLeft} soat</div>}
          </div>
        </div>
        <button
          type="button"
          onClick={() => navigate('/stars')}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-white/20 px-4 py-3 text-sm font-extrabold text-white transition hover:bg-white/30 active:scale-[0.99]"
        >
          ⭐ Stars bilan Coin olish
          <Icon name="right" className="h-4 w-4" />
        </button>
      </div>

      {/* Daily quests */}
      <Section title="📋 Kunlik vazifalar" action={<Pill tone="amber">Har kuni yangilanadi</Pill>}>
        <div className="space-y-2.5">
          {quests.map((q) => {
            const done = (qs.progress[q.counter] ?? 0) >= q.target;
            const claimed = qs.claimed.includes(q.id);
            return (
              <Card key={q.id} className={cx('!p-3.5', claimed && 'opacity-70')}>
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-2xl dark:bg-amber-500/20">{q.counter === 'tutor' ? <LingoIcon size={34} /> : <Glyph emoji={q.emoji} size={26} />}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold">{q.title}</p>
                    <ProgressBar
                      value={pct(Math.min(qs.progress[q.counter] ?? 0, q.target), q.target)}
                      className="mt-1.5 h-2"
                      color="bg-gradient-to-r from-amber-400 to-orange-400"
                      label={q.title}
                    />
                    <p className="mt-1 text-[11px] font-semibold text-muted">{Math.min(qs.progress[q.counter] ?? 0, q.target)}/{q.target}</p>
                  </div>
                  <div className="shrink-0 text-center">
                    <CoinPill price={q.coins} />
                    <Button
                      size="sm"
                      variant={claimed ? 'secondary' : 'success'}
                      className="mt-2"
                      disabled={claimed || !done}
                      icon={claimed ? 'check' : undefined}
                      onClick={() => claimQuest(q.id)}
                    >
                      {claimed ? 'Olingan' : 'Olish'}
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      </Section>

      {/* Catalog */}
      <Section title="🎁 Katalog">
        <Tabs<TabId>
          value={tab}
          onChange={setTab}
          tabs={[
            { id: 'frames', label: 'Ramkalar', icon: 'sparkles' },
            { id: 'avatars', label: 'Avatrlar', icon: 'user' },
            { id: 'names', label: 'Ism uslubi', icon: 'zap' },
            { id: 'titles', label: 'Titullar', icon: 'trophy' },
            { id: 'gifts', label: 'Sovg‘alar', icon: 'gift' },
          ]}
        />

        {tab === 'frames' && (
          <div className="mt-4 space-y-4">
            <div>
              <h3 className="mb-2 text-xs font-extrabold uppercase tracking-wide text-muted">Oddiy</h3>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {FRAMES.filter((f) => f.tier === 'oddiy').map((f) => <FrameCard key={f.id} item={f} avatarEmoji={avatarEmoji} />)}
              </div>
            </div>
            <div>
              <h3 className="mb-2 text-xs font-extrabold uppercase tracking-wide text-muted">Premium ✨</h3>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {FRAMES.filter((f) => f.tier === 'premium').map((f) => <FrameCard key={f.id} item={f} avatarEmoji={avatarEmoji} />)}
              </div>
            </div>
            <p className="text-xs text-muted">Ramkalar {FRAME_DAYS} kun davom etadi. Muddati tugasa, bir xil narxga “Yangilash” mumkin. Reyting ramkalari esa Profil sahifasida — ular Coin bilan sotilmaydi, reyting yetganda o‘zi ochiladi.</p>
          </div>
        )}

        {tab === 'avatars' && (
          <div className="mt-4 space-y-4">
            <div>
              <h3 className="mb-2 text-xs font-extrabold uppercase tracking-wide text-muted">Bepul</h3>
              <div className="grid grid-cols-4 gap-2.5 sm:grid-cols-8">
                {FREE_AVATARS.map((e) => {
                  const active = (s.shop.equipped.avatar ?? '🙂') === e;
                  return (
                    <button
                      key={e}
                      type="button"
                      onClick={() => { haptic('light'); equipAvatar(e); }}
                      className={cx(
                        'flex flex-col items-center gap-1 rounded-2xl border p-2.5 text-center transition',
                        active ? 'border-sky-500 bg-sky-50 dark:bg-sky-500/15' : 'border-line bg-surface hover:border-sky-300',
                      )}
                    >
                      <FramedEmoji emoji={e} frameCls="frame-none" size={44} />
                      <span className="text-[10px] font-bold">{active ? 'Tanlangan' : 'Tanlash'}</span>
                    </button>
                  );
                })}
              </div>
            </div>
            <div>
              <h3 className="mb-2 text-xs font-extrabold uppercase tracking-wide text-muted">Premium</h3>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {PREMIUM_AVATARS.map((a) => {
                  const owned = isOwnedActive(a.id);
                  const equipped = s.shop.equipped.avatar === a.emoji;
                  const affordable = s.coins.balance >= a.price;
                  return (
                    <Card key={a.id} className="!p-3.5 text-center">
                      <div className="flex justify-center"><FramedEmoji emoji={a.emoji} frameCls="frame-none" size={60} mine={false} /></div>
                      <p className="mt-2 truncate text-sm font-bold">{a.name}</p>
                      <div className="mt-1.5 flex justify-center"><CoinPill price={a.price} /></div>
                      <div className="mt-3">
                        {owned ? (
                          <Button size="sm" variant="secondary" disabled={equipped} icon={equipped ? 'check' : undefined} onClick={() => { haptic('light'); equipAvatar(a.emoji); }}>
                            {equipped ? 'Tanlangan' : 'Tanlash'}
                          </Button>
                        ) : (
                          <Button size="sm" disabled={!affordable} onClick={() => buyAvatar(a)}>
                            {affordable ? 'Sotib olish' : <><Icon name="lock" className="h-3.5 w-3.5" /> Yopiq</>}
                          </Button>
                        )}
                      </div>
                    </Card>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {tab === 'names' && (
          <div className="mt-4 space-y-4">
            {/* live preview of the learner's own name */}
            <Card className="text-center">
              <p className="text-xs font-bold uppercase tracking-wide text-muted">Ko‘rinish</p>
              <p className={cx('mt-1.5 truncate text-3xl font-extrabold', nameCls)}>{myName}</p>
              {(s.shop.equipped.nameColor || s.shop.equipped.nameFx) && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="mt-2"
                  onClick={() => { equipNameColor(undefined); equipNameFx(undefined); toast('Ism uslubi yechildi', 'info'); }}
                >
                  Hammasini yechish
                </Button>
              )}
            </Card>

            <div>
              <h3 className="mb-2 text-xs font-extrabold uppercase tracking-wide text-muted">Ranglar</h3>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {NAME_COLORS.map((c) => {
                  const owned = isOwnedActive(c.id);
                  const expired = !!s.shop.owned[c.id] && !owned;
                  const equipped = s.shop.equipped.nameColor === c.id;
                  const affordable = s.coins.balance >= c.price;
                  const fx = nameFxById(s.shop.equipped.nameFx);
                  const preview = cx('nm-grad', c.cls, fx?.cls);
                  return (
                    <Card key={c.id} className={cx('!p-3.5 text-center', equipped && '!border-sky-400')}>
                      <p className={cx('truncate text-xl font-extrabold', preview)}>{myName}</p>
                      <p className="mt-1 truncate text-xs font-bold">{c.name}</p>
                      <div className="mt-1.5 flex items-center justify-center gap-1.5">
                        <CoinPill price={c.price} />
                        <Pill tone="neutral">{NAME_STYLE_DAYS} kun</Pill>
                      </div>
                      <div className="mt-2.5">
                        {owned ? (
                          equipped ? (
                            <Button size="sm" variant="secondary" disabled icon="check">Taqilgan</Button>
                          ) : (
                            <Button size="sm" variant="secondary" onClick={() => { haptic('light'); equipNameColor(c.id); }}>Taqish</Button>
                          )
                        ) : (
                          <Button size="sm" disabled={!affordable} onClick={() => buyNameStyle(c, 'nameColor')}>
                            {affordable ? (expired ? 'Yangilash' : 'Sotib olish') : <><Icon name="lock" className="h-3.5 w-3.5" /> Yopiq</>}
                          </Button>
                        )}
                      </div>
                    </Card>
                  );
                })}
              </div>
            </div>

            <div>
              <h3 className="mb-2 text-xs font-extrabold uppercase tracking-wide text-muted">Effektlar</h3>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {NAME_FXS.map((f) => {
                  const owned = isOwnedActive(f.id);
                  const expired = !!s.shop.owned[f.id] && !owned;
                  const equipped = s.shop.equipped.nameFx === f.id;
                  const affordable = s.coins.balance >= f.price;
                  const color = nameColorById(s.shop.equipped.nameColor);
                  const preview = cx(color && 'nm-grad', color?.cls, f.cls);
                  return (
                    <Card key={f.id} className={cx('!p-3.5 text-center', equipped && '!border-sky-400')}>
                      <p className={cx('truncate text-xl font-extrabold', preview)}>{myName}</p>
                      <p className="mt-1 truncate text-xs font-bold">{f.name}</p>
                      <div className="mt-1.5 flex items-center justify-center gap-1.5">
                        <CoinPill price={f.price} />
                        <Pill tone="neutral">{NAME_STYLE_DAYS} kun</Pill>
                      </div>
                      <div className="mt-2.5">
                        {owned ? (
                          equipped ? (
                            <Button size="sm" variant="secondary" disabled icon="check">Taqilgan</Button>
                          ) : (
                            <Button size="sm" variant="secondary" onClick={() => { haptic('light'); equipNameFx(f.id); }}>Taqish</Button>
                          )
                        ) : (
                          <Button size="sm" disabled={!affordable} onClick={() => buyNameStyle(f, 'nameFx')}>
                            {affordable ? (expired ? 'Yangilash' : 'Sotib olish') : <><Icon name="lock" className="h-3.5 w-3.5" /> Yopiq</>}
                          </Button>
                        )}
                      </div>
                    </Card>
                  );
                })}
              </div>
            </div>

            <p className="text-xs text-muted">Ism effektlari {NAME_STYLE_DAYS} kun davom etadi — muddati tugasa, bir xil narxga “Yangilash” mumkin. Ushbu uslub sizning ismingiz har joyda ko‘rinadi: Profil, Dashboard va jang maydonida.</p>
          </div>
        )}

        {tab === 'titles' && (
          <div className="mt-4 space-y-2.5">
            <p className="text-xs text-muted">Titul Profil sahifasida ismingiz ostida ko‘rinadi. Faqat bittasini taqish mumkin.</p>
            {TITLES.map((t) => {
              const owned = isOwnedActive(t.id);
              const equipped = s.shop.equipped.title === t.id;
              const affordable = s.coins.balance >= t.price;
              return (
                <Card key={t.id} className="flex items-center gap-3 !p-3.5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold">{t.name}</p>
                    <div className="mt-1"><CoinPill price={t.price} /></div>
                  </div>
                  {owned ? (
                    equipped ? (
                      <Button size="sm" variant="secondary" disabled icon="check">Taqilgan</Button>
                    ) : (
                      <Button size="sm" variant="secondary" onClick={() => { haptic('light'); equipTitle(t.id); }}>Taqish</Button>
                    )
                  ) : (
                    <Button size="sm" disabled={!affordable} onClick={() => buyTitle(t)}>
                      {affordable ? 'Sotib olish' : <><Icon name="lock" className="h-3.5 w-3.5" /> Yopiq</>}
                    </Button>
                  )}
                </Card>
              );
            })}
            {s.shop.equipped.title && (
              <Button variant="ghost" size="sm" onClick={() => { haptic('light'); equipTitle(undefined); }}>
                Titulni yechish
              </Button>
            )}
          </div>
        )}

        {tab === 'gifts' && (
          <div className="mt-4 space-y-3">
            {/* Mystery chest */}
            <div className="relative overflow-hidden rounded-[1.75rem] bg-gradient-to-br from-fuchsia-500 to-purple-600 p-5 text-white shadow-lg shadow-purple-500/25">
              <div className="flex items-center gap-4">
                <div className="bounce-soft text-6xl">🎁</div>
                <div className="min-w-0 flex-1">
                  <h3 className="text-lg font-extrabold">Sirli quti</h3>
                  <p className="text-sm text-purple-100">Coin, XP, muzlatgich — hatto do‘kondagi tasodifiy buyumlar: avatar, titul, ramka va ism uslublari chiqishi mumkin!</p>
                  <div className="mt-2 flex items-center gap-2">
                    <CoinPill price={CHEST_PRICE} />
                    <Button size="sm" variant="secondary" className="!bg-white/20 !text-white border-0 hover:!bg-white/30" disabled={s.coins.balance < CHEST_PRICE} onClick={handleOpenChest}>
                      {s.coins.balance < CHEST_PRICE ? <><Icon name="lock" className="h-3.5 w-3.5" /> Yopiq</> : 'Ochish'}
                    </Button>
                  </div>
                </div>
              </div>
            </div>

            {/* 2x XP booster */}
            <Card className="flex items-center gap-3.5">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-2xl dark:bg-amber-500/20">⚡</span>
              <div className="min-w-0 flex-1">
                <p className="font-bold">2x XP — {XP_BOOST_HOURS} soat</p>
                <p className="text-xs text-muted">Barcha mashqlardan olinadigan XP ikki barobar bo‘ladi.</p>
                {boosted && <Pill tone="green" className="mt-1">Faol · {boostLeft} soat qoldi</Pill>}
              </div>
              <div className="shrink-0 text-right">
                <CoinPill price={XP_BOOST_PRICE} />
                <Button size="sm" className="mt-2" disabled={boosted || s.coins.balance < XP_BOOST_PRICE} onClick={buyXpBoost}>
                  {boosted ? 'Faol' : 'Yoqish'}
                </Button>
              </div>
            </Card>

            {/* Store 2.0: premium profile backgrounds (incl. your-own-photo custom bg) */}
            {BG_ITEMS.map((b) => {
              const owned = isOwnedActive(b.id);
              const active = s.settings.bg === b.style;
              const isCustom = b.style === 'custom';
              return (
                <Card key={b.id} className="flex items-center gap-3.5">
                  <span
                    className={cx('h-12 w-12 shrink-0 rounded-2xl border border-line', isCustom && 'grid place-items-center text-xl')}
                    style={isCustom
                      ? (s.settings.customBg ? { backgroundImage: `url(${s.settings.customBg})`, backgroundSize: 'cover', backgroundPosition: 'center' } : { background: 'linear-gradient(135deg,#a78bfa,#38bdf8)' })
                      : { background: b.style === 'aurora' ? 'linear-gradient(135deg,#a5f3fc,#818cf8 45%,#e879f9)' : 'linear-gradient(160deg,#c4b5fd,#818cf8 50%,#38bdf8)' }}
                  >
                    {isCustom && !s.settings.customBg ? '📷' : null}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-bold">{b.name} <Pill tone="violet" className="ml-1">premium</Pill></p>
                    <p className="text-xs text-muted">
                      {isCustom
                        ? (owned ? 'Sizniki — o‘z rasmingizni yuklang.' : 'O‘z rasmingizni butun ilova foni qiling!')
                        : owned ? 'Sizniki — doimiy.' : 'Doimiy ochiladigan chiroyli orqa fon.'}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <CoinPill price={b.price} />
                    {isCustom && owned ? (
                      <Button size="sm" className="mt-2" icon="user" onClick={() => bgFileRef.current?.click()}>
                        {s.settings.customBg ? 'Rasmni almashtirish' : 'Rasm yuklash'}
                      </Button>
                    ) : (
                      <Button size="sm" className="mt-2" disabled={!owned && s.coins.balance < b.price} onClick={() => buyBg(b)}>
                        {owned ? (active ? 'Tanlangan' : 'Tanlash') : 'Sotib olish'}
                      </Button>
                    )}
                  </div>
                </Card>
              );
            })}
            <input ref={bgFileRef} type="file" accept="image/*" className="hidden" onChange={(e) => void onShopBgPicked(e)} />

            {/* Streak freeze */}
            <Card className="flex items-center gap-3.5">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-sky-100 text-2xl dark:bg-sky-500/20">🧊</span>
              <div className="min-w-0 flex-1">
                <p className="font-bold">Kunlik seriya muzlatgichi</p>
                <p className="text-xs text-muted">Bir kun o‘qimasangiz ham seriyangiz uzilmaydi (avtomatik ishlaydi). Hozirda: <b>{s.shop.streakFreezes} ta</b></p>
              </div>
              <div className="shrink-0 text-right">
                <CoinPill price={FREEZE_PRICE} />
                <Button size="sm" className="mt-2" disabled={s.coins.balance < FREEZE_PRICE} onClick={buyFreeze}>Sotib olish</Button>
              </div>
            </Card>
          </div>
        )}
      </Section>

      {/* Chest opening modal */}
      <Modal open={!!chest} onClose={() => setChest(null)} title={chest?.phase === 'done' ? 'Qutidan chiqdi!' : 'Quti ochildi'}>
        {chest && (
          <div className="py-2 text-center">
            {chest.phase === 'shake' ? (
              <div className="chest-shake mx-auto text-8xl">🎁</div>
            ) : (
              <>
                <Confetti />
                <div className="pop-in mx-auto text-8xl"><Glyph emoji={REWARD_EMOJI[chest.reward.kind]} size={92} /></div>
                <p className="mt-3 text-2xl font-black">{chestRewardText(chest.reward)}</p>
                <p className="mt-1 text-sm text-muted">Omadingiz keldi! Ertaga yana bir quti ochingiz bo‘ladi 😉</p>
                <Button className="mt-5" full onClick={() => setChest(null)}>Ajoyib!</Button>
              </>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}

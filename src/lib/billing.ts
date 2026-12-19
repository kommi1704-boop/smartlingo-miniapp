// Client helpers for the Telegram Stars Coin Store (/api/payments).
//
// Flow: the client asks the server for a REAL Telegram invoice link (XTR), opens it
// with WebApp.openInvoice(), and Telegram collects the Stars. The bot webhook validates
// pre_checkout_query and, on successful_payment, records the credit in the payments
// ledger (atomic claim — exactly once). The client then pulls the ledger, adds the
// coins to its EXISTING wallet (state.coins.balance via the usual addCoins action) and
// acknowledges — so the credit also survives a new device and never double-applies.
//
// Everything degrades gracefully outside Telegram: the store page shows a notice.
import { BASE } from './api';
import { canUseTelegramFeatures, hasSession, isTelegram, onTgEvent, tg, tgInitData } from './telegram';
import { addCoins } from '../store/actions';
import { toast } from '../store/ui';

// ===== Catalog — keep in sync with api/payments.ts PACKAGES (tests cross-check both) =====
export interface CoinPackage {
  id: string;
  label: string;
  coins: number;
  stars: number;
  popular?: boolean;
  maxPerUser?: number;
  tinyLeft?: number;
}

export const PACKAGES: CoinPackage[] = [
  { id: 'tiny', label: 'Tiny Pack', coins: 10, stars: 1, maxPerUser: 3 },
  { id: 'starter', label: 'Starter Pack', coins: 100, stars: 15 },
  { id: 'popular', label: 'Popular Pack', coins: 350, stars: 45, popular: true },
  { id: 'pro', label: 'Pro Pack', coins: 850, stars: 99 },
  { id: 'mega', label: 'Mega Pack', coins: 2000, stars: 199 },
  { id: 'ultimate', label: 'Ultimate Pack', coins: 5000, stars: 399 },
];

export type PaymentStatus = 'pending' | 'succeeded' | 'failed' | 'refunded';

export interface PaymentHistoryItem {
  id: string;
  packageId: string;
  coins: number;
  stars: number;
  status: PaymentStatus;
  date: string;
}

export interface CoinGrant {
  id: string; // "gr_..." — server-side gift (referral rewards today, campaigns later)
  coins: number;
  source: string; // 'referral_invite' | 'referral_bonus'
}

export interface BillingInfo {
  enabled: boolean;
  packages?: CoinPackage[];
  tinyLeft?: number;
  history?: PaymentHistoryItem[];
  pending?: { id: string; coins: number; packageId: string }[];
  grants?: CoinGrant[];
  /** Referral stats for the invite card. */
  ref?: { invited: number; earned: number };
  /** Bot username from getMe — used to build t.me/<bot>?start=ref<uid> invite links. */
  botUsername?: string | null;
}

const headers = () => ({ 'Content-Type': 'application/json', 'X-Telegram-Init-Data': tgInitData() });

// IDs of payments this device has already added to the wallet (second line of defence
// against double-crediting; the server's `acked` flag is the primary guard).
const APPLIED_KEY = 'smartlingo:pays-applied';

function appliedList(): string[] {
  try {
    const raw = window.localStorage.getItem(APPLIED_KEY);
    const arr = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(arr) ? arr.filter((x): x is string => typeof x === 'string').slice(-100) : [];
  } catch {
    return [];
  }
}

function markApplied(id: string): void {
  try {
    const next = [...appliedList(), id].slice(-100);
    window.localStorage.setItem(APPLIED_KEY, JSON.stringify(next));
  } catch {
    /* private mode — the server ack still protects */
  }
}

export const billingAvailable = (info: BillingInfo): boolean => info.enabled === true;

/** Fetches packages + history + unacknowledged credits. Throws on non-configuration errors. */
export async function fetchBilling(): Promise<BillingInfo> {
  const r = await fetch(`${BASE}/api/payments`, { headers: headers() });
  if (!r.ok) {
    let code = `http_${r.status}`;
    try {
      const j = (await r.json()) as { error?: string };
      if (j?.error) code = String(j.error);
    } catch {
      /* ignore */
    }
    throw new Error(code);
  }
  return (await r.json()) as BillingInfo;
}

/**
 * Adds every not-yet-applied credit (paid Stars purchases AND coin gifts such as
 * referral rewards) to the existing coin wallet, exactly once per id (per device),
 * then acks the server. Returns the total coins credited by THIS call.
 */
export async function applyPendingCredits(info: BillingInfo, opts: { notify?: boolean } = {}): Promise<number> {
  if (!hasSession()) return 0;
  const pending = info.pending ?? [];
  const grants = info.grants ?? [];
  if (pending.length === 0 && grants.length === 0) return 0;
  const done = appliedList();
  const freshPays = pending.filter((p) => p.coins > 0 && !done.includes(p.id));
  const freshGrants = (grants ?? []).filter((g) => g.coins > 0 && !done.includes(g.id));
  if (freshPays.length === 0 && freshGrants.length === 0) {
    // already applied locally but maybe not acked — ack again, cheap and idempotent
    void ackIds(pending.map((p) => p.id));
    void ackGrantIds(grants.map((g) => g.id));
    return 0;
  }
  let payTotal = 0;
  let giftTotal = 0;
  let champTotal = 0;
  const payIds: string[] = [];
  const grantIds: string[] = [];
  for (const p of freshPays) {
    addCoins(p.coins, { silent: true });
    markApplied(p.id);
    payIds.push(p.id);
    payTotal += p.coins;
  }
  for (const g of freshGrants) {
    addCoins(g.coins, { silent: true });
    markApplied(g.id);
    grantIds.push(g.id);
    if ((g as { source?: string }).source === 'championship') champTotal += g.coins;
    else giftTotal += g.coins;
  }
  if (opts.notify !== false) {
    if (payTotal > 0) toast(`🪙 +${payTotal} Coin hisobingizga qo‘shildi — Stars to‘lovi tasdiqlandi`, 'success', 3600);
    if (champTotal > 0) toast(`🏆 +${champTotal} Coin hisobingizga qo‘shildi — haftalik chempionat mukofoti!`, 'success', 4200);
    if (giftTotal > 0) toast(`🎉 +${giftTotal} Coin hisobingizga qo‘shildi — do‘st taklifi mukofoti!`, 'success', 3600);
  }
  await ackIds(payIds);
  await ackGrantIds(grantIds);
  return payTotal + giftTotal;
}

async function ackIds(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  try {
    await fetch(`${BASE}/api/payments`, { method: 'POST', headers: headers(), body: JSON.stringify({ action: 'ack', ids }) });
  } catch {
    /* the next fetch will re-offer unacked ids — safe */
  }
}

/** Acknowledges applied coin gifts (same owner-guarded PATCH the server runs). */
async function ackGrantIds(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  try {
    await fetch(`${BASE}/api/payments`, { method: 'POST', headers: headers(), body: JSON.stringify({ action: 'ack_grants', ids }) });
  } catch {
    /* the next fetch will re-offer unacked grants — safe */
  }
}

/** One-shot check used at app start and when the store page opens. Returns credited coins. */
export async function checkPendingCredits(): Promise<number> {
  if (!hasSession()) return 0;
  try {
    const info = await fetchBilling();
    return await applyPendingCredits(info);
  } catch {
    return 0;
  }
}

/** Best-effort poll for ONE payment id (after a paid invoice closes). Returns true when it showed up. */
async function pollCredits(payId: string, tries = 10, delayMs = 700): Promise<boolean> {
  for (let i = 0; i < tries; i++) {
    await new Promise((res) => setTimeout(res, delayMs));
    try {
      const info = await fetchBilling();
      const hit = (info.pending ?? []).some((p) => p.id === payId);
      const paid = (info.history ?? []).some((h) => h.id === payId && (h.status === 'succeeded' || h.status === 'refunded'));
      if (hit || paid) {
        await applyPendingCredits(info);
        return true;
      }
    } catch {
      /* keep polling */
    }
  }
  return false;
}

// ===== Purchase =====

export type BuyResult = 'paid' | 'maybe_paid' | 'cancelled' | 'failed';

interface InvoiceClosedEvent {
  url?: string;
  status?: string;
}

/**
 * Opens a real Telegram Stars invoice for the package and resolves once the invoice
 * is closed. Credits are applied by the ledger check (poll) right after 'paid'.
 */
export async function buyPackage(packageId: string): Promise<BuyResult> {
  const inTelegram = isTelegram() && !!tg()?.openInvoice;
  // Browser (laptop/tablet) with a Telegram Login session: the Stars invoice opens in Telegram itself.
  if (!inTelegram && !canUseTelegramFeatures()) throw new Error('no_telegram');
  const r = await fetch(`${BASE}/api/payments`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify({ action: 'open', packageId }),
  });
  if (!r.ok) {
    let code = `http_${r.status}`;
    try {
      const j = (await r.json()) as { error?: string };
      if (j?.error) code = String(j.error);
    } catch {
      /* ignore */
    }
    throw new Error(code);
  }
  const { id: payId, url } = (await r.json()) as { id: string; url: string };

  if (!inTelegram) {
    // Telegram invoice links (t.me/$...) open the Telegram app / Telegram Web; there is no invoiceClosed event in a
    // normal browser, so we wait for the payment to land in the ledger (the bot webhook confirms it).
    const win = window.open(url, '_blank', 'noopener');
    if (!win) throw new Error('invoice_open_failed');
    const credited = await pollCredits(payId, 45, 2000);
    return credited ? 'paid' : 'maybe_paid';
  }

  const closed = new Promise<InvoiceClosedEvent>((resolve) => {
    const w = tg();
    if (!w) return resolve({ status: 'failed' });
    const handler = (data?: unknown) => {
      const ev = (data ?? {}) as InvoiceClosedEvent;
      if (!ev.url || ev.url === url) resolve(ev);
    };
    onTgEvent('invoiceClosed', handler);
  });

  const w = tg();
  try {
    w?.openInvoice?.(url);
  } catch {
    throw new Error('invoice_open_failed');
  }

  const ev = await closed;
  const status = ev.status ?? 'failed';

  if (status === 'paid') {
    // The webhook may take a moment — poll the ledger briefly; even if it is slow,
    // checkPendingCredits() at the next app start picks the credit up.
    const credited = await pollCredits(payId);
    return credited ? 'paid' : 'maybe_paid';
  }

  // closed without paying — tell the server so the history shows it
  try {
    await fetch(`${BASE}/api/payments`, {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify({ action: 'close', id: payId, status: status === 'cancelled' ? 'cancelled' : 'failed' }),
    });
  } catch {
    /* non-fatal */
  }
  return status === 'cancelled' ? 'cancelled' : 'failed';
}

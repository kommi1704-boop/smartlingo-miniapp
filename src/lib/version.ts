// App version + the "what's new" card. Bump APP_VERSION whenever WHATS_NEW changes:
// every learner whose settings.seenVersion differs sees the card once on the Dashboard.

export const APP_VERSION = '2.3.0';

export interface WhatsNewItem {
  icon: string; // Emo name
  title: string;
  text: string;
}

export const WHATS_NEW: WhatsNewItem[] = [
  { icon: 'sparkle', title: 'SmartLingo’da qish! ❄️', text: 'Qor yog‘yapti, fon qishga moslandi, Lingoning qalpog‘iga ham qor qo‘ndi. Xohlasangiz, Sozlamalarda o‘chirib qo‘yasiz.' },
  { icon: 'gift', title: 'Yangi yil archasi', text: 'Bosh sahifada archa paydo bo‘ldi: dekabrdan boshlab har bir o‘qigan kuningiz unga bitta o‘yinchoq qo‘shadi. 12 ta bo‘lsa, yulduz yonadi!' },
];

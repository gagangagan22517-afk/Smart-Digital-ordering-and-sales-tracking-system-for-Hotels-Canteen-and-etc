import type { OrderRecord } from '../types';

export type AnnouncementLanguageMode = 'kn-en' | 'kn' | 'en';

export interface KitchenVoiceSettings {
  enabled: boolean;
  languageMode: AnnouncementLanguageMode;
  rate: number;
  pitch: number;
  englishVoiceURI: string;
  kannadaVoiceURI: string;
  includeNotes: boolean;
}

export const VOICE_SETTINGS_STORAGE_KEY = 'agm_kitchen_voice_settings_v1';

export const DEFAULT_KITCHEN_VOICE_SETTINGS: KitchenVoiceSettings = {
  enabled: true,
  languageMode: 'kn-en',
  rate: 0.96,
  pitch: 1.0,
  englishVoiceURI: '',
  kannadaVoiceURI: '',
  includeNotes: true,
};

export const SAMPLE_ANNOUNCEMENT_ORDER: OrderRecord = {
  id: 'TEST-104',
  tableNumber: 4,
  items: [
    { id: 'sample-1', name: 'Masala Dosa', price: 120, quantity: 2, notes: 'Extra crisp' },
    { id: 'sample-2', name: 'Filter Coffee', price: 50, quantity: 1, notes: '' },
  ],
  subtotal: 290,
  tax: 14.5,
  total: 304.5,
  status: 'Pending',
  createdAt: Date.now(),
};

const KANNADA_CULINARY_TERMS: Record<string, string> = {
  masala: 'ಮಸಾಲಾ',
  dosa: 'ದೋಸೆ',
  ghee: 'ತುಪ್ಪದ',
  roast: 'ರೋಸ್ಟ್',
  plain: 'ಸಾದಾ',
  set: 'ಸೆಟ್',
  rava: 'ರವಾ',
  onion: 'ಈರುಳ್ಳಿ',
  uttapam: 'ಉತ್ತಪ್ಪಂ',
  idli: 'ಇಡ್ಲಿ',
  vada: 'ವಡೆ',
  wada: 'ವಡೆ',
  medu: 'ಮೆದು',
  bonda: 'ಬೋಂಡಾ',
  bhat: 'ಬಾತ್',
  bath: 'ಬಾತ್',
  khara: 'ಖಾರ',
  kesari: 'ಕೇಸರಿ',
  pongal: 'ಪೊಂಗಲ್',
  upma: 'ಉಪ್ಪಿಟ್ಟು',
  poori: 'ಪೂರಿ',
  puri: 'ಪೂರಿ',
  chapati: 'ಚಪಾತಿ',
  chapathi: 'ಚಪಾತಿ',
  parotta: 'ಪರೋಟಾ',
  paratha: 'ಪರೋಟಾ',
  roti: 'ರೋಟಿ',
  naan: 'ನಾನ್',
  kulcha: 'ಕುಲ್ಚಾ',
  butter: 'ಬಟರ್',
  garlic: 'ಬೆಳ್ಳುಳ್ಳಿ',
  paneer: 'ಪನೀರ್',
  tikka: 'ಟಿಕ್ಕಾ',
  biryani: 'ಬಿರಿಯಾನಿ',
  pulao: 'ಪಲಾವ್',
  pulav: 'ಪಲಾವ್',
  rice: 'ರೈಸ್',
  fried: 'ಫ್ರೈಡ್',
  jeera: 'ಜೀರಾ',
  curd: 'ಮೊಸರು',
  curry: 'ಕರಿ',
  gravy: 'ಗ್ರೇವಿ',
  dal: 'ದಾಲ್',
  tadka: 'ತಡ್ಕಾ',
  fry: 'ಫ್ರೈ',
  chilli: 'ಚಿಲ್ಲಿ',
  chili: 'ಚಿಲ್ಲಿ',
  manchurian: 'ಮಂಚೂರಿಯನ್',
  gobi: 'ಗೋಬಿ',
  mushroom: 'ಮಶ್ರೂಮ್',
  chicken: 'ಚಿಕನ್',
  mutton: 'ಮಟನ್',
  fish: 'ಫಿಶ್',
  egg: 'ಎಗ್',
  veg: 'ವೆಜ್',
  vegetarian: 'ವೆಜ್',
  special: 'ಸ್ಪೆಷಲ್',
  mini: 'ಮಿನಿ',
  thali: 'ತಾಲಿ',
  meals: 'ಮೀಲ್ಸ್',
  filter: 'ಫಿಲ್ಟರ್',
  coffee: 'ಕಾಫಿ',
  tea: 'ಚಹಾ',
  chai: 'ಚಹಾ',
  badam: 'ಬಾದಾಮ್',
  milk: 'ಹಾಲು',
  juice: 'ಜ್ಯೂಸ್',
  lime: 'ನಿಂಬೆ',
  lemon: 'ನಿಂಬೆ',
  mango: 'ಮಾವಿನ',
  lassi: 'ಲಸ್ಸಿ',
  buttermilk: 'ಮಜ್ಜಿಗೆ',
  water: 'ನೀರು',
  jamun: 'ಜಾಮೂನ್',
  gulab: 'ಗುಲಾಬ್',
  halwa: 'ಹಲ್ವಾ',
  payasam: 'ಪಾಯಸ',
  sweet: 'ಸ್ವೀಟ್',
  pepper: 'ಪೆಪ್ಪರ್',
  cheese: 'ಚೀಸ್',
  mysore: 'ಮೈಸೂರು',
  bangalore: 'ಬೆಂಗಳೂರು',
  bengaluru: 'ಬೆಂಗಳೂರು',
  south: 'ಸೌತ್',
  indian: 'ಇಂಡಿಯನ್',
  plate: 'ಪ್ಲೇಟ್',
  half: 'ಹಾಫ್',
  full: 'ಫುಲ್',
  combo: 'ಕಾಂಬೋ',
  sambar: 'ಸಾಂಬಾರ್',
  sambhar: 'ಸಾಂಬಾರ್',
  chutney: 'ಚಟ್ನಿ',
  rasam: 'ರಸಂ',
  papad: 'ಹಪ್ಪಳ',
  bisibele: 'ಬಿಸಿಬೇಳೆ',
  puliyogare: 'ಪುಳಿಯೋಗರೆ',
  chitranna: 'ಚಿತ್ರಾನ್ನ',
  ragi: 'ರಾಗಿ',
  mudde: 'ಮುದ್ದೆ',
  jolada: 'ಜೋಳದ',
  akki: 'ಅಕ್ಕಿ',
  neer: 'ನೀರ್',
  benne: 'ಬೆಣ್ಣೆ',
  open: 'ಓಪನ್',
  kaju: 'ಗೋಡಂಬಿ',
  palak: 'ಪಾಲಕ್',
  aloo: 'ಆಲೂ',
  matar: 'ಮಟರ್',
  kadai: 'ಕಡಾಯಿ',
  korma: 'ಕುರ್ಮಾ',
  tandoori: 'ತಂದೂರಿ',
  soup: 'ಸೂಪ್',
  salad: 'ಸಲಾಡ್',
  ice: 'ಐಸ್',
  cream: 'ಕ್ರೀಮ್',
  fresh: 'ಫ್ರೆಶ್',
  hot: 'ಬಿಸಿ',
  cold: 'ತಂಪು',
  extra: 'ಎಕ್ಸ್ಟ್ರಾ',
  crisp: 'ಗರಿಗರಿ',
  crispy: 'ಗರಿಗರಿ',
  spicy: 'ಖಾರ',
};

function clamp(num: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, num));
}

export function loadKitchenVoiceSettings(): KitchenVoiceSettings {
  if (typeof window === 'undefined') return DEFAULT_KITCHEN_VOICE_SETTINGS;
  try {
    const raw = window.localStorage.getItem(VOICE_SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_KITCHEN_VOICE_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<KitchenVoiceSettings>;
    const mode: AnnouncementLanguageMode =
      parsed.languageMode === 'kn' || parsed.languageMode === 'en' || parsed.languageMode === 'kn-en'
        ? parsed.languageMode
        : DEFAULT_KITCHEN_VOICE_SETTINGS.languageMode;

    return {
      enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : DEFAULT_KITCHEN_VOICE_SETTINGS.enabled,
      languageMode: mode,
      rate:
        typeof parsed.rate === 'number' && Number.isFinite(parsed.rate)
          ? clamp(Number(parsed.rate.toFixed(2)), 0.5, 1.75)
          : DEFAULT_KITCHEN_VOICE_SETTINGS.rate,
      pitch:
        typeof parsed.pitch === 'number' && Number.isFinite(parsed.pitch)
          ? clamp(Number(parsed.pitch.toFixed(2)), 0.5, 1.6)
          : DEFAULT_KITCHEN_VOICE_SETTINGS.pitch,
      englishVoiceURI: typeof parsed.englishVoiceURI === 'string' ? parsed.englishVoiceURI : '',
      kannadaVoiceURI: typeof parsed.kannadaVoiceURI === 'string' ? parsed.kannadaVoiceURI : '',
      includeNotes:
        typeof parsed.includeNotes === 'boolean'
          ? parsed.includeNotes
          : DEFAULT_KITCHEN_VOICE_SETTINGS.includeNotes,
    };
  } catch {
    return DEFAULT_KITCHEN_VOICE_SETTINGS;
  }
}

export function saveKitchenVoiceSettings(settings: KitchenVoiceSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(VOICE_SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function translateDishPhraseToKannada(text: string): string {
  return text.replace(/[A-Za-z]+/g, (word) => {
    const mapped = KANNADA_CULINARY_TERMS[word.toLowerCase()];
    return mapped ?? word;
  });
}

export function buildAnnouncementScripts(
  order: OrderRecord,
  includeNotes: boolean
): { english: string; kannada: string } {
  const englishTarget = order.tableNumber === 0 ? 'Parcel order' : `Table ${order.tableNumber}`;
  const englishItems = order.items
    .map((item) => {
      const noteSuffix = includeNotes && item.notes.trim() ? ` (${item.notes.trim()})` : '';
      return `${item.quantity} ${item.name}${noteSuffix}`;
    })
    .join(', ');

  const kannadaItems = order.items
    .map((item) => {
      const knName = translateDishPhraseToKannada(item.name);
      const noteSuffix =
        includeNotes && item.notes.trim()
          ? ` (ಸೂಚನೆ: ${translateDishPhraseToKannada(item.notes.trim())})`
          : '';
      return `${item.quantity} ${knName}${noteSuffix}`;
    })
    .join(', ');

  const english = `New order for ${englishTarget}: ${englishItems}.`;
  const kannada =
    order.tableNumber === 0
      ? `ಹೊಸ ಪಾರ್ಸೆಲ್ ಆರ್ಡರ್. ${kannadaItems}.`
      : `ಹೊಸ ಆರ್ಡರ್. ಟೇಬಲ್ ನಂಬರ್ ${order.tableNumber}. ${kannadaItems}.`;

  return { english, kannada };
}

export function isKannadaSpeechVoice(voice: SpeechSynthesisVoice): boolean {
  const lang = voice.lang.toLowerCase();
  const name = voice.name.toLowerCase();
  return lang.startsWith('kn') || name.includes('kannada') || name.includes('ಕನ್ನಡ');
}

export function resolveKannadaVoice(
  voices: SpeechSynthesisVoice[],
  preferredURI: string
): SpeechSynthesisVoice | null {
  if (preferredURI) {
    const chosen = voices.find((v) => v.voiceURI === preferredURI);
    if (chosen) return chosen;
  }
  return voices.find((v) => isKannadaSpeechVoice(v)) ?? null;
}

export function resolveEnglishVoice(
  voices: SpeechSynthesisVoice[],
  preferredURI: string
): SpeechSynthesisVoice | null {
  if (preferredURI) {
    const chosen = voices.find((v) => v.voiceURI === preferredURI);
    if (chosen) return chosen;
  }
  return (
    voices.find((v) => v.lang.toLowerCase() === 'en-in') ??
    voices.find((v) => v.lang.toLowerCase().startsWith('en')) ??
    null
  );
}

export function sortVoicesForKitchen(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice[] {
  return [...voices].sort((a, b) => {
    const score = (v: SpeechSynthesisVoice) => {
      const lang = v.lang.toLowerCase();
      if (isKannadaSpeechVoice(v)) return 0;
      if (lang === 'en-in') return 1;
      if (lang.startsWith('en')) return 2;
      if (lang.endsWith('-in')) return 3;
      return 4;
    };
    const diff = score(a) - score(b);
    return diff !== 0 ? diff : a.name.localeCompare(b.name);
  });
}

let sharedAudioCtx: AudioContext | null = null;
const activeUtterances = new Set<SpeechSynthesisUtterance>();

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx();
  }
  return sharedAudioCtx;
}

export async function unlockKitchenAudio(): Promise<boolean> {
  try {
    const ctx = getAudioContext();
    if (ctx && ctx.state === 'suspended') {
      await ctx.resume();
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.resume();
      window.speechSynthesis.getVoices();
    }
    return !ctx || ctx.state === 'running';
  } catch {
    return false;
  }
}

export function playKitchenChime(): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    const now = ctx.currentTime;
    const notes = [659.25, 880]; // E5 -> A5 crisp service bell
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.14);
      gain.gain.setValueAtTime(0.001, now + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.18, now + idx * 0.14 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.14 + 0.42);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 0.45);
    });
  } catch {
    // Ignore Web Audio errors when autoplay is restricted before gesture
  }
}

export function stopKitchenSpeech(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  activeUtterances.clear();
  window.speechSynthesis.cancel();
}

function enqueueUtterance(
  synth: SpeechSynthesis,
  text: string,
  lang: string,
  voice: SpeechSynthesisVoice | null,
  rate: number,
  pitch: number,
  onFallback?: () => void
): void {
  const utterance = new SpeechSynthesisUtterance(text);
  if (voice) {
    utterance.voice = voice;
    utterance.lang = voice.lang;
  } else {
    utterance.lang = lang;
  }
  utterance.rate = rate;
  utterance.pitch = pitch;

  activeUtterances.add(utterance);
  const cleanup = () => {
    activeUtterances.delete(utterance);
  };
  utterance.onend = cleanup;
  utterance.onerror = () => {
    cleanup();
    onFallback?.();
  };

  synth.speak(utterance);
}

export function speakKitchenOrderAnnouncement(
  order: OrderRecord,
  settings: KitchenVoiceSettings,
  options?: { interrupt?: boolean; force?: boolean; chime?: boolean }
): void {
  if (!settings.enabled && !options?.force) return;

  if (options?.chime !== false) {
    playKitchenChime();
  }

  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

  const synth = window.speechSynthesis;
  try {
    synth.resume();
  } catch {
    // Ignore resume errors
  }

  if (options?.interrupt) {
    activeUtterances.clear();
    synth.cancel();
  }

  const voices = synth.getVoices();
  const { english, kannada } = buildAnnouncementScripts(order, settings.includeNotes);
  const enVoice = resolveEnglishVoice(voices, settings.englishVoiceURI);
  const knVoice = resolveKannadaVoice(voices, settings.kannadaVoiceURI);

  const speakEnglish = () => {
    enqueueUtterance(synth, english, 'en-IN', enVoice, settings.rate, settings.pitch);
  };

  const speakKannada = (fallbackToEnglish: boolean) => {
    enqueueUtterance(
      synth,
      kannada,
      'kn-IN',
      knVoice,
      settings.rate,
      settings.pitch,
      fallbackToEnglish ? speakEnglish : undefined
    );
  };

  if (settings.languageMode === 'en') {
    speakEnglish();
  } else if (settings.languageMode === 'kn') {
    speakKannada(true);
  } else {
    speakEnglish();
    speakKannada(false);
  }
}

export function speakVoiceActivatedPrompt(settings: KitchenVoiceSettings): void {
  void unlockKitchenAudio();
  playKitchenChime();

  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  const synth = window.speechSynthesis;
  try {
    synth.resume();
  } catch {
    // Ignore
  }
  activeUtterances.clear();
  synth.cancel();
  const voices = synth.getVoices();

  if (settings.languageMode === 'en' || settings.languageMode === 'kn-en') {
    const enVoice = resolveEnglishVoice(voices, settings.englishVoiceURI);
    enqueueUtterance(
      synth,
      'Kitchen voice announcements enabled',
      'en-IN',
      enVoice,
      settings.rate,
      settings.pitch
    );
  }

  if (settings.languageMode === 'kn' || settings.languageMode === 'kn-en') {
    const knVoice = resolveKannadaVoice(voices, settings.kannadaVoiceURI);
    enqueueUtterance(
      synth,
      'ಕಿಚನ್ ಧ್ವನಿ ಪ್ರಕಟಣೆಗಳು ಚಾಲನೆಯಲ್ಲಿವೆ',
      'kn-IN',
      knVoice,
      settings.rate,
      settings.pitch
    );
  }
}

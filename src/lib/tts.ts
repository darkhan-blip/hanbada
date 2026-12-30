export const SPEECH_RATES = [0.7, 0.85, 1.0, 1.15] as const;

export interface KoreanVoiceOption {
  voiceURI: string;
  name: string;
  lang: string;
  localService: boolean;
}

let cachedVoices: SpeechSynthesisVoice[] = [];
let sequenceAbortController: { aborted: boolean } | null = null;

function scoreKoreanVoice(v: SpeechSynthesisVoice): number {
  const name = v.name.toLowerCase();
  let score = 0;
  if (v.lang.toLowerCase() === 'ko-kr' || v.lang.toLowerCase() === 'ko_kr') score += 50;
  else if (v.lang.toLowerCase().startsWith('ko')) score += 30;
  else return -1;

  // Prefer natural neural / studio voices
  if (name.includes('natural') || name.includes('neural') || name.includes('online')) score += 35;
  if (name.includes('sunhi') || name.includes('injoon')) score += 30; // Microsoft Neural KR
  if (name.includes('google') && name.includes('한국')) score += 28;
  if (name.includes('yuna') || name.includes('sora')) score += 25; // Apple macOS/iOS KR
  if (name.includes('heami')) score += 15;
  if (!v.localService) score += 5;
  return score;
}

export function isSpeechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function getKoreanVoices(): SpeechSynthesisVoice[] {
  if (!isSpeechSupported()) return [];
  const all = window.speechSynthesis.getVoices();
  if (all.length > 0) cachedVoices = all;
  return cachedVoices
    .filter((v) => v.lang.toLowerCase().startsWith('ko'))
    .sort((a, b) => scoreKoreanVoice(b) - scoreKoreanVoice(a));
}

export function listKoreanVoiceOptions(): KoreanVoiceOption[] {
  return getKoreanVoices().map((v) => ({
    voiceURI: v.voiceURI,
    name: v.name,
    lang: v.lang,
    localService: v.localService,
  }));
}

export function pickBestKoreanVoice(preferredURI?: string): SpeechSynthesisVoice | null {
  const voices = getKoreanVoices();
  if (voices.length === 0) return null;
  if (preferredURI) {
    const exact = voices.find((v) => v.voiceURI === preferredURI);
    if (exact) return exact;
  }
  return voices[0];
}

export function stopSpeaking(): void {
  if (sequenceAbortController) {
    sequenceAbortController.aborted = true;
    sequenceAbortController = null;
  }
  if (isSpeechSupported()) {
    window.speechSynthesis.cancel();
  }
}

export function speakKorean(
  text: string,
  options?: {
    rate?: number;
    preferredVoiceURI?: string;
    onStart?: () => void;
    onEnd?: () => void;
    onError?: (err: string) => void;
  }
): void {
  if (!isSpeechSupported()) {
    options?.onError?.('Браузер не поддерживает Web Speech API для озвучки.');
    return;
  }
  const clean = text.trim();
  if (!clean) return;

  stopSpeaking();

  const utterance = new SpeechSynthesisUtterance(clean);
  utterance.lang = 'ko-KR';
  utterance.rate = Math.min(1.5, Math.max(0.5, options?.rate ?? 1.0));
  utterance.pitch = 1.0;

  const voice = pickBestKoreanVoice(options?.preferredVoiceURI);
  if (voice) {
    utterance.voice = voice;
  }

  utterance.onstart = () => options?.onStart?.();
  utterance.onend = () => options?.onEnd?.();
  utterance.onerror = (ev) => {
    if (ev.error === 'interrupted' || ev.error === 'canceled') {
      options?.onEnd?.();
      return;
    }
    options?.onError?.(`Ошибка озвучки: ${ev.error}`);
  };

  window.speechSynthesis.speak(utterance);
}

export async function speakKoreanSequence(
  lines: string[],
  options?: {
    rate?: number;
    preferredVoiceURI?: string;
    pauseMs?: number;
    onLineStart?: (index: number) => void;
    onComplete?: () => void;
  }
): Promise<void> {
  if (!isSpeechSupported() || lines.length === 0) {
    options?.onComplete?.();
    return;
  }

  stopSpeaking();
  const token = { aborted: false };
  sequenceAbortController = token;

  for (let i = 0; i < lines.length; i++) {
    if (token.aborted) break;
    options?.onLineStart?.(i);

    await new Promise<void>((resolve) => {
      const utterance = new SpeechSynthesisUtterance(lines[i]);
      utterance.lang = 'ko-KR';
      utterance.rate = options?.rate ?? 1.0;
      const voice = pickBestKoreanVoice(options?.preferredVoiceURI);
      if (voice) utterance.voice = voice;
      utterance.onend = () => resolve();
      utterance.onerror = () => resolve();
      window.speechSynthesis.speak(utterance);
    });

    if (token.aborted) break;
    if (i < lines.length - 1 && (options?.pauseMs ?? 450) > 0) {
      await new Promise((r) => setTimeout(r, options?.pauseMs ?? 450));
    }
  }

  if (!token.aborted) {
    sequenceAbortController = null;
    options?.onComplete?.();
  }
}

export function subscribeVoicesChanged(cb: () => void): () => void {
  if (!isSpeechSupported()) return () => {};
  const handler = () => {
    cachedVoices = window.speechSynthesis.getVoices();
    cb();
  };
  window.speechSynthesis.addEventListener('voiceschanged', handler);
  // Warm up voices list immediately
  cachedVoices = window.speechSynthesis.getVoices();
  return () => window.speechSynthesis.removeEventListener('voiceschanged', handler);
}

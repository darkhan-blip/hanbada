import type { AppSettings, DailyActivity, UserState, VocabItem } from '../types';

const DB_NAME = 'hanbada-korean-db';
const DB_VERSION = 1;
const STORE_NAME = 'state';
const STATE_KEY = 'user-state-v1';
const LS_FALLBACK_KEY = 'hanbada-user-state-v1';

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'system',
  speechRate: 1.0,
  preferredVoiceURI: '',
  defaultVocabMode: 'kr-ru',
  dailyGoals: {
    newWords: 15,
    reviews: 30,
    practiceTasks: 3,
  },
  leechThreshold: 3,
  geminiApiKey: '',
  geminiModel: 'gemini-3.8-flash',
  showKeyboardHint: true,
};

export function createDefaultUserState(): UserState {
  return {
    version: 1,
    srs: {},
    customVocab: [],
    masteredGrammarIds: [],
    completedConjugationIds: [],
    completedNuanceIds: [],
    completedListeningIds: [],
    completedPhoneticIds: [],
    completedWritingIds: [],
    writingDrafts: {},
    completedReadingIds: [],
    activityByDate: {},
    settings: { ...DEFAULT_SETTINGS, dailyGoals: { ...DEFAULT_SETTINGS.dailyGoals } },
    updatedAt: Date.now(),
  };
}

export function getLocalDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function ensureDailyActivity(
  activityByDate: Record<string, DailyActivity>,
  dateKey = getLocalDateKey()
): DailyActivity {
  const existing = activityByDate[dateKey];
  if (existing) return { ...existing };
  return {
    date: dateKey,
    newWords: 0,
    reviews: 0,
    grammarDrills: 0,
    listeningDone: 0,
    writingDone: 0,
    readingDone: 0,
    totalActions: 0,
  };
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function normalizeLoadedState(raw: Partial<UserState> | null | undefined): UserState {
  const def = createDefaultUserState();
  if (!raw || typeof raw !== 'object') return def;

  return {
    version: 1,
    srs: raw.srs && typeof raw.srs === 'object' ? raw.srs : {},
    customVocab: Array.isArray(raw.customVocab) ? raw.customVocab : [],
    masteredGrammarIds: Array.isArray(raw.masteredGrammarIds) ? raw.masteredGrammarIds : [],
    completedConjugationIds: Array.isArray(raw.completedConjugationIds) ? raw.completedConjugationIds : [],
    completedNuanceIds: Array.isArray(raw.completedNuanceIds) ? raw.completedNuanceIds : [],
    completedListeningIds: Array.isArray(raw.completedListeningIds) ? raw.completedListeningIds : [],
    completedPhoneticIds: Array.isArray(raw.completedPhoneticIds) ? raw.completedPhoneticIds : [],
    completedWritingIds: Array.isArray(raw.completedWritingIds) ? raw.completedWritingIds : [],
    writingDrafts: raw.writingDrafts && typeof raw.writingDrafts === 'object' ? raw.writingDrafts : {},
    completedReadingIds: Array.isArray(raw.completedReadingIds) ? raw.completedReadingIds : [],
    activityByDate: raw.activityByDate && typeof raw.activityByDate === 'object' ? raw.activityByDate : {},
    settings: {
      ...def.settings,
      ...(raw.settings || {}),
      dailyGoals: {
        ...def.settings.dailyGoals,
        ...(raw.settings?.dailyGoals || {}),
      },
    },
    updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : Date.now(),
  };
}

export async function loadUserState(): Promise<UserState> {
  // Try IndexedDB first
  try {
    const db = await openDB();
    const result = await new Promise<UserState | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(STATE_KEY);
      req.onsuccess = () => resolve(req.result as UserState | undefined);
      req.onerror = () => reject(req.error);
    });
    db.close();
    if (result) {
      return normalizeLoadedState(result);
    }
  } catch {
    // Fallback to localStorage below
  }

  try {
    const raw = localStorage.getItem(LS_FALLBACK_KEY);
    if (raw) {
      return normalizeLoadedState(JSON.parse(raw) as Partial<UserState>);
    }
  } catch {
    // Ignore parse/storage errors
  }

  return createDefaultUserState();
}

export async function saveUserState(state: UserState): Promise<void> {
  const payload: UserState = { ...state, updatedAt: Date.now() };
  try {
    localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(payload));
  } catch {
    // Quota or private mode
  }

  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(payload, STATE_KEY);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
    db.close();
  } catch {
    // IndexedDB unavailable, localStorage already wrote
  }
}

export interface BackupPayload {
  app: 'hanbada';
  schemaVersion: 1;
  exportedAt: string;
  state: UserState;
}

export function serializeBackup(state: UserState, includeApiKey = false): string {
  const safeState: UserState = {
    ...state,
    settings: {
      ...state.settings,
      geminiApiKey: includeApiKey ? state.settings.geminiApiKey : '',
    },
  };
  const payload: BackupPayload = {
    app: 'hanbada',
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    state: safeState,
  };
  return JSON.stringify(payload, null, 2);
}

export function parseBackupJson(jsonText: string): {
  valid: boolean;
  error?: string;
  state?: UserState;
  summary?: {
    srsCards: number;
    customWords: number;
    activeDays: number;
    masteredGrammar: number;
  };
} {
  try {
    const parsed = JSON.parse(jsonText) as Partial<BackupPayload> & Partial<UserState>;
    const rawState = parsed.app === 'hanbada' && parsed.state ? parsed.state : parsed;
    if (!rawState || typeof rawState !== 'object') {
      return { valid: false, error: 'Некорректная структура JSON-файла.' };
    }
    const hasExpectedKey =
      'srs' in rawState || 'customVocab' in rawState || 'activityByDate' in rawState || 'settings' in rawState;
    if (!hasExpectedKey) {
      return { valid: false, error: 'Файл не похож на резервную копию Hanbada.' };
    }
    const normalized = normalizeLoadedState(rawState);
    return {
      valid: true,
      state: normalized,
      summary: {
        srsCards: Object.keys(normalized.srs).length,
        customWords: normalized.customVocab.length,
        activeDays: Object.keys(normalized.activityByDate).length,
        masteredGrammar: normalized.masteredGrammarIds.length,
      },
    };
  } catch (err) {
    return {
      valid: false,
      error: `Ошибка разбора JSON: ${err instanceof Error ? err.message : 'неизвестная ошибка'}`,
    };
  }
}

export function mergeUserStates(current: UserState, incoming: UserState): UserState {
  const mergedSrs = { ...current.srs };
  for (const [id, card] of Object.entries(incoming.srs)) {
    const existing = mergedSrs[id];
    if (!existing || (card.lastReviewedAt ?? 0) >= (existing.lastReviewedAt ?? 0)) {
      mergedSrs[id] = card;
    }
  }

  const vocabByKorean = new Map<string, VocabItem>();
  for (const w of current.customVocab) vocabByKorean.set(w.korean.trim(), w);
  for (const w of incoming.customVocab) {
    if (!vocabByKorean.has(w.korean.trim())) {
      vocabByKorean.set(w.korean.trim(), w);
    }
  }

  const mergedActivity = { ...current.activityByDate };
  for (const [date, act] of Object.entries(incoming.activityByDate)) {
    const ex = mergedActivity[date];
    if (!ex || act.totalActions > ex.totalActions) {
      mergedActivity[date] = act;
    }
  }

  const uniq = (a: string[], b: string[]) => Array.from(new Set([...a, ...b]));

  return {
    version: 1,
    srs: mergedSrs,
    customVocab: Array.from(vocabByKorean.values()),
    masteredGrammarIds: uniq(current.masteredGrammarIds, incoming.masteredGrammarIds),
    completedConjugationIds: uniq(current.completedConjugationIds, incoming.completedConjugationIds),
    completedNuanceIds: uniq(current.completedNuanceIds ?? [], incoming.completedNuanceIds ?? []),
    completedListeningIds: uniq(current.completedListeningIds, incoming.completedListeningIds),
    completedPhoneticIds: uniq(current.completedPhoneticIds, incoming.completedPhoneticIds),
    completedWritingIds: uniq(current.completedWritingIds, incoming.completedWritingIds),
    writingDrafts: { ...current.writingDrafts, ...incoming.writingDrafts },
    completedReadingIds: uniq(current.completedReadingIds, incoming.completedReadingIds),
    activityByDate: mergedActivity,
    settings: {
      ...current.settings,
      ...incoming.settings,
      // Preserve existing API key if backup had empty one
      geminiApiKey: incoming.settings.geminiApiKey || current.settings.geminiApiKey,
      dailyGoals: {
        ...current.settings.dailyGoals,
        ...incoming.settings.dailyGoals,
      },
    },
    updatedAt: Date.now(),
  };
}

export function calculateStreak(activityByDate: Record<string, DailyActivity>): {
  currentStreak: number;
  bestStreak: number;
} {
  const activeDates = Object.values(activityByDate)
    .filter((d) => d.totalActions > 0)
    .map((d) => d.date)
    .sort();

  if (activeDates.length === 0) return { currentStreak: 0, bestStreak: 0 };

  const activeSet = new Set(activeDates);

  // Current streak (allowing today or yesterday to start)
  let currentStreak = 0;
  const cursor = new Date();
  const todayKey = getLocalDateKey(cursor);
  if (!activeSet.has(todayKey)) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (activeSet.has(getLocalDateKey(cursor))) {
    currentStreak++;
    cursor.setDate(cursor.getDate() - 1);
  }

  // Best streak across history
  let bestStreak = 0;
  let running = 0;
  let prevTime: number | null = null;

  for (const dateStr of activeDates) {
    const [y, m, d] = dateStr.split('-').map(Number);
    const t = new Date(y, m - 1, d).getTime();
    if (prevTime !== null && Math.round((t - prevTime) / (24 * 60 * 60 * 1000)) === 1) {
      running++;
    } else {
      running = 1;
    }
    if (running > bestStreak) bestStreak = running;
    prevTime = t;
  }

  return { currentStreak, bestStreak };
}

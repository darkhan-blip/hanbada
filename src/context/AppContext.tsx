import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { VOCABULARY } from '../data/vocabulary';
import { reviewSrsCard } from '../lib/srs';
import {
  createDefaultUserState,
  ensureDailyActivity,
  getLocalDateKey,
  loadUserState,
  mergeUserStates,
  saveUserState,
} from '../lib/storage';
import { applyThemePreference, computeNextQuickTheme, subscribeThemeSync } from '../lib/theme';
import { listKoreanVoiceOptions, speakKorean, stopSpeaking, subscribeVoicesChanged, type KoreanVoiceOption } from '../lib/tts';
import type { AppSettings, NavSection, SrsRating, UserState, VocabItem } from '../types';

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'info' | 'success' | 'error';
}

interface AppContextValue {
  state: UserState;
  isLoaded: boolean;
  activeSection: NavSection;
  setActiveSection: (section: NavSection) => void;
  allVocab: VocabItem[];
  koreanVoices: KoreanVoiceOption[];
  toast: ToastMessage | null;
  notify: (text: string, tone?: ToastMessage['tone']) => void;
  speak: (text: string, overrideRate?: number) => void;
  stopAudio: () => void;

  // Actions
  rateVocabCard: (wordId: string, rating: SrsRating) => void;
  addCustomWords: (items: VocabItem[]) => number;
  deleteCustomWord: (wordId: string) => void;
  toggleMasteredGrammar: (grammarId: string) => void;
  markConjugationDone: (taskId: string) => void;
  markNuanceDone: (taskId: string) => void;
  recordGrammarPractice: () => void;
  markListeningDone: (exerciseId: string) => void;
  markPhoneticDone: (cardId: string) => void;
  saveWritingDraft: (taskId: string, text: string) => void;
  markWritingDone: (taskId: string) => void;
  markReadingDone: (textId: string) => void;
  updateSettings: (partial: Partial<AppSettings>) => void;
  quickToggleTheme: () => void;
  importState: (incoming: UserState, mode: 'merge' | 'replace') => void;
  resetAllProgress: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<UserState>(() => createDefaultUserState());
  const [isLoaded, setIsLoaded] = useState(false);
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [koreanVoices, setKoreanVoices] = useState<KoreanVoiceOption[]>(() => listKoreanVoiceOptions());
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const saveTimerRef = useRef<number | null>(null);

  const notify = useCallback((text: string, tone: ToastMessage['tone'] = 'info') => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast({ id: Date.now(), text, tone });
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3400);
  }, []);

  // Load persisted state from IndexedDB / localStorage
  useEffect(() => {
    let active = true;
    loadUserState().then((loaded) => {
      if (!active) return;
      setState(loaded);
      applyThemePreference(loaded.settings.theme);
      setIsLoaded(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // Persist on changes (debounced 200ms)
  useEffect(() => {
    if (!isLoaded) return;
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      saveUserState(state);
    }, 180);
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, [state, isLoaded]);

  // Sync theme across tabs & OS changes
  useEffect(() => {
    return subscribeThemeSync((pref) => {
      setState((prev) => ({
        ...prev,
        settings: { ...prev.settings, theme: pref },
      }));
    });
  }, []);

  // Sync TTS voices when browser loads them asynchronously
  useEffect(() => {
    setKoreanVoices(listKoreanVoiceOptions());
    return subscribeVoicesChanged(() => {
      setKoreanVoices(listKoreanVoiceOptions());
    });
  }, []);

  // Stop speech when switching top-level section
  useEffect(() => {
    stopSpeaking();
    // Update document title for accessibility (WCAG 2.4.2)
    const titles: Record<NavSection, string> = {
      dashboard: 'Обзор · Hanbada',
      vocabulary: 'Словарь и SRS · Hanbada',
      grammar: 'Грамматика · Hanbada',
      listening: 'Аудирование и фонетика · Hanbada',
      writing: 'Письмо · Hanbada',
      reading: 'Чтение · Hanbada',
      settings: 'Настройки и бэкап · Hanbada',
    };
    document.title = titles[activeSection];
  }, [activeSection]);

  const allVocab = useMemo(() => {
    return [...state.customVocab, ...VOCABULARY];
  }, [state.customVocab]);

  const speak = useCallback(
    (text: string, overrideRate?: number) => {
      speakKorean(text, {
        rate: overrideRate ?? state.settings.speechRate,
        preferredVoiceURI: state.settings.preferredVoiceURI || undefined,
        onError: (msg) => notify(msg, 'error'),
      });
    },
    [state.settings.speechRate, state.settings.preferredVoiceURI, notify]
  );

  const stopAudio = useCallback(() => {
    stopSpeaking();
  }, []);

  const rateVocabCard = useCallback((wordId: string, rating: SrsRating) => {
    setState((prev) => {
      const existing = prev.srs[wordId];
      const wasNew = !existing || existing.status === 'new';
      const updatedCard = reviewSrsCard(existing, wordId, rating);
      const todayKey = getLocalDateKey();
      const todayAct = ensureDailyActivity(prev.activityByDate, todayKey);
      if (wasNew) todayAct.newWords += 1;
      else todayAct.reviews += 1;
      todayAct.totalActions += 1;

      return {
        ...prev,
        srs: { ...prev.srs, [wordId]: updatedCard },
        activityByDate: { ...prev.activityByDate, [todayKey]: todayAct },
      };
    });
  }, []);

  const addCustomWords = useCallback((items: VocabItem[]): number => {
    let addedCount = 0;
    setState((prev) => {
      const existingSet = new Set([
        ...VOCABULARY.map((v) => v.korean.trim()),
        ...prev.customVocab.map((v) => v.korean.trim()),
      ]);
      const fresh: VocabItem[] = [];
      for (const item of items) {
        const key = item.korean.trim();
        if (!key || existingSet.has(key)) continue;
        existingSet.add(key);
        fresh.push({ ...item, isCustom: true, createdAt: item.createdAt ?? Date.now() });
      }
      addedCount = fresh.length;
      if (fresh.length === 0) return prev;
      return {
        ...prev,
        customVocab: [...fresh, ...prev.customVocab],
      };
    });
    return addedCount;
  }, []);

  const deleteCustomWord = useCallback((wordId: string) => {
    setState((prev) => {
      const nextSrs = { ...prev.srs };
      delete nextSrs[wordId];
      return {
        ...prev,
        customVocab: prev.customVocab.filter((w) => w.id !== wordId),
        srs: nextSrs,
      };
    });
  }, []);

  const toggleMasteredGrammar = useCallback((grammarId: string) => {
    setState((prev) => {
      const exists = prev.masteredGrammarIds.includes(grammarId);
      const nextList = exists
        ? prev.masteredGrammarIds.filter((id) => id !== grammarId)
        : [...prev.masteredGrammarIds, grammarId];
      const todayKey = getLocalDateKey();
      const todayAct = ensureDailyActivity(prev.activityByDate, todayKey);
      if (!exists) {
        todayAct.grammarDrills += 1;
        todayAct.totalActions += 1;
      }
      return {
        ...prev,
        masteredGrammarIds: nextList,
        activityByDate: { ...prev.activityByDate, [todayKey]: todayAct },
      };
    });
  }, []);

  const markConjugationDone = useCallback((taskId: string) => {
    setState((prev) => {
      const nextList = prev.completedConjugationIds.includes(taskId)
        ? prev.completedConjugationIds
        : [...prev.completedConjugationIds, taskId];
      const todayKey = getLocalDateKey();
      const todayAct = ensureDailyActivity(prev.activityByDate, todayKey);
      todayAct.grammarDrills += 1;
      todayAct.totalActions += 1;
      return {
        ...prev,
        completedConjugationIds: nextList,
        activityByDate: { ...prev.activityByDate, [todayKey]: todayAct },
      };
    });
  }, []);

  const markNuanceDone = useCallback((taskId: string) => {
    setState((prev) => {
      const cur = prev.completedNuanceIds ?? [];
      const nextList = cur.includes(taskId) ? cur : [...cur, taskId];
      const todayKey = getLocalDateKey();
      const todayAct = ensureDailyActivity(prev.activityByDate, todayKey);
      todayAct.grammarDrills += 1;
      todayAct.totalActions += 1;
      return {
        ...prev,
        completedNuanceIds: nextList,
        activityByDate: { ...prev.activityByDate, [todayKey]: todayAct },
      };
    });
  }, []);

  const recordGrammarPractice = useCallback(() => {
    setState((prev) => {
      const todayKey = getLocalDateKey();
      const todayAct = ensureDailyActivity(prev.activityByDate, todayKey);
      todayAct.grammarDrills += 1;
      todayAct.totalActions += 1;
      return {
        ...prev,
        activityByDate: { ...prev.activityByDate, [todayKey]: todayAct },
      };
    });
  }, []);

  const markListeningDone = useCallback((exerciseId: string) => {
    setState((prev) => {
      const nextList = prev.completedListeningIds.includes(exerciseId)
        ? prev.completedListeningIds
        : [...prev.completedListeningIds, exerciseId];
      const todayKey = getLocalDateKey();
      const todayAct = ensureDailyActivity(prev.activityByDate, todayKey);
      todayAct.listeningDone += 1;
      todayAct.totalActions += 1;
      return {
        ...prev,
        completedListeningIds: nextList,
        activityByDate: { ...prev.activityByDate, [todayKey]: todayAct },
      };
    });
  }, []);

  const markPhoneticDone = useCallback((cardId: string) => {
    setState((prev) => {
      const nextList = prev.completedPhoneticIds.includes(cardId)
        ? prev.completedPhoneticIds
        : [...prev.completedPhoneticIds, cardId];
      const todayKey = getLocalDateKey();
      const todayAct = ensureDailyActivity(prev.activityByDate, todayKey);
      todayAct.listeningDone += 1;
      todayAct.totalActions += 1;
      return {
        ...prev,
        completedPhoneticIds: nextList,
        activityByDate: { ...prev.activityByDate, [todayKey]: todayAct },
      };
    });
  }, []);

  const saveWritingDraft = useCallback((taskId: string, text: string) => {
    setState((prev) => ({
      ...prev,
      writingDrafts: { ...prev.writingDrafts, [taskId]: text },
    }));
  }, []);

  const markWritingDone = useCallback((taskId: string) => {
    setState((prev) => {
      const nextList = prev.completedWritingIds.includes(taskId)
        ? prev.completedWritingIds
        : [...prev.completedWritingIds, taskId];
      const todayKey = getLocalDateKey();
      const todayAct = ensureDailyActivity(prev.activityByDate, todayKey);
      todayAct.writingDone += 1;
      todayAct.totalActions += 1;
      return {
        ...prev,
        completedWritingIds: nextList,
        activityByDate: { ...prev.activityByDate, [todayKey]: todayAct },
      };
    });
  }, []);

  const markReadingDone = useCallback((textId: string) => {
    setState((prev) => {
      const nextList = prev.completedReadingIds.includes(textId)
        ? prev.completedReadingIds
        : [...prev.completedReadingIds, textId];
      const todayKey = getLocalDateKey();
      const todayAct = ensureDailyActivity(prev.activityByDate, todayKey);
      todayAct.readingDone += 1;
      todayAct.totalActions += 1;
      return {
        ...prev,
        completedReadingIds: nextList,
        activityByDate: { ...prev.activityByDate, [todayKey]: todayAct },
      };
    });
  }, []);

  const updateSettings = useCallback((partial: Partial<AppSettings>) => {
    setState((prev) => {
      const nextSettings: AppSettings = {
        ...prev.settings,
        ...partial,
        dailyGoals: partial.dailyGoals
          ? { ...prev.settings.dailyGoals, ...partial.dailyGoals }
          : prev.settings.dailyGoals,
      };
      if (partial.theme) {
        applyThemePreference(partial.theme);
      }
      return { ...prev, settings: nextSettings };
    });
  }, []);

  const quickToggleTheme = useCallback(() => {
    setState((prev) => {
      const nextTheme = computeNextQuickTheme(prev.settings.theme);
      applyThemePreference(nextTheme);
      return { ...prev, settings: { ...prev.settings, theme: nextTheme } };
    });
  }, []);

  const importState = useCallback(
    (incoming: UserState, mode: 'merge' | 'replace') => {
      setState((prev) => {
        const next = mode === 'merge' ? mergeUserStates(prev, incoming) : incoming;
        applyThemePreference(next.settings.theme);
        return next;
      });
      notify(mode === 'merge' ? 'Данные объединены и сохранены.' : 'Резервная копия восстановлена.', 'success');
    },
    [notify]
  );

  const resetAllProgress = useCallback(() => {
    const fresh = createDefaultUserState();
    applyThemePreference(fresh.settings.theme);
    setState(fresh);
    notify('Весь прогресс сброшен.', 'info');
  }, [notify]);

  const value: AppContextValue = {
    state,
    isLoaded,
    activeSection,
    setActiveSection,
    allVocab,
    koreanVoices,
    toast,
    notify,
    speak,
    stopAudio,
    rateVocabCard,
    addCustomWords,
    deleteCustomWord,
    toggleMasteredGrammar,
    markConjugationDone,
    markNuanceDone,
    recordGrammarPractice,
    markListeningDone,
    markPhoneticDone,
    saveWritingDraft,
    markWritingDone,
    markReadingDone,
    updateSettings,
    quickToggleTheme,
    importState,
    resetAllProgress,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}

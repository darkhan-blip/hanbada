import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  Headphones,
  Play,
  Repeat,
  Square,
  Volume2,
} from 'lucide-react';
import { LISTENING_EXERCISES, PHONETIC_CARDS, PHONETIC_CATEGORIES } from '../../data/listening';
import { useApp } from '../../context/AppContext';
import { checkKoreanAnswer, type AnswerCheckResult } from '../../lib/koreanUtils';
import { speakKoreanSequence, SPEECH_RATES, stopSpeaking } from '../../lib/tts';
import type { PhoneticCategory, TopikLevel } from '../../types';
import { AudioButton } from '../common/AudioButton';
import { CharDiffView } from '../common/CharDiffView';
import { KoreanKeyboardHint } from '../common/KoreanKeyboardHint';

type ListeningTab = 'dictation' | 'dialogues' | 'phonetics';
type DialogueLayer = 'audio' | 'hangul' | 'translation';

export function ListeningView() {
  const { state, speak, markListeningDone, markPhoneticDone, updateSettings } = useApp();

  const [tab, setTab] = useState<ListeningTab>('dictation');
  const [levelFilter, setLevelFilter] = useState<TopikLevel | 'all'>('all');
  const [rate, setRate] = useState<number>(state.settings.speechRate);

  // Dictation state
  const dictations = useMemo(
    () =>
      LISTENING_EXERCISES.filter(
        (e) => e.type === 'dictation' && (levelFilter === 'all' || e.level === levelFilter)
      ),
    [levelFilter]
  );
  const [dictIdx, setDictIdx] = useState(0);
  const [dictInput, setDictInput] = useState('');
  const [dictResult, setDictResult] = useState<AnswerCheckResult | null>(null);
  const [shadowingOn, setShadowingOn] = useState(false);
  const shadowTimerRef = useRef<number | null>(null);

  // Dialogue state
  const dialogues = useMemo(
    () =>
      LISTENING_EXERCISES.filter(
        (e) => e.type === 'dialogue' && (levelFilter === 'all' || e.level === levelFilter)
      ),
    [levelFilter]
  );
  const [selectedDialogueId, setSelectedDialogueId] = useState(
    LISTENING_EXERCISES.find((e) => e.type === 'dialogue')?.id ?? ''
  );
  const [dialogueLayer, setDialogueLayer] = useState<DialogueLayer>('audio');
  const [playingLineIdx, setPlayingLineIdx] = useState<number | null>(null);

  // Phonetics state
  const [phoneticMode, setPhoneticMode] = useState<'quiz' | 'guide'>('quiz');
  const [phonCat, setPhonCat] = useState<PhoneticCategory | 'all'>('all');
  const [phonIdx, setPhonIdx] = useState(0);
  const [phonChoice, setPhonChoice] = useState<string | null>(null);

  const filteredPhonetics = useMemo(
    () => (phonCat === 'all' ? PHONETIC_CARDS : PHONETIC_CARDS.filter((c) => c.category === phonCat)),
    [phonCat]
  );

  const currentDict = dictations[dictIdx % Math.max(1, dictations.length)];
  const currentDialogue =
    dialogues.find((d) => d.id === selectedDialogueId) ?? dialogues[0];
  const currentPhon = filteredPhonetics[phonIdx % Math.max(1, filteredPhonetics.length)] ?? PHONETIC_CARDS[0];

  // Deterministic shuffled quiz choices for current phonetic card
  const phonOptions = useMemo(() => {
    const raw = [currentPhon.pronounced, ...currentPhon.distractors];
    return [...raw].sort((a, b) => a.localeCompare(b, 'ko'));
  }, [currentPhon]);

  // Shadowing loop effect
  useEffect(() => {
    if (!shadowingOn || tab !== 'dictation' || !currentDict?.textKr) {
      if (shadowTimerRef.current) window.clearInterval(shadowTimerRef.current);
      return;
    }
    speak(currentDict.textKr, rate);
    shadowTimerRef.current = window.setInterval(() => {
      speak(currentDict.textKr!, rate);
    }, 5200);
    return () => {
      if (shadowTimerRef.current) window.clearInterval(shadowTimerRef.current);
    };
  }, [shadowingOn, tab, currentDict, rate, speak]);

  // Clean up sequence playback on unmount/tab change
  useEffect(() => {
    return () => {
      stopSpeaking();
      setPlayingLineIdx(null);
    };
  }, [tab, selectedDialogueId]);

  const handleSpeedChange = (nextRate: number) => {
    setRate(nextRate);
    updateSettings({ speechRate: nextRate });
  };

  const handleCheckDictation = () => {
    if (!currentDict?.textKr) return;
    setShadowingOn(false);
    const res = checkKoreanAnswer(dictInput, [currentDict.textKr]);
    setDictResult(res);
    markListeningDone(currentDict.id);
  };

  const handlePlayDialogue = async () => {
    if (!currentDialogue?.lines) return;
    if (playingLineIdx !== null) {
      stopSpeaking();
      setPlayingLineIdx(null);
      return;
    }
    await speakKoreanSequence(
      currentDialogue.lines.map((l) => l.kr),
      {
        rate,
        preferredVoiceURI: state.settings.preferredVoiceURI || undefined,
        pauseMs: 650,
        onLineStart: (i) => setPlayingLineIdx(i),
        onComplete: () => {
          setPlayingLineIdx(null);
          markListeningDone(currentDialogue.id);
        },
      }
    );
  };

  const handlePickPhonetic = (opt: string) => {
    if (phonChoice) return;
    setPhonChoice(opt);
    speak(currentPhon.written, rate);
    if (opt === currentPhon.pronounced) {
      markPhoneticDone(currentPhon.id);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Аудирование и фонетика</h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Диктанты с посимвольным разбором, многослойные диалоги и тренажёр реального произношения.
          </p>
        </div>

        {/* Speed Selector */}
        <div className="flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white p-1 dark:border-zinc-800 dark:bg-[#14161b]">
          <span className="px-2 text-[11px] font-medium text-zinc-400">Скорость</span>
          {SPEECH_RATES.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => handleSpeedChange(r)}
              aria-pressed={rate === r}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                rate === r
                  ? 'bg-indigo-600 text-white'
                  : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800'
              }`}
            >
              {r}×
            </button>
          ))}
        </div>
      </div>

      {/* Tabs + Level filter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1 rounded-xl border border-zinc-200 bg-zinc-100/70 p-1 dark:border-zinc-800 dark:bg-zinc-900/70">
          {([
            { id: 'dictation', label: 'Диктант и Shadowing' },
            { id: 'dialogues', label: 'Диалоги (3 слоя)' },
            { id: 'phonetics', label: 'Фонетика и ассимиляция' },
          ] as { id: ListeningTab; label: string }[]).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                tab === t.id
                  ? 'bg-white text-zinc-950 shadow-xs dark:bg-zinc-800 dark:text-white'
                  : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab !== 'phonetics' && (
          <div className="flex flex-wrap gap-1">
            {(['all', 1, 2, 3, 4, 5] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => {
                  setLevelFilter(lvl);
                  setDictIdx(0);
                  setDictInput('');
                  setDictResult(null);
                }}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                  levelFilter === lvl
                    ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
                    : 'border border-zinc-200 bg-white text-zinc-600 dark:border-zinc-800 dark:bg-[#14161b] dark:text-zinc-400'
                }`}
              >
                {lvl === 'all' ? 'Все' : `${lvl} гып`}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* TAB 1: DICTATION & SHADOWING */}
      {tab === 'dictation' && currentDict && currentDict.textKr && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-[#14161b]">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500">
              <div className="flex items-center gap-2">
                <span className="rounded-md bg-indigo-50 px-2 py-0.5 font-semibold text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">
                  TOPIK {currentDict.level} гып
                </span>
                <span className="font-medium text-zinc-700 dark:text-zinc-200">{currentDict.title}</span>
                {state.completedListeningIds.includes(currentDict.id) && (
                  <CheckCircle2 className="h-4 w-4 text-emerald-500" aria-label="Выполнено" />
                )}
              </div>
              <span>
                {(dictIdx % dictations.length) + 1} / {dictations.length}
              </span>
            </div>

            <div className="my-6 flex flex-col items-center gap-3 rounded-2xl border border-zinc-100 bg-zinc-50/70 p-6 text-center dark:border-zinc-800 dark:bg-zinc-900/50">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
                <Headphones className="h-6 w-6" aria-hidden="true" />
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Слушайте фразу и запишите услышанное на хангыле (или включите Shadowing для повторения вслух)
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={() => speak(currentDict.textKr!, rate)}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
                >
                  <Volume2 className="h-4 w-4" aria-hidden="true" />
                  Воспроизвести ({rate}×)
                </button>
                <button
                  type="button"
                  onClick={() => speak(currentDict.textKr!, 0.7)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                >
                  Медленно (0.7×)
                </button>
                <button
                  type="button"
                  onClick={() => setShadowingOn((s) => !s)}
                  aria-pressed={shadowingOn}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-sm font-medium transition ${
                    shadowingOn
                      ? 'border-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                      : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200'
                  }`}
                >
                  <Repeat className="h-4 w-4" aria-hidden="true" />
                  Shadowing {shadowingOn ? 'вкл.' : 'выкл.'}
                </button>
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!dictResult) handleCheckDictation();
                else {
                  setDictInput('');
                  setDictResult(null);
                  setDictIdx((i) => (i + 1) % dictations.length);
                }
              }}
              className="space-y-3"
            >
              <label htmlFor="dictation-input" className="block text-xs font-medium text-zinc-500">
                Ваш диктант (хангыль)
              </label>
              <textarea
                id="dictation-input"
                rows={2}
                lang="ko"
                disabled={!!dictResult}
                value={dictInput}
                onChange={(e) => setDictInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                    if (!dictResult) handleCheckDictation();
                  }
                }}
                placeholder="Напечатайте услышанное предложение на корейском..."
                className="font-kr w-full rounded-xl border border-zinc-300 bg-white p-3.5 text-lg focus:border-indigo-500 dark:border-zinc-700 dark:bg-zinc-900"
              />

              {dictResult && (
                <div className="space-y-3">
                  <CharDiffView userText={dictInput} expectedText={currentDict.textKr} />
                  <div className="space-y-1.5 rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-900/50">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p lang="ko" className="font-kr text-lg font-semibold">
                        {currentDict.textKr}
                      </p>
                      <AudioButton text={currentDict.textKr} showSlow size="sm" />
                    </div>
                    {currentDict.pronunciation && (
                      <p lang="ko" className="font-kr text-xs font-medium text-indigo-600 dark:text-indigo-400">
                        Звучание: {currentDict.pronunciation}
                      </p>
                    )}
                    <p className="text-sm text-zinc-600 dark:text-zinc-300">{currentDict.translationRu}</p>
                    <p className="pt-1 text-xs text-zinc-500 dark:text-zinc-400">
                      <strong>На что обратить внимание:</strong> {currentDict.focusNote}
                    </p>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setShadowingOn(false);
                      setDictInput('');
                      setDictResult(null);
                      setDictIdx((i) => (i - 1 + dictations.length) % dictations.length);
                    }}
                    className="rounded-xl border border-zinc-200 px-3 py-2 text-xs font-medium text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300"
                  >
                    ← Назад
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShadowingOn(false);
                      setDictInput('');
                      setDictResult(null);
                      setDictIdx((i) => (i + 1) % dictations.length);
                    }}
                    className="rounded-xl border border-zinc-200 px-3 py-2 text-xs font-medium text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300"
                  >
                    Пропустить →
                  </button>
                </div>

                {!dictResult ? (
                  <button
                    type="submit"
                    className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
                  >
                    Проверить диктант
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setDictInput('');
                      setDictResult(null);
                      setDictIdx((i) => (i + 1) % dictations.length);
                    }}
                    className="inline-flex items-center gap-2 rounded-xl bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900"
                  >
                    Следующий диктант
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            </form>
          </div>

          {!dictResult && <KoreanKeyboardHint value={dictInput} onChange={setDictInput} compact />}
        </div>
      )}

      {/* TAB 2: MULTI-TURN DIALOGUES WITH 3 HINT LAYERS */}
      {tab === 'dialogues' && currentDialogue && currentDialogue.lines && (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="space-y-2 lg:col-span-4">
            {dialogues.map((d) => {
              const active = d.id === currentDialogue.id;
              const done = state.completedListeningIds.includes(d.id);
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => {
                    stopSpeaking();
                    setPlayingLineIdx(null);
                    setSelectedDialogueId(d.id);
                    setDialogueLayer('audio');
                  }}
                  className={`w-full rounded-xl border p-3.5 text-left transition ${
                    active
                      ? 'border-indigo-500 bg-indigo-50/70 dark:border-indigo-400 dark:bg-indigo-500/15'
                      : 'border-zinc-200 bg-white hover:bg-zinc-50 dark:border-zinc-800 dark:bg-[#14161b] dark:hover:bg-zinc-900'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                      TOPIK {d.level} гып · {d.topic}
                    </span>
                    {done && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />}
                  </div>
                  <p className="mt-1 text-sm font-semibold">{d.title}</p>
                </button>
              );
            })}
          </div>

          <div className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6 dark:border-zinc-800 dark:bg-[#14161b] lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 pb-4 dark:border-zinc-800">
              <div>
                <h2 className="text-lg font-bold">{currentDialogue.title}</h2>
                <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">{currentDialogue.focusNote}</p>
              </div>
              <button
                type="button"
                onClick={handlePlayDialogue}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white transition ${
                  playingLineIdx !== null ? 'bg-rose-600 hover:bg-rose-500' : 'bg-indigo-600 hover:bg-indigo-500'
                }`}
              >
                {playingLineIdx !== null ? (
                  <>
                    <Square className="h-3.5 w-3.5" aria-hidden="true" />
                    Остановить
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    Слушать диалог ({rate}×)
                  </>
                )}
              </button>
            </div>

            {/* 3 Progressive Hint Layers */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 text-xs font-medium text-zinc-500">
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                Слой подсказок:
              </span>
              {([
                { id: 'audio', label: '1. Только аудио' },
                { id: 'hangul', label: '2. Показать хангыль' },
                { id: 'translation', label: '3. Показать перевод' },
              ] as { id: DialogueLayer; label: string }[]).map((layer) => (
                <button
                  key={layer.id}
                  type="button"
                  onClick={() => setDialogueLayer(layer.id)}
                  aria-pressed={dialogueLayer === layer.id}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                    dialogueLayer === layer.id
                      ? 'border-indigo-500 bg-indigo-50 text-indigo-800 dark:border-indigo-400 dark:bg-indigo-500/15 dark:text-indigo-200'
                      : 'border-zinc-200 text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800'
                  }`}
                >
                  {layer.label}
                </button>
              ))}
            </div>

            {/* Lines */}
            <div className="space-y-2.5">
              {currentDialogue.lines.map((line, idx) => {
                const isSpeaking = playingLineIdx === idx;
                return (
                  <div
                    key={idx}
                    className={`rounded-xl border p-3.5 transition ${
                      isSpeaking
                        ? 'border-indigo-500 bg-indigo-50/70 dark:border-indigo-400 dark:bg-indigo-500/15'
                        : 'border-zinc-200/80 bg-zinc-50/50 dark:border-zinc-800 dark:bg-zinc-900/40'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1">
                        <span className="text-[11px] font-semibold text-zinc-400">{line.speaker}</span>
                        {dialogueLayer === 'audio' ? (
                          <p className="text-xs italic text-zinc-400">
                            Текст скрыт — сначала попробуйте разобрать реплику на слух
                          </p>
                        ) : (
                          <>
                            <p lang="ko" className="font-kr text-base font-semibold">
                              {line.kr}
                            </p>
                            {line.pronunciation && (
                              <p lang="ko" className="font-kr text-xs text-indigo-600 dark:text-indigo-400">
                                {line.pronunciation}
                              </p>
                            )}
                            {dialogueLayer === 'translation' && (
                              <p className="text-xs text-zinc-600 dark:text-zinc-300">{line.ru}</p>
                            )}
                          </>
                        )}
                      </div>
                      <AudioButton text={line.kr} showSlow size="sm" />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: PHONETIC RULES & QUIZ */}
      {tab === 'phonetics' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => setPhoneticMode('quiz')}
                className={`rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition ${
                  phoneticMode === 'quiz'
                    ? 'border-indigo-500 bg-indigo-600 text-white'
                    : 'border-zinc-200 bg-white text-zinc-600 dark:border-zinc-800 dark:bg-[#14161b] dark:text-zinc-300'
                }`}
              >
                Квиз на реальное звучание
              </button>
              <button
                type="button"
                onClick={() => setPhoneticMode('guide')}
                className={`rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition ${
                  phoneticMode === 'guide'
                    ? 'border-indigo-500 bg-indigo-600 text-white'
                    : 'border-zinc-200 bg-white text-zinc-600 dark:border-zinc-800 dark:bg-[#14161b] dark:text-zinc-300'
                }`}
              >
                Справочник ({PHONETIC_CARDS.length} правил)
              </button>
            </div>
            <span className="text-xs text-zinc-500">
              Освоено: <strong>{state.completedPhoneticIds.length}/{PHONETIC_CARDS.length}</strong>
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(['all', ...PHONETIC_CATEGORIES] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setPhonCat(cat);
                  setPhonIdx(0);
                  setPhonChoice(null);
                }}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                  phonCat === cat
                    ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900'
                    : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-[#14161b] dark:text-zinc-300'
                }`}
              >
                {cat === 'all' ? `Все категории (${PHONETIC_CARDS.length})` : cat}
              </button>
            ))}
          </div>

          {phoneticMode === 'quiz' ? (
            <div className="mx-auto max-w-xl space-y-5 rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-[#14161b]">
              <div className="flex items-center justify-between text-xs text-zinc-400">
                <span>
                  Карточка {(phonIdx % filteredPhonetics.length) + 1} из {filteredPhonetics.length}
                </span>
                <span className="rounded-md bg-zinc-100 px-2 py-0.5 font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                  {currentPhon.ruleName}
                </span>
              </div>

              <div className="py-3 text-center">
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Как это слово звучит в реальной корейской речи? ({currentPhon.meaningRu})
                </p>
                <p lang="ko" className="font-kr mt-2 text-4xl font-bold tracking-tight">
                  {currentPhon.written}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {phonOptions.map((opt) => {
                  const isCorrect = opt === currentPhon.pronounced;
                  const isPicked = phonChoice === opt;
                  let cls =
                    'border-zinc-200 bg-white hover:border-indigo-400 dark:border-zinc-700 dark:bg-zinc-900';
                  if (phonChoice) {
                    if (isCorrect) {
                      cls =
                        'border-emerald-500 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200';
                    } else if (isPicked) {
                      cls = 'border-rose-500 bg-rose-50 text-rose-900 dark:bg-rose-950/50 dark:text-rose-200';
                    } else {
                      cls = 'border-zinc-200 opacity-50 dark:border-zinc-800';
                    }
                  }
                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={!!phonChoice}
                      onClick={() => handlePickPhonetic(opt)}
                      lang="ko"
                      className={`font-kr rounded-xl border py-3.5 text-xl font-semibold transition ${cls}`}
                    >
                      [{opt}]
                    </button>
                  );
                })}
              </div>

              {phonChoice && (
                <div className="space-y-3 rounded-xl border border-zinc-200 bg-zinc-50/80 p-4 dark:border-zinc-800 dark:bg-zinc-900/60">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-sm font-semibold">
                      <span lang="ko" className="font-kr">{currentPhon.written}</span> →{' '}
                      <span lang="ko" className="font-kr text-indigo-600 dark:text-indigo-400">
                        [{currentPhon.pronounced}]
                      </span>{' '}
                      <span lang="ko" className="text-xs text-zinc-400">({currentPhon.ruleKr})</span>
                    </div>
                    <AudioButton text={currentPhon.written} showSlow size="sm" />
                  </div>
                  <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
                    {currentPhon.explanation}
                  </p>
                  {currentPhon.trapWarning && (
                    <div className="rounded-lg border border-amber-200/80 bg-amber-50/70 p-2.5 text-xs leading-relaxed text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
                      <strong>Ловушка 표준발음법: </strong>
                      {currentPhon.trapWarning}
                    </div>
                  )}
                  <div className="flex flex-wrap gap-1.5 text-xs">
                    {currentPhon.moreExamples.map((ex) => (
                      <span
                        key={ex}
                        lang="ko"
                        className="font-kr rounded-md bg-white px-2 py-0.5 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                      >
                        {ex}
                      </span>
                    ))}
                  </div>
                  <div className="flex justify-end pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setPhonChoice(null);
                        setPhonIdx((i) => (i + 1) % filteredPhonetics.length);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900"
                    >
                      Следующая карточка
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {filteredPhonetics.map((card) => (
                <div
                  key={card.id}
                  className="space-y-2 rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-[#14161b]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                        {card.ruleName} · <span lang="ko">{card.ruleKr}</span>
                      </span>
                      <div className="mt-1 flex items-baseline gap-2">
                        <span lang="ko" className="font-kr text-xl font-bold">{card.written}</span>
                        <span className="text-zinc-400">→</span>
                        <span lang="ko" className="font-kr text-lg font-bold text-emerald-600 dark:text-emerald-400">
                          [{card.pronounced}]
                        </span>
                      </div>
                    </div>
                    <AudioButton text={card.written} size="sm" />
                  </div>
                  <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
                    {card.explanation}
                  </p>
                  {card.trapWarning && (
                    <p className="rounded-lg border border-amber-200/70 bg-amber-50/60 p-2 text-[11px] leading-relaxed text-amber-950 dark:border-amber-900/50 dark:bg-amber-950/25 dark:text-amber-200">
                      <strong>Ловушка: </strong>
                      {card.trapWarning}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {card.moreExamples.map((ex) => (
                      <span
                        key={ex}
                        lang="ko"
                        className="font-kr rounded-md bg-zinc-100 px-2 py-0.5 text-[11px] dark:bg-zinc-800"
                      >
                        {ex}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

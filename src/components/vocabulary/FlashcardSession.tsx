import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Headphones,
  Keyboard,
  RotateCcw,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { buildClozeForWord, checkKoreanAnswer, type AnswerCheckResult } from '../../lib/koreanUtils';
import { previewRatingIntervals } from '../../lib/srs';
import type { SrsRating, VocabItem, VocabTrainingMode } from '../../types';
import { AudioButton } from '../common/AudioButton';
import { CharDiffView } from '../common/CharDiffView';
import { KoreanKeyboardHint } from '../common/KoreanKeyboardHint';

interface FlashcardSessionProps {
  cards: VocabItem[];
  mode: VocabTrainingMode;
  onExit: () => void;
}

type ConcreteMode = Exclude<VocabTrainingMode, 'mixed'>;
const MIXED_CYCLE: ConcreteMode[] = ['kr-ru', 'ru-kr', 'audio', 'cloze'];

const MODE_BADGE: Record<ConcreteMode, string> = {
  'kr-ru': 'KR → RU · Распознавание',
  'ru-kr': 'RU → KR · Активный вывод',
  audio: 'Аудио · На слух / Диктант',
  cloze: 'Контекст · Cloze-тест',
};

export function FlashcardSession({ cards, mode, onExit }: FlashcardSessionProps) {
  const { state, rateVocabCard, speak } = useApp();

  const [queue, setQueue] = useState<VocabItem[]>(cards);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [typedAnswer, setTypedAnswer] = useState('');
  const [checkResult, setCheckResult] = useState<AnswerCheckResult | null>(null);
  const [sessionStats, setSessionStats] = useState({ total: 0, good: 0, again: 0 });
  const [swipeDx, setSwipeDx] = useState(0);

  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const currentCard = queue[index];
  const isFinished = !currentCard;

  const activeMode: ConcreteMode = useMemo(() => {
    if (mode !== 'mixed') return mode;
    return MIXED_CYCLE[index % MIXED_CYCLE.length];
  }, [mode, index]);

  const clozeData = useMemo(() => {
    if (!currentCard) return null;
    return buildClozeForWord(currentCard);
  }, [currentCard]);

  // Auto-play audio for Audio mode (and gently focus input for typing modes)
  useEffect(() => {
    if (!currentCard || flipped) return;
    if (activeMode === 'audio') {
      const t = window.setTimeout(() => speak(currentCard.korean), 220);
      return () => window.clearTimeout(t);
    }
    if (activeMode === 'ru-kr' || activeMode === 'cloze') {
      const t = window.setTimeout(() => inputRef.current?.focus(), 60);
      return () => window.clearTimeout(t);
    }
  }, [currentCard, activeMode, flipped, speak]);

  const handleCheckTyped = () => {
    if (!currentCard) return;
    if (typedAnswer.trim()) {
      const targets =
        activeMode === 'cloze' && clozeData
          ? [clozeData.answer, currentCard.korean]
          : [currentCard.korean];
      const res = checkKoreanAnswer(typedAnswer, targets);
      setCheckResult(res);
    }
    setFlipped(true);
    speak(currentCard.korean);
  };

  const handleFlip = () => {
    if (!currentCard) return;
    if (!flipped) {
      if ((activeMode === 'ru-kr' || activeMode === 'audio' || activeMode === 'cloze') && typedAnswer.trim()) {
        handleCheckTyped();
        return;
      }
      setFlipped(true);
      if (activeMode === 'ru-kr' || activeMode === 'cloze') {
        speak(currentCard.korean);
      }
    }
  };

  const handleRate = (rating: SrsRating) => {
    if (!currentCard) return;
    rateVocabCard(currentCard.id, rating);

    setSessionStats((prev) => ({
      total: prev.total + 1,
      good: prev.good + (rating >= 3 ? 1 : 0),
      again: prev.again + (rating === 1 ? 1 : 0),
    }));

    // Re-queue "Again" cards once near the end of current session for immediate reinforcement
    if (rating === 1 && queue.length < cards.length + 10) {
      setQueue((prev) => {
        const next = [...prev];
        const insertAt = Math.min(next.length, index + 4);
        next.splice(insertAt, 0, currentCard);
        return next;
      });
    }

    setFlipped(false);
    setTypedAnswer('');
    setCheckResult(null);
    setSwipeDx(0);
    setIndex((i) => i + 1);
  };

  // Desktop keyboard shortcuts: Space flip/check, 1-4 grade, R replay, S slow 0.7x
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isFinished || !currentCard) return;
      const target = e.target as HTMLElement | null;
      const isTyping =
        target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);

      if (isTyping) {
        // Allow Alt+R / Alt+S audio shortcuts even while typing
        if (e.altKey && (e.code === 'KeyR' || e.key.toLowerCase() === 'r')) {
          e.preventDefault();
          speak(currentCard.korean);
        } else if (e.altKey && (e.code === 'KeyS' || e.key.toLowerCase() === 's')) {
          e.preventDefault();
          speak(currentCard.korean, 0.7);
        }
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        if (!flipped) handleFlip();
      } else if (flipped && ['1', '2', '3', '4'].includes(e.key)) {
        e.preventDefault();
        handleRate(Number(e.key) as SrsRating);
      } else if (e.code === 'KeyR') {
        e.preventDefault();
        speak(currentCard.korean);
      } else if (e.code === 'KeyS') {
        e.preventDefault();
        speak(currentCard.korean, 0.7);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isFinished, currentCard, flipped, typedAnswer, activeMode]);

  // Touch swipe handlers (horizontal swipe while preserving vertical scroll)
  const handleTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    touchStartRef.current = { x: t.clientX, y: t.clientY };
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!touchStartRef.current || !flipped) return;
    const t = e.touches[0];
    const dx = t.clientX - touchStartRef.current.x;
    const dy = t.clientY - touchStartRef.current.y;
    if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 12) {
      setSwipeDx(Math.max(-110, Math.min(110, dx)));
    }
  };

  const handleTouchEnd = () => {
    if (flipped && Math.abs(swipeDx) > 72) {
      handleRate(swipeDx > 0 ? 3 : 1);
    } else {
      setSwipeDx(0);
    }
    touchStartRef.current = null;
  };

  if (isFinished) {
    const accuracy =
      sessionStats.total > 0 ? Math.round((sessionStats.good / sessionStats.total) * 100) : 100;
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-zinc-200 bg-white p-8 text-center dark:border-zinc-800 dark:bg-[#14161b]">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
          <Sparkles className="h-6 w-6" aria-hidden="true" />
        </div>
        <h2 className="mt-4 text-xl font-bold tracking-tight">Сессия завершена</h2>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          Интервалы SM-2 обновлены и сохранены локально.
        </p>

        <div className="mt-6 grid grid-cols-3 gap-3">
          <div className="rounded-xl border border-zinc-200/80 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-900/60">
            <div className="text-2xl font-bold">{sessionStats.total}</div>
            <div className="text-xs text-zinc-500">Ответов</div>
          </div>
          <div className="rounded-xl border border-zinc-200/80 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-900/60">
            <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">{accuracy}%</div>
            <div className="text-xs text-zinc-500">Уверенно</div>
          </div>
          <div className="rounded-xl border border-zinc-200/80 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-900/60">
            <div className="text-2xl font-bold text-amber-600 dark:text-amber-400">{sessionStats.again}</div>
            <div className="text-xs text-zinc-500">На повтор</div>
          </div>
        </div>

        <button
          type="button"
          onClick={onExit}
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
        >
          Вернуться к словарю
        </button>
      </div>
    );
  }

  const cardProgress = state.srs[currentCard.id];
  const previews = previewRatingIntervals(cardProgress, currentCard.id);
  const needsInput = activeMode === 'ru-kr' || activeMode === 'audio' || activeMode === 'cloze';

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onExit}
          className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Завершить
        </button>

        <span className="rounded-full border border-zinc-200 bg-white px-3 py-1 text-[11px] font-semibold text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
          {MODE_BADGE[activeMode]}
        </span>

        <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
          {index + 1} / {queue.length}
        </span>
      </div>

      {/* Progress Bar */}
      <div className="h-1.5 overflow-hidden rounded-full bg-zinc-200/80 dark:bg-zinc-800">
        <div
          className="h-full rounded-full bg-indigo-600 transition-all duration-300"
          style={{ width: `${((index + 1) / queue.length) * 100}%` }}
        />
      </div>

      {/* Flashcard Surface */}
      <div
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        style={{
          transform: swipeDx !== 0 ? `translateX(${swipeDx * 0.45}px) rotate(${swipeDx * 0.03}deg)` : undefined,
        }}
        className={`swipe-surface relative rounded-2xl border bg-white p-5 shadow-sm transition-transform sm:p-7 dark:bg-[#14161b] ${
          swipeDx > 45
            ? 'border-emerald-400 dark:border-emerald-500'
            : swipeDx < -45
            ? 'border-rose-400 dark:border-rose-500'
            : 'border-zinc-200 dark:border-zinc-800'
        }`}
      >
        {/* Metadata Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded-md bg-zinc-100 px-2 py-0.5 font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
              TOPIK {currentCard.level} гып
            </span>
            <span className="rounded-md bg-zinc-100 px-2 py-0.5 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
              {currentCard.pos}
            </span>
            <span className="rounded-md bg-zinc-100 px-2 py-0.5 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
              {currentCard.topic}
            </span>
            {cardProgress && cardProgress.lapses >= state.settings.leechThreshold && (
              <span className="rounded-md bg-amber-100 px-2 py-0.5 font-semibold text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
                Leech ({cardProgress.lapses} ош.)
              </span>
            )}
          </div>
          {flipped && (
            <span className="hidden text-[11px] text-zinc-400 sm:inline">
              Свайп: ← Снова · Хорошо →
            </span>
          )}
        </div>

        {/* FRONT PROMPT */}
        <div className="my-6 text-center">
          {activeMode === 'kr-ru' && (
            <div className="space-y-3">
              <p lang="ko" className="font-kr text-4xl font-bold tracking-tight sm:text-5xl">
                {currentCard.korean}
              </p>
              <div className="flex justify-center">
                <AudioButton text={currentCard.korean} showSlow label="Слушать" />
              </div>
            </div>
          )}

          {activeMode === 'ru-kr' && (
            <div className="space-y-2">
              <p className="text-xs uppercase tracking-wider text-zinc-400">Переведите на корейский</p>
              <p className="text-2xl font-bold tracking-tight sm:text-3xl">{currentCard.russian}</p>
              {currentCard.collocations[0] && (
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Подсказка контекста: «{currentCard.collocations[0].ru}»
                </p>
              )}
            </div>
          )}

          {activeMode === 'audio' && (
            <div className="space-y-3">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
                <Headphones className="h-8 w-8" aria-hidden="true" />
              </div>
              <p className="text-sm font-medium text-zinc-600 dark:text-zinc-300">
                Прослушайте слово и вспомните перевод или запишите на хангыле
              </p>
              <div className="flex justify-center gap-2">
                <button
                  type="button"
                  onClick={() => speak(currentCard.korean)}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
                >
                  <Volume2 className="h-4 w-4" aria-hidden="true" />
                  Повторить (R)
                </button>
                <button
                  type="button"
                  onClick={() => speak(currentCard.korean, 0.7)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm font-medium hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
                >
                  0.7× (S)
                </button>
              </div>
            </div>
          )}

          {activeMode === 'cloze' && clozeData && (
            <div className="space-y-3">
              <p className="text-xs uppercase tracking-wider text-zinc-400">Вставьте пропущенное слово</p>
              <p lang="ko" className="font-kr text-2xl font-semibold leading-relaxed sm:text-3xl">
                {clozeData.sentence}
              </p>
              <p className="text-sm text-zinc-500 dark:text-zinc-400">{clozeData.translation}</p>
            </div>
          )}
        </div>

        {/* Typing Input for Active Output / Audio Dictation / Cloze */}
        {needsInput && !flipped && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleCheckTyped();
            }}
            className="mx-auto max-w-md space-y-3"
          >
            <label htmlFor="srs-korean-input" className="visually-hidden">
              Введите слово на хангыле
            </label>
            <div className="flex gap-2">
              <input
                ref={inputRef}
                id="srs-korean-input"
                type="text"
                lang="ko"
                value={typedAnswer}
                onChange={(e) => setTypedAnswer(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (e.nativeEvent.isComposing || e.keyCode === 229)) {
                    e.preventDefault();
                  }
                }}
                placeholder="Напечатайте на хангыле (или нажмите «Показать»)"
                className="font-kr w-full rounded-xl border border-zinc-300 bg-white px-4 py-2.5 text-lg focus:border-indigo-500 dark:border-zinc-700 dark:bg-zinc-900"
              />
              <button
                type="submit"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                Проверить
              </button>
            </div>
          </form>
        )}

        {/* BACK ANATOMY */}
        {flipped && (
          <div className="mt-6 space-y-4 border-t border-zinc-200 pt-5 dark:border-zinc-800">
            {/* Typing check result banner */}
            {checkResult && (
              <div className="space-y-2">
                <div
                  className={`rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                    checkResult.status === 'exact'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200'
                      : checkResult.status === 'almost'
                      ? 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200'
                      : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200'
                  }`}
                >
                  {checkResult.status === 'exact'
                    ? checkResult.note ?? 'Точное совпадение!'
                    : checkResult.status === 'almost'
                    ? checkResult.note
                    : `Ваш ввод: «${typedAnswer}» — сравните с правильной формой ниже.`}
                </div>
                {checkResult.status !== 'exact' && (
                  <CharDiffView userText={typedAnswer} expectedText={checkResult.matchedTarget} />
                )}
              </div>
            )}

            {/* Main Word + Pronunciation + Meaning */}
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-baseline gap-2.5">
                  <span lang="ko" className="font-kr text-3xl font-bold tracking-tight">
                    {currentCard.korean}
                  </span>
                  {currentCard.pronunciation && (
                    <span
                      lang="ko"
                      title="Реальное произношение с учётом ассимиляции"
                      className="font-kr rounded-lg bg-indigo-50 px-2 py-0.5 text-sm font-semibold text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300"
                    >
                      {currentCard.pronunciation}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-lg font-semibold text-zinc-800 dark:text-zinc-100">
                  {currentCard.russian}
                </p>
              </div>
              <AudioButton text={currentCard.korean} showSlow size="sm" />
            </div>

            {/* Nuance / Synonym Distinction Note */}
            {currentCard.note && (
              <div className="rounded-xl border border-amber-200/80 bg-amber-50/60 p-3 text-xs leading-relaxed text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
                <span className="font-semibold">Нюанс и употребление: </span>
                {currentCard.note}
              </div>
            )}

            {/* Sino-Korean Hanja Root */}
            {currentCard.hanjaRoot && (
              <div className="rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-3 dark:border-zinc-800 dark:bg-zinc-900/50">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Словообразование · корень
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-sm">
                  <span lang="ko" className="font-kr font-bold text-indigo-600 dark:text-indigo-400">
                    {currentCard.hanjaRoot.root}
                  </span>
                  <span className="text-zinc-600 dark:text-zinc-300">
                    — {currentCard.hanjaRoot.meaning}
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {currentCard.hanjaRoot.related.map((rel) => (
                    <button
                      key={rel}
                      type="button"
                      onClick={() => speak(rel)}
                      lang="ko"
                      className="font-kr inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 hover:border-indigo-300 hover:text-indigo-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                    >
                      {rel}
                      <Volume2 className="h-3 w-3 opacity-60" aria-hidden="true" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Frequent Collocations */}
            {currentCard.collocations.length > 0 && (
              <div>
                <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Частые коллокации
                </div>
                <div className="flex flex-wrap gap-2">
                  {currentCard.collocations.map((col, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => speak(col.kr)}
                      className="inline-flex items-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50/70 px-3 py-1.5 text-left text-xs transition hover:border-indigo-300 dark:border-zinc-800 dark:bg-zinc-900/60"
                    >
                      <span lang="ko" className="font-kr font-semibold text-zinc-900 dark:text-zinc-100">
                        {col.kr}
                      </span>
                      <span className="text-zinc-500 dark:text-zinc-400">— {col.ru}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Live Examples */}
            {currentCard.examples.length > 0 && (
              <div className="space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Примеры в речи
                </div>
                {currentCard.examples.map((ex, i) => (
                  <div
                    key={i}
                    className="flex items-start justify-between gap-3 rounded-xl border border-zinc-200/80 bg-zinc-50/50 p-3 dark:border-zinc-800 dark:bg-zinc-900/40"
                  >
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span lang="ko" className="font-kr text-base font-medium">
                          {ex.kr}
                        </span>
                        <span
                          lang="ko"
                          className="rounded bg-zinc-200/70 px-1.5 py-0.5 text-[10px] font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400"
                        >
                          {ex.style}
                        </span>
                      </div>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">{ex.ru}</p>
                    </div>
                    <AudioButton text={ex.kr} size="sm" />
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Collapsible 2-Beolsik Keyboard for typing modes */}
      {needsInput && !flipped && (
        <KoreanKeyboardHint value={typedAnswer} onChange={setTypedAnswer} compact />
      )}

      {/* Action Buttons */}
      {!flipped ? (
        <button
          type="button"
          onClick={handleFlip}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-zinc-900 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-zinc-800 active:scale-[0.99] dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          <span>Показать ответ</span>
          <kbd className="ml-1 hidden rounded bg-white/15 px-1.5 py-0.5 text-[10px] font-mono sm:inline dark:bg-black/15">
            Space
          </kbd>
        </button>
      ) : (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {([
            {
              r: 1 as SrsRating,
              label: 'Снова',
              cls: 'border-rose-200 bg-rose-50/70 text-rose-800 hover:bg-rose-100 dark:border-rose-900/70 dark:bg-rose-950/35 dark:text-rose-200 dark:hover:bg-rose-950/60',
            },
            {
              r: 2 as SrsRating,
              label: 'Трудно',
              cls: 'border-amber-200 bg-amber-50/70 text-amber-800 hover:bg-amber-100 dark:border-amber-900/70 dark:bg-amber-950/35 dark:text-amber-200 dark:hover:bg-amber-950/60',
            },
            {
              r: 3 as SrsRating,
              label: 'Хорошо',
              cls: 'border-emerald-200 bg-emerald-50/70 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-900/70 dark:bg-emerald-950/35 dark:text-emerald-200 dark:hover:bg-emerald-950/60',
            },
            {
              r: 4 as SrsRating,
              label: 'Легко',
              cls: 'border-indigo-200 bg-indigo-50/70 text-indigo-800 hover:bg-indigo-100 dark:border-indigo-900/70 dark:bg-indigo-950/35 dark:text-indigo-200 dark:hover:bg-indigo-950/60',
            },
          ]).map((btn) => (
            <button
              key={btn.r}
              type="button"
              onClick={() => handleRate(btn.r)}
              className={`flex min-h-[56px] flex-col items-center justify-center rounded-2xl border px-3 py-2.5 transition active:scale-[0.98] ${btn.cls}`}
            >
              <span className="flex items-center gap-1.5 text-sm font-semibold">
                {btn.label}
                <kbd className="hidden rounded bg-black/10 px-1.5 py-0.5 text-[10px] font-mono sm:inline dark:bg-white/10">
                  {btn.r}
                </kbd>
              </span>
              <span className="mt-0.5 text-[11px] opacity-80">{previews[btn.r]}</span>
            </button>
          ))}
        </div>
      )}

      {/* Desktop Hotkey Hint Bar */}
      <div className="hidden items-center justify-center gap-4 pt-1 text-[11px] text-zinc-400 sm:flex">
        <span className="inline-flex items-center gap-1">
          <Keyboard className="h-3.5 w-3.5" aria-hidden="true" />
          <kbd className="rounded border border-zinc-200 px-1 dark:border-zinc-700">Space</kbd> перевернуть
        </span>
        <span>
          <kbd className="rounded border border-zinc-200 px-1 dark:border-zinc-700">1–4</kbd> оценка SRS
        </span>
        <span>
          <kbd className="rounded border border-zinc-200 px-1 dark:border-zinc-700">R</kbd> аудио
        </span>
        <span>
          <kbd className="rounded border border-zinc-200 px-1 dark:border-zinc-700">S</kbd> медленно (0.7×)
        </span>
      </div>
    </div>
  );
}

import { useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, RotateCcw } from 'lucide-react';
import { CONFUSABLE_GRAMMAR_TASKS, CONJUGATION_TASKS, GRAMMAR_ITEMS } from '../../data/grammar';
import { useApp } from '../../context/AppContext';
import { checkKoreanAnswer, type AnswerCheckResult } from '../../lib/koreanUtils';
import type { IrregularType, TopikLevel } from '../../types';
import { AudioButton } from '../common/AudioButton';
import { CharDiffView } from '../common/CharDiffView';
import { KoreanKeyboardHint } from '../common/KoreanKeyboardHint';

/* 1. Conjugation Trainer */
const IRREGULAR_FILTERS: { id: IrregularType | 'all'; label: string }[] = [
  { id: 'all', label: `Все (${CONJUGATION_TASKS.length})` },
  { id: 'regular', label: 'Регулярные' },
  { id: 'ㄷ', label: 'ㄷ-нерег.' },
  { id: 'ㅂ', label: 'ㅂ-нерег.' },
  { id: '르', label: '르-нерег.' },
  { id: 'ㅡ', label: 'ㅡ-выпад.' },
  { id: 'ㄹ', label: 'ㄹ-выпад.' },
  { id: 'ㅅ', label: 'ㅅ-нерег.' },
  { id: 'ㅎ', label: 'ㅎ-нерег.' },
  { id: 'залог', label: 'Пассив/Кауз.' },
  { id: 'косв.', label: 'Косв. речь' },
];

export function ConjugationTrainer() {
  const { state, markConjugationDone, speak } = useApp();
  const [filter, setFilter] = useState<IrregularType | 'all'>('all');
  const [idx, setIdx] = useState(0);
  const [input, setInput] = useState('');
  const [result, setResult] = useState<AnswerCheckResult | null>(null);

  const pool = useMemo(
    () => (filter === 'all' ? CONJUGATION_TASKS : CONJUGATION_TASKS.filter((t) => t.irregularType === filter)),
    [filter]
  );

  const current = pool[idx % Math.max(1, pool.length)];

  const handleCheck = () => {
    if (!current) return;
    const accepted = [current.expected, ...(current.acceptedVariants ?? [])];
    const res = checkKoreanAnswer(input, accepted);
    setResult(res);
    speak(current.expected);
    if (res.status === 'exact' || res.status === 'almost') {
      markConjugationDone(current.id);
    }
  };

  const handleNext = () => {
    setInput('');
    setResult(null);
    setIdx((i) => (i + 1) % pool.length);
  };

  if (!current) return null;
  const doneCount = pool.filter((t) => state.completedConjugationIds.includes(t.id)).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {IRREGULAR_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => {
                setFilter(f.id);
                setIdx(0);
                setInput('');
                setResult(null);
              }}
              className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                filter === f.id
                  ? 'border-indigo-500 bg-indigo-600 text-white'
                  : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-[#14161b] dark:text-zinc-300'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <span className="text-xs text-zinc-500">
          Выполнено: <strong>{doneCount}/{pool.length}</strong>
        </span>
      </div>

      <div className="rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-[#14161b]">
        <div className="flex items-center justify-between text-xs text-zinc-400">
          <span>
            Задача {(idx % pool.length) + 1} из {pool.length} · TOPIK {current.level} гып
          </span>
          <span className="rounded-md bg-zinc-100 px-2 py-0.5 font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
            {current.irregularType === 'regular' ? 'Регулярный' : `Тип: ${current.irregularType}`}
          </span>
        </div>

        <div className="my-6 text-center">
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Спряжение глагола / прилагательного ({current.meaningRu})
          </p>
          <div className="mt-2 flex flex-wrap items-center justify-center gap-3 text-3xl font-bold">
            <span lang="ko" className="font-kr">{current.lemma}</span>
            <span className="text-zinc-300 dark:text-zinc-600">+</span>
            <span lang="ko" className="font-kr text-indigo-600 dark:text-indigo-400">
              {current.targetPattern}
            </span>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!result) handleCheck();
            else handleNext();
          }}
          className="mx-auto max-w-md space-y-3"
        >
          <label htmlFor="conj-input" className="visually-hidden">
            Спряжённая форма на хангыле
          </label>
          <input
            id="conj-input"
            type="text"
            lang="ko"
            disabled={!!result}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.nativeEvent.isComposing || e.keyCode === 229)) {
                e.preventDefault();
              }
            }}
            placeholder="Введите форму на хангыле..."
            className="font-kr w-full rounded-xl border border-zinc-300 bg-white px-4 py-3 text-center text-xl focus:border-indigo-500 dark:border-zinc-700 dark:bg-zinc-900"
          />

          {result && (
            <div className="space-y-2.5">
              <div
                className={`rounded-xl border p-3.5 text-sm ${
                  result.status === 'exact'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200'
                    : result.status === 'almost'
                    ? 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200'
                    : 'border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="font-semibold">
                      {result.status === 'exact' ? 'Верно! ' : 'Правильная форма: '}
                    </span>
                    <span lang="ko" className="font-kr text-lg font-bold">
                      {current.expected}
                    </span>
                  </div>
                  <AudioButton text={current.expected} size="sm" />
                </div>
                <p className="mt-1.5 text-xs leading-relaxed opacity-90">{current.explanation}</p>
              </div>
              {result.status !== 'exact' && (
                <CharDiffView userText={input} expectedText={current.expected} showLegend={false} />
              )}
            </div>
          )}

          <div className="flex justify-center gap-2 pt-1">
            {!result ? (
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                Проверить
              </button>
            ) : (
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center gap-2 rounded-xl bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900"
              >
                Следующая задача
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </form>
      </div>

      {!result && <KoreanKeyboardHint value={input} onChange={setInput} compact />}
    </div>
  );
}

/* 2. Sentence Builder */
export function SentenceBuilderDrill({ filterGrammarId }: { filterGrammarId?: string }) {
  const { recordGrammarPractice, speak } = useApp();

  const tasks = useMemo(() => {
    const all = GRAMMAR_ITEMS.flatMap((g) =>
      g.builderTasks.map((t) => ({ ...t, pattern: g.pattern, level: g.level }))
    );
    if (filterGrammarId) {
      const sub = all.filter((t) => t.grammarId === filterGrammarId);
      if (sub.length > 0) return sub;
    }
    return all;
  }, [filterGrammarId]);

  const [idx, setIdx] = useState(0);
  const current = tasks[idx % tasks.length];

  // Deterministic per-task shuffle (ensuring not already identical)
  const shuffledIndices = useMemo(() => {
    if (!current) return [];
    const arr = current.tokens.map((_, i) => i);
    for (let i = arr.length - 1; i > 0; i--) {
      const j = (i * 7 + current.id.charCodeAt(current.id.length - 1)) % (i + 1);
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    if (arr.every((v, i) => v === i) && arr.length > 1) {
      [arr[0], arr[arr.length - 1]] = [arr[arr.length - 1], arr[0]];
    }
    return arr;
  }, [current]);

  const [chosen, setChosen] = useState<number[]>([]);
  const [checked, setChecked] = useState<'idle' | 'correct' | 'wrong'>('idle');

  if (!current) return null;

  const assembledSentence = chosen.map((i) => current.tokens[i]).join(' ');
  const expectedSentence = current.tokens.join(' ');

  const handleCheck = () => {
    const isOk = assembledSentence === expectedSentence;
    setChecked(isOk ? 'correct' : 'wrong');
    speak(expectedSentence);
    if (isOk) recordGrammarPractice();
  };

  const resetTask = () => {
    setChosen([]);
    setChecked('idle');
  };

  const nextTask = () => {
    setChosen([]);
    setChecked('idle');
    setIdx((i) => (i + 1) % tasks.length);
  };

  return (
    <div className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-[#14161b]">
      <div className="flex items-center justify-between text-xs text-zinc-500">
        <span>
          Конструктор {(idx % tasks.length) + 1} / {tasks.length}
        </span>
        <span lang="ko" className="font-kr rounded-md bg-indigo-50 px-2 py-0.5 font-semibold text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">
          {current.pattern}
        </span>
      </div>

      <div>
        <p className="text-xs text-zinc-400">Соберите предложение на корейском:</p>
        <p className="mt-1 text-lg font-semibold">{current.ruPrompt}</p>
      </div>

      {/* Assembly dropzone */}
      <div className="min-h-[68px] rounded-xl border border-dashed border-zinc-300 bg-zinc-50/70 p-3 dark:border-zinc-700 dark:bg-zinc-900/50">
        {chosen.length === 0 ? (
          <p className="py-2 text-center text-xs text-zinc-400">
            Нажимайте на плитки ниже по порядку, чтобы собрать фразу
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {chosen.map((tokIdx, pos) => (
              <button
                key={`${tokIdx}-${pos}`}
                type="button"
                disabled={checked !== 'idle'}
                onClick={() => setChosen((prev) => prev.filter((_, p) => p !== pos))}
                lang="ko"
                className="font-kr rounded-xl border border-indigo-300 bg-indigo-50 px-3 py-1.5 text-base font-semibold text-indigo-900 transition hover:bg-indigo-100 dark:border-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-100"
              >
                {current.tokens[tokIdx]}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Available tiles */}
      <div className="flex flex-wrap gap-2">
        {shuffledIndices.map((tokIdx) => {
          const isUsed = chosen.includes(tokIdx);
          return (
            <button
              key={tokIdx}
              type="button"
              disabled={isUsed || checked !== 'idle'}
              onClick={() => setChosen((prev) => [...prev, tokIdx])}
              lang="ko"
              className={`font-kr rounded-xl border px-3.5 py-2 text-base font-medium transition ${
                isUsed
                  ? 'border-zinc-200 bg-zinc-100 text-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-700'
                  : 'border-zinc-200 bg-white text-zinc-900 shadow-2xs hover:border-indigo-400 hover:bg-indigo-50/40 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100'
              }`}
            >
              {current.tokens[tokIdx]}
            </button>
          );
        })}
      </div>

      {checked !== 'idle' && (
        <div
          className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3.5 text-sm ${
            checked === 'correct'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200'
              : 'border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200'
          }`}
        >
          <div>
            <span className="font-semibold">{checked === 'correct' ? 'Отлично! ' : 'Правильный порядок: '}</span>
            <span lang="ko" className="font-kr text-base font-semibold">
              {expectedSentence}
            </span>
          </div>
          <AudioButton text={expectedSentence} showSlow size="sm" />
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
        <button
          type="button"
          onClick={resetTask}
          className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 px-3.5 py-2 text-xs font-medium text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Сбросить
        </button>

        {checked === 'idle' ? (
          <button
            type="button"
            disabled={chosen.length !== current.tokens.length}
            onClick={handleCheck}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-40"
          >
            Проверить сборку
          </button>
        ) : (
          <button
            type="button"
            onClick={nextTask}
            className="inline-flex items-center gap-2 rounded-xl bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900"
          >
            Следующая фраза
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}

/* 3. RU -> KR Translation Drill */
export function TranslationDrill({ filterGrammarId }: { filterGrammarId?: string }) {
  const { recordGrammarPractice, speak } = useApp();

  const tasks = useMemo(() => {
    const all = GRAMMAR_ITEMS.flatMap((g) =>
      g.translationTasks.map((t) => ({ ...t, pattern: g.pattern, level: g.level }))
    );
    if (filterGrammarId) {
      const sub = all.filter((t) => t.grammarId === filterGrammarId);
      if (sub.length > 0) return sub;
    }
    return all;
  }, [filterGrammarId]);

  const [idx, setIdx] = useState(0);
  const [input, setInput] = useState('');
  const [result, setResult] = useState<AnswerCheckResult | null>(null);

  const current = tasks[idx % tasks.length];
  if (!current) return null;

  const handleCheck = () => {
    const res = checkKoreanAnswer(input, current.acceptedAnswers);
    setResult(res);
    speak(res.matchedTarget);
    if (res.status === 'exact' || res.status === 'almost') {
      recordGrammarPractice();
    }
  };

  const handleNext = () => {
    setInput('');
    setResult(null);
    setIdx((i) => (i + 1) % tasks.length);
  };

  return (
    <div className="space-y-4">
      <div className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-[#14161b]">
        <div className="flex items-center justify-between text-xs text-zinc-500">
          <span>
            Перевод {(idx % tasks.length) + 1} / {tasks.length} · {current.level} гып
          </span>
          <span lang="ko" className="font-kr rounded-md bg-indigo-50 px-2 py-0.5 font-semibold text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">
            Конструкция: {current.pattern}
          </span>
        </div>

        <div>
          <p className="text-xs text-zinc-400">Переведите фразу на корейский:</p>
          <p className="mt-1 text-lg font-semibold">{current.ruPrompt}</p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!result) handleCheck();
            else handleNext();
          }}
          className="space-y-3"
        >
          <label htmlFor="trans-drill-input" className="visually-hidden">
            Перевод фразы на хангыле
          </label>
          <input
            id="trans-drill-input"
            type="text"
            lang="ko"
            disabled={!!result}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.nativeEvent.isComposing || e.keyCode === 229)) {
                e.preventDefault();
              }
            }}
            placeholder="Введите перевод на хангыле..."
            className="font-kr w-full rounded-xl border border-zinc-300 bg-white px-4 py-3 text-base focus:border-indigo-500 dark:border-zinc-700 dark:bg-zinc-900"
          />

          {result && (
            <div className="space-y-2.5">
              <div
                className={`rounded-xl border p-3.5 text-sm ${
                  result.status === 'exact'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200'
                    : result.status === 'almost'
                    ? 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200'
                    : 'border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-semibold">
                      {result.status === 'exact' ? 'Отлично! ' : 'Эталонный вариант: '}
                    </span>
                    <span lang="ko" className="font-kr text-base font-semibold">
                      {result.matchedTarget}
                    </span>
                  </div>
                  <AudioButton text={result.matchedTarget} showSlow size="sm" />
                </div>
                {result.note && <p className="mt-1 text-xs">{result.note}</p>}
              </div>
              {result.status !== 'exact' && (
                <CharDiffView userText={input} expectedText={result.matchedTarget} />
              )}
            </div>
          )}

          <div className="flex justify-end">
            {!result ? (
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
              >
                Проверить перевод
              </button>
            ) : (
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center gap-2 rounded-xl bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900"
              >
                Следующая фраза
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </form>
      </div>

      {!result && <KoreanKeyboardHint value={input} onChange={setInput} compact />}
    </div>
  );
}

/* 4. Confusable Grammar Nuance Drill (TOPIK II precision) */
export function ConfusableGrammarDrill() {
  const { state, markNuanceDone, speak } = useApp();
  const [levelFilter, setLevelFilter] = useState<TopikLevel | 'all'>('all');
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);

  const pool = useMemo(
    () =>
      levelFilter === 'all'
        ? CONFUSABLE_GRAMMAR_TASKS
        : CONFUSABLE_GRAMMAR_TASKS.filter((t) => t.level === levelFilter),
    [levelFilter]
  );

  const current = pool[idx % Math.max(1, pool.length)];
  if (!current) return null;

  const doneCount = pool.filter((t) => (state.completedNuanceIds ?? []).includes(t.id)).length;
  const completedSentence = current.sentenceWithBlank.replace(
    '( ___ )',
    current.options[current.correctIndex]
  );

  const handleChoose = (optIdx: number) => {
    if (picked !== null) return;
    setPicked(optIdx);
    speak(completedSentence);
    if (optIdx === current.correctIndex) {
      markNuanceDone(current.id);
    }
  };

  const handleNext = () => {
    setPicked(null);
    setIdx((i) => (i + 1) % pool.length);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {(['all', 2, 3, 4] as const).map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => {
                setLevelFilter(lvl);
                setIdx(0);
                setPicked(null);
              }}
              className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                levelFilter === lvl
                  ? 'border-indigo-500 bg-indigo-600 text-white'
                  : 'border-zinc-200 bg-white text-zinc-600 dark:border-zinc-800 dark:bg-[#14161b] dark:text-zinc-300'
              }`}
            >
              {lvl === 'all' ? `Все (${CONFUSABLE_GRAMMAR_TASKS.length})` : `${lvl} гып`}
            </button>
          ))}
        </div>
        <span className="text-xs text-zinc-500">
          Разобрано верно: <strong>{doneCount}/{pool.length}</strong>
        </span>
      </div>

      <div className="space-y-5 rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-[#14161b]">
        <div className="flex items-center justify-between text-xs text-zinc-400">
          <span>
            Задача {(idx % pool.length) + 1} из {pool.length} · TOPIK {current.level} гып
          </span>
          <span className="rounded-md bg-amber-50 px-2 py-0.5 font-semibold text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
            Точный выбор нюанса
          </span>
        </div>

        <div className="space-y-2 rounded-xl border border-zinc-100 bg-zinc-50/70 p-5 text-center dark:border-zinc-800 dark:bg-zinc-900/50">
          <p lang="ko" className="font-kr text-xl font-semibold leading-relaxed sm:text-2xl">
            {current.sentenceWithBlank}
          </p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">{current.translationRu}</p>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2">
          {current.options.map((opt, oIdx) => {
            const isCorrect = oIdx === current.correctIndex;
            const isSelected = picked === oIdx;
            let cls =
              'border-zinc-200 bg-white hover:border-indigo-400 dark:border-zinc-700 dark:bg-zinc-900';
            if (picked !== null) {
              if (isCorrect) {
                cls =
                  'border-emerald-500 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200';
              } else if (isSelected) {
                cls =
                  'border-rose-500 bg-rose-50 text-rose-900 dark:bg-rose-950/50 dark:text-rose-200';
              } else {
                cls = 'border-zinc-200 opacity-55 dark:border-zinc-800';
              }
            }
            return (
              <button
                key={oIdx}
                type="button"
                disabled={picked !== null}
                onClick={() => handleChoose(oIdx)}
                lang="ko"
                className={`font-kr rounded-xl border px-4 py-3 text-base font-semibold transition ${cls}`}
              >
                {opt}
              </button>
            );
          })}
        </div>

        {picked !== null && (
          <div className="space-y-3 rounded-xl border border-zinc-200 bg-zinc-50/80 p-4 dark:border-zinc-800 dark:bg-zinc-900/60">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p lang="ko" className="font-kr text-base font-semibold">
                {completedSentence}
              </p>
              <AudioButton text={completedSentence} showSlow size="sm" />
            </div>
            <p className="text-xs leading-relaxed text-zinc-700 dark:text-zinc-300">
              <strong>Почему именно так: </strong>
              {current.explanationRu}
            </p>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900"
              >
                Следующая задача
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

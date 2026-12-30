import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, Sparkles, Volume2 } from 'lucide-react';
import { CONJUGATION_TASKS } from '../../data/grammar';
import { LISTENING_EXERCISES } from '../../data/listening';
import { useApp } from '../../context/AppContext';
import { checkKoreanAnswer } from '../../lib/koreanUtils';
import { buildStudyQueue, previewRatingIntervals } from '../../lib/srs';
import type { ConjugationTask, ListeningExercise, SrsRating, VocabItem } from '../../types';
import { AudioButton } from '../common/AudioButton';
import { CharDiffView } from '../common/CharDiffView';
import { ModalDialog } from '../common/ModalDialog';

type WarmupStep =
  | { kind: 'vocab'; item: VocabItem }
  | { kind: 'conjugation'; item: ConjugationTask }
  | { kind: 'listening'; item: ListeningExercise };

interface QuickWarmupModalProps {
  open: boolean;
  onClose: () => void;
}

export function QuickWarmupModal({ open, onClose }: QuickWarmupModalProps) {
  const {
    state,
    allVocab,
    rateVocabCard,
    markConjugationDone,
    markListeningDone,
    speak,
    notify,
  } = useApp();

  const [sessionSeed, setSessionSeed] = useState(0);
  const [stepIdx, setStepIdx] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [answerInput, setAnswerInput] = useState('');
  const [checkedStatus, setCheckedStatus] = useState<'idle' | 'exact' | 'almost' | 'wrong'>('idle');
  const [correctCount, setCorrectCount] = useState(0);
  const [finished, setFinished] = useState(false);

  const steps: WarmupStep[] = useMemo(() => {
    if (!open) return [];
    const vocabQueue = buildStudyQueue(allVocab, state.srs, 'smart', 5, state.settings.leechThreshold);
    const pendingConj = CONJUGATION_TASKS.filter((t) => !state.completedConjugationIds.includes(t.id));
    const conjPool = pendingConj.length >= 3 ? pendingConj : CONJUGATION_TASKS;
    const conjSlice = conjPool.slice(0, 3);

    const dictations = LISTENING_EXERCISES.filter((e) => e.type === 'dictation' && e.textKr);
    const pendingListen = dictations.filter((e) => !state.completedListeningIds.includes(e.id));
    const listenPool = pendingListen.length >= 2 ? pendingListen : dictations;
    const listenSlice = listenPool.slice(0, 2);

    return [
      ...vocabQueue.map((item): WarmupStep => ({ kind: 'vocab', item })),
      ...conjSlice.map((item): WarmupStep => ({ kind: 'conjugation', item })),
      ...listenSlice.map((item): WarmupStep => ({ kind: 'listening', item })),
    ];
    // Intentionally freeze the queue per modal open / restart
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, sessionSeed]);

  useEffect(() => {
    if (open) {
      setStepIdx(0);
      setRevealed(false);
      setAnswerInput('');
      setCheckedStatus('idle');
      setCorrectCount(0);
      setFinished(false);
    }
  }, [open, sessionSeed]);

  const current = steps[stepIdx];

  // Auto-play audio on listening steps
  useEffect(() => {
    if (open && !finished && current?.kind === 'listening' && current.item.textKr) {
      const timer = window.setTimeout(() => speak(current.item.textKr!), 250);
      return () => window.clearTimeout(timer);
    }
  }, [open, finished, current, speak]);

  const advance = () => {
    setRevealed(false);
    setAnswerInput('');
    setCheckedStatus('idle');
    if (stepIdx + 1 >= steps.length) {
      setFinished(true);
      notify('Быстрый разогрев завершён!', 'success');
    } else {
      setStepIdx((i) => i + 1);
    }
  };

  const handleVocabRate = (rating: SrsRating) => {
    if (!current || current.kind !== 'vocab') return;
    rateVocabCard(current.item.id, rating);
    if (rating >= 3) setCorrectCount((c) => c + 1);
    advance();
  };

  const handleCheckConjugation = () => {
    if (!current || current.kind !== 'conjugation') return;
    const accepted = [current.item.expected, ...(current.item.acceptedVariants ?? [])];
    const res = checkKoreanAnswer(answerInput, accepted);
    setCheckedStatus(res.status);
    if (res.status === 'exact' || res.status === 'almost') {
      markConjugationDone(current.item.id);
      setCorrectCount((c) => c + 1);
    }
  };

  const handleCheckListening = () => {
    if (!current || current.kind !== 'listening' || !current.item.textKr) return;
    const res = checkKoreanAnswer(answerInput, [current.item.textKr]);
    setCheckedStatus(res.status);
    if (res.status === 'exact' || res.status === 'almost') {
      markListeningDone(current.item.id);
      setCorrectCount((c) => c + 1);
    }
  };

  const stepLabel = (s: WarmupStep) => {
    if (s.kind === 'vocab') return 'Словарь SRS';
    if (s.kind === 'conjugation') return 'Спряжение';
    return 'Диктант на слух';
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Быстрый разогрев (5 минут)"
      subtitle="5 слов SRS · 3 спряжения · 2 коротких аудирования"
      maxWidthClass="w-[min(95vw,38rem)]"
    >
      {finished ? (
        <div className="space-y-5 py-4 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
            <Sparkles className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-lg font-semibold">Отличный разогрев!</h2>
            <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
              Выполнено {steps.length} заданий, точных ответов: {correctCount} из {steps.length}.
            </p>
          </div>
          <div className="flex justify-center gap-2.5">
            <button
              type="button"
              onClick={() => setSessionSeed((s) => s + 1)}
              className="rounded-xl border border-zinc-200 px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              Ещё один раунд
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
            >
              Вернуться к обзору
            </button>
          </div>
        </div>
      ) : current ? (
        <div className="space-y-5">
          {/* Progress header */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                {stepLabel(current)}
              </span>
              <span className="text-zinc-500 dark:text-zinc-400">
                Шаг {stepIdx + 1} из {steps.length}
              </span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
              <div
                className="h-full rounded-full bg-indigo-600 transition-all duration-300"
                style={{ width: `${((stepIdx + 1) / steps.length) * 100}%` }}
              />
            </div>
          </div>

          {/* Step Type 1: Vocab SRS */}
          {current.kind === 'vocab' && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-zinc-200 bg-zinc-50/70 p-6 text-center dark:border-zinc-800 dark:bg-zinc-900/50">
                <span className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">
                  {current.item.pos} · TOPIK {current.item.level} гып
                </span>
                <p lang="ko" className="font-kr mt-2 text-3xl font-bold tracking-tight">
                  {current.item.korean}
                </p>
                {current.item.pronunciation && revealed && (
                  <p lang="ko" className="font-kr mt-1 text-sm text-indigo-600 dark:text-indigo-400">
                    {current.item.pronunciation}
                  </p>
                )}
                <div className="mt-3 flex justify-center">
                  <AudioButton text={current.item.korean} showSlow size="sm" label="Слушать" />
                </div>

                {revealed && (
                  <div className="mt-5 space-y-2 border-t border-zinc-200 pt-4 text-left dark:border-zinc-800">
                    <p className="text-base font-semibold">{current.item.russian}</p>
                    {current.item.examples[0] && (
                      <div className="rounded-lg bg-white p-2.5 text-sm dark:bg-zinc-900">
                        <p lang="ko" className="font-kr font-medium">
                          {current.item.examples[0].kr}
                        </p>
                        <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                          {current.item.examples[0].ru}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {!revealed ? (
                <button
                  type="button"
                  onClick={() => setRevealed(true)}
                  className="w-full rounded-xl bg-zinc-900 py-3 text-sm font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white"
                >
                  Показать ответ
                </button>
              ) : (
                <div className="grid grid-cols-4 gap-2">
                  {([1, 2, 3, 4] as SrsRating[]).map((r) => {
                    const labels: Record<SrsRating, { name: string; cls: string }> = {
                      1: { name: 'Снова', cls: 'border-rose-200 text-rose-700 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-300 dark:hover:bg-rose-950/50' },
                      2: { name: 'Трудно', cls: 'border-amber-200 text-amber-700 hover:bg-amber-50 dark:border-amber-900 dark:text-amber-300 dark:hover:bg-amber-950/50' },
                      3: { name: 'Хорошо', cls: 'border-emerald-200 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-900 dark:text-emerald-300 dark:hover:bg-emerald-950/50' },
                      4: { name: 'Легко', cls: 'border-indigo-200 text-indigo-700 hover:bg-indigo-50 dark:border-indigo-900 dark:text-indigo-300 dark:hover:bg-indigo-950/50' },
                    };
                    const previews = previewRatingIntervals(state.srs[current.item.id], current.item.id);
                    return (
                      <button
                        key={r}
                        type="button"
                        onClick={() => handleVocabRate(r)}
                        className={`flex flex-col items-center rounded-xl border py-2.5 text-xs font-semibold transition ${labels[r].cls}`}
                      >
                        <span>{labels[r].name}</span>
                        <span className="mt-0.5 text-[10px] opacity-75">{previews[r]}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Step Type 2: Conjugation */}
          {current.kind === 'conjugation' && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-zinc-200 bg-zinc-50/70 p-5 text-center dark:border-zinc-800 dark:bg-zinc-900/50">
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Образуйте форму ({current.item.meaningRu})
                </p>
                <div className="mt-2 flex items-center justify-center gap-3 text-2xl font-bold">
                  <span lang="ko" className="font-kr">{current.item.lemma}</span>
                  <span className="text-zinc-400">+</span>
                  <span lang="ko" className="font-kr text-indigo-600 dark:text-indigo-400">
                    {current.item.targetPattern}
                  </span>
                </div>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (checkedStatus === 'idle') handleCheckConjugation();
                  else advance();
                }}
                className="space-y-3"
              >
                <label htmlFor="warmup-conj-input" className="visually-hidden">
                  Введите спряжённую форму на хангыле
                </label>
                <input
                  id="warmup-conj-input"
                  type="text"
                  lang="ko"
                  autoFocus
                  disabled={checkedStatus !== 'idle'}
                  value={answerInput}
                  onChange={(e) => setAnswerInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && (e.nativeEvent.isComposing || e.keyCode === 229)) {
                      e.preventDefault();
                    }
                  }}
                  placeholder="Введите ответ на хангыле..."
                  className="font-kr w-full rounded-xl border border-zinc-300 bg-white px-4 py-3 text-lg focus:border-indigo-500 dark:border-zinc-700 dark:bg-zinc-900"
                />

                {checkedStatus !== 'idle' && (
                  <div className="space-y-2.5">
                    <div
                      className={`rounded-xl border p-3 text-sm ${
                        checkedStatus === 'exact'
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200'
                          : 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold">
                          Ответ:{' '}
                          <span lang="ko" className="font-kr text-base">
                            {current.item.expected}
                          </span>
                        </span>
                        <AudioButton text={current.item.expected} size="sm" />
                      </div>
                      <p className="mt-1 text-xs opacity-90">{current.item.explanation}</p>
                    </div>
                    {checkedStatus !== 'exact' && (
                      <CharDiffView userText={answerInput} expectedText={current.item.expected} showLegend={false} />
                    )}
                  </div>
                )}

                <div className="flex justify-end">
                  {checkedStatus === 'idle' ? (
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
                      onClick={advance}
                      className="inline-flex items-center gap-2 rounded-xl bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900"
                    >
                      Дальше
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </form>
            </div>
          )}

          {/* Step Type 3: Listening Dictation */}
          {current.kind === 'listening' && current.item.textKr && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-zinc-200 bg-zinc-50/70 p-5 text-center dark:border-zinc-800 dark:bg-zinc-900/50">
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Прослушайте фразу и запишите услышанное на хангыле
                </p>
                <div className="mt-3 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => speak(current.item.textKr!)}
                    className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
                  >
                    <Volume2 className="h-4 w-4" aria-hidden="true" />
                    Повторить (1.0×)
                  </button>
                  <button
                    type="button"
                    onClick={() => speak(current.item.textKr!, 0.7)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                  >
                    Медленно (0.7×)
                  </button>
                </div>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (checkedStatus === 'idle') handleCheckListening();
                  else advance();
                }}
                className="space-y-3"
              >
                <label htmlFor="warmup-listen-input" className="visually-hidden">
                  Запишите услышанную фразу на хангыле
                </label>
                <input
                  id="warmup-listen-input"
                  type="text"
                  lang="ko"
                  autoFocus
                  disabled={checkedStatus !== 'idle'}
                  value={answerInput}
                  onChange={(e) => setAnswerInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && (e.nativeEvent.isComposing || e.keyCode === 229)) {
                      e.preventDefault();
                    }
                  }}
                  placeholder="Напечатайте услышанную фразу..."
                  className="font-kr w-full rounded-xl border border-zinc-300 bg-white px-4 py-3 text-base focus:border-indigo-500 dark:border-zinc-700 dark:bg-zinc-900"
                />

                {checkedStatus !== 'idle' && (
                  <div className="space-y-2.5">
                    <CharDiffView userText={answerInput} expectedText={current.item.textKr} />
                    <div className="rounded-xl border border-zinc-200 bg-white p-3 text-sm dark:border-zinc-800 dark:bg-zinc-900">
                      <p lang="ko" className="font-kr font-medium">
                        {current.item.textKr}
                      </p>
                      <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                        {current.item.translationRu}
                      </p>
                    </div>
                  </div>
                )}

                <div className="flex justify-end">
                  {checkedStatus === 'idle' ? (
                    <button
                      type="submit"
                      className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
                    >
                      Проверить
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={advance}
                      className="inline-flex items-center gap-2 rounded-xl bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900"
                    >
                      {stepIdx + 1 >= steps.length ? 'Завершить' : 'Дальше'}
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </form>
            </div>
          )}
        </div>
      ) : null}
    </ModalDialog>
  );
}

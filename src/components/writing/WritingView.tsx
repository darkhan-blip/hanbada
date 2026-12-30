import { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  BookMarked,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Grid,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { WRITING_PHRASEBANK, WRITING_TASKS } from '../../data/writing';
import { useApp } from '../../context/AppContext';
import { reviewKoreanWritingWithGemini } from '../../lib/geminiClient';
import type { TopikLevel } from '../../types';
import { AudioButton } from '../common/AudioButton';
import { KoreanKeyboardHint } from '../common/KoreanKeyboardHint';

export function WritingView() {
  const { state, saveWritingDraft, markWritingDone, setActiveSection, notify } = useApp();

  const [levelFilter, setLevelFilter] = useState<TopikLevel | 'all'>('all');
  const [selectedId, setSelectedId] = useState<string>(WRITING_TASKS[0].id);
  const [showWongoji, setShowWongoji] = useState(false);
  const [showModel, setShowModel] = useState(false);
  const [showPhrasebank, setShowPhrasebank] = useState(false);

  const visibleTasks = useMemo(
    () => (levelFilter === 'all' ? WRITING_TASKS : WRITING_TASKS.filter((t) => t.level === levelFilter)),
    [levelFilter]
  );

  // Timer state
  const task = useMemo(
    () => visibleTasks.find((t) => t.id === selectedId) ?? visibleTasks[0] ?? WRITING_TASKS[0],
    [selectedId, visibleTasks]
  );

  const [secondsLeft, setSecondsLeft] = useState(task.recommendedMinutes * 60);
  const [timerRunning, setTimerRunning] = useState(false);

  // Optional Gemini AI review state
  const [aiLoading, setAiLoading] = useState(false);
  const [aiFeedback, setAiFeedback] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  const text = state.writingDrafts[task.id] ?? '';

  useEffect(() => {
    setSecondsLeft(task.recommendedMinutes * 60);
    setTimerRunning(false);
    setShowModel(false);
    setAiFeedback(null);
    setAiError(null);
  }, [task.id, task.recommendedMinutes]);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          setTimerRunning(false);
          notify('Время таймера истекло!', 'info');
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, notify]);

  const charsWithSpaces = Array.from(text).length;
  const charsWithoutSpaces = Array.from(text.replace(/\s+/g, '')).length;

  const checklistStatus = useMemo(() => {
    return task.checklist.map((item) => ({
      ...item,
      satisfied: item.matchers.some((m) => text.includes(m)),
    }));
  }, [task, text]);

  const satisfiedCount = checklistStatus.filter((c) => c.satisfied).length;
  const isCompleted = state.completedWritingIds.includes(task.id);

  // Build 원고지 cells (rows of 20)
  const wongojiCells = useMemo(() => {
    const chars = Array.from(text.replace(/\r/g, ''));
    const cells: string[] = [];
    for (const ch of chars) {
      if (ch === '\n') {
        const rem = cells.length % 20;
        if (rem !== 0) {
          for (let i = 0; i < 20 - rem; i++) cells.push('');
        }
      } else {
        cells.push(ch);
      }
    }
    const minCells = Math.max(200, Math.ceil(cells.length / 20) * 20);
    while (cells.length < minCells) cells.push('');
    return cells;
  }, [text]);

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const handleAiCheck = async () => {
    if (!text.trim()) {
      notify('Сначала напишите текст на корейском.', 'info');
      return;
    }
    if (!state.settings.geminiApiKey.trim()) {
      setAiError('Чтобы воспользоваться ИИ-проверкой, укажите свой Gemini API-ключ в Настройках.');
      return;
    }
    setAiLoading(true);
    setAiError(null);
    setAiFeedback(null);
    try {
      const res = await reviewKoreanWritingWithGemini({
        apiKey: state.settings.geminiApiKey,
        model: state.settings.geminiModel,
        taskTitle: task.title,
        taskPromptRu: task.promptRu,
        targetLevel: task.level,
        userTextKr: text,
      });
      setAiFeedback(res.feedbackMarkdown);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Не удалось выполнить ИИ-проверку.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleMarkDone = () => {
    markWritingDone(task.id);
    notify('Задание по письму отмечено выполненным!', 'success');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Письмо: от заметок до эссе TOPIK II</h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          Прикладные задания с авто-чеклистом лексики и грамматики, сеткой 원고지, таймером и подсказкой раскладки 2-벌식.
        </p>
      </div>

      {/* Level filter + Task Selector Pills */}
      <div className="space-y-3">
        <div className="flex flex-wrap gap-1.5">
          {(['all', 1, 2, 3, 4, 5] as const).map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => setLevelFilter(lvl)}
              className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                levelFilter === lvl
                  ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900'
                  : 'border-zinc-200 bg-white text-zinc-600 dark:border-zinc-800 dark:bg-[#14161b] dark:text-zinc-300'
              }`}
            >
              {lvl === 'all' ? `Все задания (${WRITING_TASKS.length})` : `${lvl} гып`}
            </button>
          ))}
        </div>

        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {visibleTasks.map((t) => {
            const active = t.id === task.id;
            const done = state.completedWritingIds.includes(t.id);
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSelectedId(t.id)}
                className={`rounded-xl border p-3.5 text-left transition ${
                  active
                    ? 'border-indigo-500 bg-indigo-50/70 dark:border-indigo-400 dark:bg-indigo-500/15'
                    : 'border-zinc-200 bg-white hover:bg-zinc-50 dark:border-zinc-800 dark:bg-[#14161b] dark:hover:bg-zinc-900'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                    {t.level} гып · {t.format}
                  </span>
                  {done && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />}
                </div>
                <p className="mt-1 line-clamp-2 text-xs font-semibold">{t.title}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Editor Workspace */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">
          {/* Prompt Card */}
          <div className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#14161b]">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                  {task.format} · TOPIK {task.level} гып
                </span>
                <h2 className="mt-0.5 text-lg font-bold">{task.title}</h2>
              </div>

              {/* Timer */}
              <div className="flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 dark:border-zinc-800 dark:bg-zinc-900">
                <Clock className="h-3.5 w-3.5 text-zinc-400" aria-hidden="true" />
                <span className="font-mono text-xs font-semibold tabular-nums">
                  {formatTimer(secondsLeft)}
                </span>
                <button
                  type="button"
                  onClick={() => setTimerRunning((r) => !r)}
                  aria-label={timerRunning ? 'Пауза таймера' : 'Запустить таймер'}
                  className="inline-flex h-6 w-6 items-center justify-center rounded-md hover:bg-zinc-200 dark:hover:bg-zinc-800"
                >
                  {timerRunning ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTimerRunning(false);
                    setSecondsLeft(task.recommendedMinutes * 60);
                  }}
                  aria-label="Сбросить таймер"
                  className="inline-flex h-6 w-6 items-center justify-center rounded-md hover:bg-zinc-200 dark:hover:bg-zinc-800"
                >
                  <RotateCcw className="h-3 w-3" />
                </button>
              </div>
            </div>

            <p className="mt-2.5 text-sm leading-relaxed text-zinc-600 dark:text-zinc-300">
              {task.promptRu}
            </p>

            {/* Structured Chart Data Card for TOPIK II №53 */}
            {task.chartData && (
              <div className="mt-4 space-y-3 rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-900/60">
                <div className="flex items-center gap-2 text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                  <BarChart3 className="h-4 w-4" aria-hidden="true" />
                  <span lang="ko" className="font-kr">{task.chartData.title}</span>
                </div>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">{task.chartData.subtitle}</p>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-zinc-200 text-zinc-500 dark:border-zinc-700">
                        <th scope="col" className="py-1.5 pr-3 font-medium">Показатель</th>
                        <th scope="col" className="py-1.5 px-2 font-semibold">{task.chartData.colA}</th>
                        {task.chartData.colB && (
                          <th scope="col" className="py-1.5 pl-2 font-semibold">{task.chartData.colB}</th>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-200/70 dark:divide-zinc-800">
                      {task.chartData.rows.map((row, idx) => (
                        <tr key={idx}>
                          <td className="py-1.5 pr-3 font-medium">{row.label}</td>
                          <td className="py-1.5 px-2 font-mono font-semibold">{row.valueA}</td>
                          {task.chartData?.colB && (
                            <td className="py-1.5 pl-2 font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                              {row.valueB}
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="border-t border-zinc-200/70 pt-2 text-xs dark:border-zinc-800">
                  <span className="font-semibold text-zinc-600 dark:text-zinc-300">Указанные причины (원인):</span>
                  <ul className="mt-1 list-disc space-y-0.5 pl-4 text-zinc-600 dark:text-zinc-400">
                    {task.chartData.causes.map((c, idx) => (
                      <li key={idx}>{c}</li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </div>

          {/* Editor Box */}
          <div className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#14161b]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="writing-editor" className="text-xs font-semibold text-zinc-500">
                Ваш текст на корейском (черновик сохраняется автоматически)
              </label>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowWongoji((w) => !w)}
                  aria-pressed={showWongoji}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                    showWongoji
                      ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300'
                      : 'border-zinc-200 text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300'
                  }`}
                >
                  <Grid className="h-3.5 w-3.5" aria-hidden="true" />
                  Сетка 원고지
                </button>
              </div>
            </div>

            <textarea
              id="writing-editor"
              rows={7}
              lang="ko"
              value={text}
              onChange={(e) => saveWritingDraft(task.id, e.target.value)}
              placeholder="한국어로 글을 작성해 보세요..."
              className="font-kr w-full rounded-xl border border-zinc-300 bg-zinc-50/40 p-4 text-base leading-relaxed focus:border-indigo-500 focus:bg-white dark:border-zinc-700 dark:bg-zinc-900/60 dark:focus:bg-zinc-900"
            />

            {/* Character Counters */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap gap-3 text-zinc-500 dark:text-zinc-400">
                <span>
                  С пробелами:{' '}
                  <strong
                    className={
                      charsWithSpaces >= task.minChars && charsWithSpaces <= task.maxChars
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-zinc-900 dark:text-zinc-100'
                    }
                  >
                    {charsWithSpaces}
                  </strong>{' '}
                  (цель: {task.minChars}–{task.maxChars})
                </span>
                <span>
                  Без пробелов: <strong className="text-zinc-900 dark:text-zinc-100">{charsWithoutSpaces}</strong>
                </span>
              </div>

              {text.trim().length > 0 && <AudioButton text={text} size="sm" label="Прослушать свой текст" />}
            </div>

            {/* Optional 원고지 TOPIK Manuscript Grid */}
            {showWongoji && (
              <div className="space-y-1.5 pt-2">
                <div className="flex items-center justify-between text-[11px] text-zinc-500">
                  <span>Бланк TOPIK (원고지 · 20 клеток в строке)</span>
                  <span>Заполнено клеток: {charsWithSpaces}</span>
                </div>
                <div className="overflow-x-auto rounded-xl border border-rose-300/70 bg-rose-50/20 p-2 dark:border-rose-900/60 dark:bg-rose-950/10">
                  <div className="wongoji-grid border-t border-l border-rose-300/70 dark:border-rose-800/70">
                    {wongojiCells.map((ch, idx) => (
                      <div
                        key={idx}
                        lang="ko"
                        className="font-kr relative flex aspect-square items-center justify-center border-r border-b border-rose-300/60 text-sm font-medium text-zinc-900 dark:border-rose-800/60 dark:text-zinc-100"
                      >
                        {ch === ' ' ? (
                          <span className="text-[9px] text-rose-300 dark:text-rose-800">·</span>
                        ) : (
                          ch
                        )}
                        {(idx + 1) % 100 === 0 && (
                          <span className="pointer-events-none absolute right-0.5 bottom-0 text-[8px] font-mono text-rose-500">
                            {idx + 1}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 pt-3 dark:border-zinc-800">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setShowModel((m) => !m)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 px-3.5 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  {showModel ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  {showModel ? 'Скрыть эталон' : 'Эталонный ответ'}
                </button>

                <button
                  type="button"
                  disabled={aiLoading}
                  onClick={handleAiCheck}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50/70 px-3.5 py-2 text-xs font-semibold text-indigo-800 hover:bg-indigo-100 disabled:opacity-50 dark:border-indigo-800 dark:bg-indigo-500/15 dark:text-indigo-200"
                >
                  {aiLoading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  Проверить текст (ИИ)
                </button>
              </div>

              <button
                type="button"
                onClick={handleMarkDone}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                  isCompleted
                    ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                    : 'bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900'
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                {isCompleted ? 'Выполнено ✓' : 'Завершить задание'}
              </button>
            </div>
          </div>

          {/* 2-Beolsik Virtual Keyboard linked to editor */}
          <KoreanKeyboardHint
            value={text}
            onChange={(next) => saveWritingDraft(task.id, next)}
          />

          {/* AI Error or Feedback */}
          {aiError && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
              <span>{aiError}</span>
              {!state.settings.geminiApiKey.trim() && (
                <button
                  type="button"
                  onClick={() => setActiveSection('settings')}
                  className="rounded-lg bg-amber-600 px-3 py-1.5 font-semibold text-white hover:bg-amber-500"
                >
                  Открыть Настройки
                </button>
              )}
            </div>
          )}

          {aiFeedback && (
            <div className="space-y-2 rounded-2xl border border-indigo-200 bg-indigo-50/40 p-5 dark:border-indigo-900/70 dark:bg-indigo-950/20">
              <div className="flex items-center gap-2 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                Разбор преподавателя (Gemini API)
              </div>
              <div className="whitespace-pre-wrap text-sm leading-relaxed text-zinc-800 dark:text-zinc-200">
                {aiFeedback}
              </div>
            </div>
          )}

          {/* Model Answer */}
          {showModel && (
            <div className="space-y-2.5 rounded-2xl border border-emerald-200/80 bg-emerald-50/40 p-5 dark:border-emerald-900/60 dark:bg-emerald-950/20">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                  Эталонный вариант для самопроверки
                </h3>
                <AudioButton text={task.modelAnswerKr} showSlow size="sm" />
              </div>
              <p lang="ko" className="font-kr text-base leading-relaxed font-medium">
                {task.modelAnswerKr}
              </p>
              <p className="border-t border-emerald-200/60 pt-2 text-xs leading-relaxed text-zinc-600 dark:border-emerald-900/50 dark:text-zinc-400">
                {task.modelAnswerRu}
              </p>
            </div>
          )}
        </div>

        {/* Right Sidebar: Auto Checklist & Tips */}
        <aside className="space-y-4 lg:col-span-4">
          <div className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#14161b]">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">Целевой чек-лист</h3>
              <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                {satisfiedCount}/{task.checklist.length}
              </span>
            </div>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              Пункты отмечаются автоматически по мере ввода слов и грамматики.
            </p>
            <ul className="mt-3 space-y-2">
              {checklistStatus.map((item) => (
                <li
                  key={item.id}
                  className={`flex items-start gap-2.5 rounded-xl border p-2.5 text-xs transition ${
                    item.satisfied
                      ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900 dark:border-emerald-900/70 dark:bg-emerald-950/35 dark:text-emerald-200'
                      : 'border-zinc-200/80 bg-zinc-50/50 text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900/40 dark:text-zinc-300'
                  }`}
                >
                  <CheckCircle2
                    className={`mt-0.5 h-4 w-4 shrink-0 ${
                      item.satisfied ? 'text-emerald-600 dark:text-emerald-400' : 'text-zinc-300 dark:text-zinc-700'
                    }`}
                    aria-hidden="true"
                  />
                  <div>
                    <span className="block font-medium">{item.label}</span>
                    <span className="text-[10px] opacity-70">
                      {item.type === 'word' ? 'Целевая лексика' : 'Грамматика'}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#14161b]">
            <h3 className="text-sm font-semibold">Методические подсказки</h3>
            <ul className="mt-2.5 list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
              {task.tips.map((tip, idx) => (
                <li key={idx}>{tip}</li>
              ))}
            </ul>
          </div>

          {/* Collapsible TOPIK II Writing Phrasebank */}
          <div className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#14161b]">
            <button
              type="button"
              onClick={() => setShowPhrasebank((s) => !s)}
              aria-expanded={showPhrasebank}
              className="flex w-full items-center justify-between text-left"
            >
              <span className="inline-flex items-center gap-2 text-sm font-semibold">
                <BookMarked className="h-4 w-4 text-indigo-500" aria-hidden="true" />
                Клише TOPIK II (вставка)
              </span>
              <span className="text-xs font-medium text-indigo-600 dark:text-indigo-400">
                {showPhrasebank ? 'Скрыть' : 'Открыть'}
              </span>
            </button>
            {showPhrasebank && (
              <div className="mt-3 space-y-3">
                {WRITING_PHRASEBANK.map((grp) => (
                  <div key={grp.category} className="space-y-1.5">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                      {grp.category}
                    </div>
                    {grp.phrases.map((ph, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          const sep = text && !text.endsWith(' ') && !text.endsWith('\n') ? ' ' : '';
                          saveWritingDraft(task.id, `${text}${sep}${ph.kr}`);
                        }}
                        className="w-full rounded-xl border border-zinc-200/80 bg-zinc-50/60 p-2.5 text-left transition hover:border-indigo-400 hover:bg-indigo-50/40 dark:border-zinc-800 dark:bg-zinc-900/50"
                      >
                        <p lang="ko" className="font-kr text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                          {ph.kr}
                        </p>
                        <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">{ph.ru}</p>
                      </button>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

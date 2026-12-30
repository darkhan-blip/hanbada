import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  FileText,
  Flame,
  Headphones,
  Layers,
  PenTool,
  Target,
  Zap,
} from 'lucide-react';
import { CONFUSABLE_GRAMMAR_TASKS, CONJUGATION_TASKS, GRAMMAR_ITEMS } from '../../data/grammar';
import { LISTENING_EXERCISES, PHONETIC_CARDS } from '../../data/listening';
import { READING_TEXTS } from '../../data/reading';
import { WRITING_TASKS } from '../../data/writing';
import { useApp } from '../../context/AppContext';
import { getQueueCounts } from '../../lib/srs';
import { calculateStreak, ensureDailyActivity, getLocalDateKey } from '../../lib/storage';
import { ActivityHeatmap } from './ActivityHeatmap';

interface DashboardViewProps {
  onStartWarmup: () => void;
  onOpenLeeches: () => void;
}

export function DashboardView({ onStartWarmup, onOpenLeeches }: DashboardViewProps) {
  const { state, allVocab, setActiveSection } = useApp();

  const today = ensureDailyActivity(state.activityByDate, getLocalDateKey());
  const { currentStreak, bestStreak } = calculateStreak(state.activityByDate);
  const queue = getQueueCounts(allVocab, state.srs, state.settings.leechThreshold);

  const goals = state.settings.dailyGoals;
  const practiceToday = today.grammarDrills + today.listeningDone + today.writingDone + today.readingDone;

  // Skill progress (0-100%)
  const studiedVocab = Object.values(state.srs).filter((c) => c.repetitions > 0).length;
  const vocabPct = Math.min(100, Math.round((studiedVocab / Math.max(1, allVocab.length)) * 100));

  const grammarTotal = GRAMMAR_ITEMS.length + CONJUGATION_TASKS.length + CONFUSABLE_GRAMMAR_TASKS.length;
  const grammarDone =
    state.masteredGrammarIds.length +
    state.completedConjugationIds.length +
    (state.completedNuanceIds?.length ?? 0);
  const grammarPct = Math.min(100, Math.round((grammarDone / Math.max(1, grammarTotal)) * 100));

  const listeningTotal = LISTENING_EXERCISES.length + PHONETIC_CARDS.length;
  const listeningDone = state.completedListeningIds.length + state.completedPhoneticIds.length;
  const listeningPct = Math.min(100, Math.round((listeningDone / Math.max(1, listeningTotal)) * 100));

  const writingPct = Math.min(
    100,
    Math.round((state.completedWritingIds.length / Math.max(1, WRITING_TASKS.length)) * 100)
  );

  const skills = [
    {
      label: 'Словарь (SRS)',
      pct: vocabPct,
      detail: `${studiedVocab} / ${allVocab.length} слов · выучено: ${queue.masteredCount}`,
      color: 'bg-indigo-600 dark:bg-indigo-400',
      section: 'vocabulary' as const,
      icon: Layers,
    },
    {
      label: 'Грамматика',
      pct: grammarPct,
      detail: `${state.masteredGrammarIds.length}/${GRAMMAR_ITEMS.length} тем · ${state.completedConjugationIds.length}/${CONJUGATION_TASKS.length} спряж. · ${state.completedNuanceIds?.length ?? 0}/${CONFUSABLE_GRAMMAR_TASKS.length} нюансы`,
      color: 'bg-emerald-600 dark:bg-emerald-400',
      section: 'grammar' as const,
      icon: BookOpen,
    },
    {
      label: 'Аудирование и фонетика',
      pct: listeningPct,
      detail: `${state.completedListeningIds.length}/${LISTENING_EXERCISES.length} аудио · ${state.completedPhoneticIds.length}/${PHONETIC_CARDS.length} фонетика`,
      color: 'bg-sky-600 dark:bg-sky-400',
      section: 'listening' as const,
      icon: Headphones,
    },
    {
      label: 'Письмо',
      pct: writingPct,
      detail: `${state.completedWritingIds.length} / ${WRITING_TASKS.length} заданий · чтение: ${state.completedReadingIds.length}/${READING_TEXTS.length}`,
      color: 'bg-amber-600 dark:bg-amber-400',
      section: 'writing' as const,
      icon: PenTool,
    },
  ];

  const goalBars = [
    { label: 'Новые слова', done: today.newWords, target: goals.newWords },
    { label: 'Повторения SRS', done: today.reviews, target: goals.reviews },
    { label: 'Практика (грам./слух/письмо)', done: practiceToday, target: goals.practiceTasks },
  ];

  return (
    <div className="space-y-6">
      {/* Header + Quick Warmup CTA */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Обзор обучения</h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Системный маршрут до уверенного TOPIK 4–5 гыпа · всё сохраняется локально и работает офлайн.
          </p>
        </div>

        <button
          type="button"
          onClick={onStartWarmup}
          className="inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-500 active:scale-[0.99]"
        >
          <Zap className="h-4 w-4" aria-hidden="true" />
          <span>Быстрый разогрев (5 мин)</span>
        </button>
      </div>

      {/* Leeches alert if any */}
      {queue.leechCount > 0 && (
        <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-amber-200/90 bg-amber-50/70 px-4 py-3.5 dark:border-amber-900/60 dark:bg-amber-950/30 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            <div className="text-sm">
              <span className="font-semibold text-amber-950 dark:text-amber-100">
                Проблемные слова (Leeches): {queue.leechCount}
              </span>
              <p className="text-xs text-amber-800/80 dark:text-amber-300/80">
                В этих словах вы ошибаетесь чаще всего — короткая точечная проработка быстро их закрепит.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenLeeches}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-500"
          >
            Разобрать ошибки
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Top Metrics: Daily Goals + Streak */}
      <div className="grid gap-4 lg:grid-cols-3">
        <section className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#14161b] lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="inline-flex items-center gap-2 text-sm font-semibold">
              <Target className="h-4 w-4 text-indigo-500" aria-hidden="true" />
              Дневная цель
            </h2>
            <button
              type="button"
              onClick={() => setActiveSection('settings')}
              className="text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200"
            >
              Изменить цели
            </button>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            {goalBars.map((g) => {
              const pct = Math.min(100, Math.round((g.done / Math.max(1, g.target)) * 100));
              return (
                <div
                  key={g.label}
                  className="rounded-xl border border-zinc-100 bg-zinc-50/70 p-3.5 dark:border-zinc-800/80 dark:bg-zinc-900/50"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">{g.label}</span>
                    <span className="text-xs font-semibold">
                      {g.done}/{g.target}
                    </span>
                  </div>
                  <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        pct >= 100 ? 'bg-emerald-500' : 'bg-indigo-600 dark:bg-indigo-400'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="flex flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#14161b]">
          <div className="flex items-center justify-between">
            <h2 className="inline-flex items-center gap-2 text-sm font-semibold">
              <Flame className="h-4 w-4 text-orange-500" aria-hidden="true" />
              Серия дней
            </h2>
            <span className="text-xs text-zinc-500 dark:text-zinc-400">Рекорд: {bestStreak}</span>
          </div>

          <div className="my-3 flex items-baseline gap-2">
            <span className="text-4xl font-bold tracking-tight">{currentStreak}</span>
            <span className="text-sm text-zinc-500 dark:text-zinc-400">
              {currentStreak === 1 ? 'день подряд' : 'дней подряд'}
            </span>
          </div>

          <div className="flex items-center justify-between border-t border-zinc-100 pt-3 text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
            <span>К повтору сегодня</span>
            <button
              type="button"
              onClick={() => setActiveSection('vocabulary')}
              className="font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
            >
              {queue.dueCount} слов · новых: {queue.newCount}
            </button>
          </div>
        </section>
      </div>

      {/* 4 Skills Progress */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#14161b]">
        <h2 className="text-sm font-semibold">Прогресс по 4 навыкам</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {skills.map((s) => {
            const Icon = s.icon;
            return (
              <button
                key={s.label}
                type="button"
                onClick={() => setActiveSection(s.section)}
                className="group rounded-xl border border-zinc-200/80 bg-zinc-50/40 p-4 text-left transition hover:border-zinc-300 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900/30 dark:hover:border-zinc-700 dark:hover:bg-zinc-900/70"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 text-sm font-semibold">
                    <Icon className="h-4 w-4 text-zinc-500 group-hover:text-indigo-500" aria-hidden="true" />
                    {s.label}
                  </span>
                  <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-300">{s.pct}%</span>
                </div>
                <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-zinc-200/80 dark:bg-zinc-800">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${s.color}`}
                    style={{ width: `${Math.max(s.pct, s.pct > 0 ? 3 : 0)}%` }}
                  />
                </div>
                <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">{s.detail}</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Activity Heatmap + Reading Quick Entry */}
      <div className="grid gap-4 lg:grid-cols-3">
        <section className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#14161b] lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold">Календарь активности</h2>
            <span className="text-xs text-zinc-500 dark:text-zinc-400">
              Сегодня: {today.totalActions} действий
            </span>
          </div>
          <ActivityHeatmap activityByDate={state.activityByDate} />
        </section>

        <section className="flex flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#14161b]">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-zinc-100 px-2.5 py-1 text-[11px] font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              Интерактивное чтение
            </span>
            <h2 className="mt-3 text-base font-semibold">Читайте и пополняйте SRS в один клик</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
              {READING_TEXTS.length} адаптированных текстов (1–5 гып) или вставьте любой свой корейский текст из
              учебника, слушайте по предложениям и добавляйте незнакомые слова прямо в карточки.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveSection('reading')}
            className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-xs font-semibold text-zinc-800 transition hover:border-indigo-300 hover:text-indigo-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-indigo-500/60 dark:hover:text-indigo-300"
          >
            Открыть ридер
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </section>
      </div>
    </div>
  );
}

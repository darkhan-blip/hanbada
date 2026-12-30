import { useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Dumbbell, GitCompare, Search } from 'lucide-react';
import { GRAMMAR_CATEGORIES, GRAMMAR_ITEMS } from '../../data/grammar';
import { useApp } from '../../context/AppContext';
import type { GrammarCategory, TopikLevel } from '../../types';
import { AudioButton } from '../common/AudioButton';
import {
  ConfusableGrammarDrill,
  ConjugationTrainer,
  SentenceBuilderDrill,
  TranslationDrill,
} from './GrammarDrills';

type GrammarTab = 'catalog' | 'conjugation' | 'nuance' | 'builder' | 'translation';

export function GrammarView() {
  const { state, toggleMasteredGrammar } = useApp();

  const [tab, setTab] = useState<GrammarTab>('catalog');
  const [levelFilter, setLevelFilter] = useState<TopikLevel | 'all'>('all');
  const [catFilter, setCatFilter] = useState<GrammarCategory | 'all'>('all');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string>(GRAMMAR_ITEMS[0].id);
  const [drillGrammarId, setDrillGrammarId] = useState<string | undefined>(undefined);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return GRAMMAR_ITEMS.filter((g) => {
      if (levelFilter !== 'all' && g.level !== levelFilter) return false;
      if (catFilter !== 'all' && g.category !== catFilter) return false;
      if (!q) return true;
      return (
        g.pattern.toLowerCase().includes(q) ||
        g.titleRu.toLowerCase().includes(q) ||
        g.summary.toLowerCase().includes(q)
      );
    });
  }, [levelFilter, catFilter, search]);

  const selected = useMemo(
    () => GRAMMAR_ITEMS.find((g) => g.id === selectedId) ?? filtered[0] ?? GRAMMAR_ITEMS[0],
    [selectedId, filtered]
  );

  const isMastered = state.masteredGrammarIds.includes(selected.id);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Грамматика: от понимания к автоматизму</h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          {GRAMMAR_ITEMS.length} конструкций TOPIK 1–5 гып, сравнение синонимов, уровни вежливости и 4 тренажёра.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 rounded-xl border border-zinc-200 bg-zinc-100/70 p-1 dark:border-zinc-800 dark:bg-zinc-900/70 sm:w-fit">
        {([
          { id: 'catalog', label: `Каталог (${GRAMMAR_ITEMS.length})` },
          { id: 'conjugation', label: 'Тренажёр спряжения' },
          { id: 'nuance', label: 'Выбор нюанса (30)' },
          { id: 'builder', label: 'Конструктор фраз' },
          { id: 'translation', label: 'Перевод RU → KR' },
        ] as { id: GrammarTab; label: string }[]).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setTab(t.id);
              if (t.id !== 'builder' && t.id !== 'translation') setDrillGrammarId(undefined);
            }}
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

      {tab === 'catalog' && (
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Left list */}
          <div className="space-y-3 lg:col-span-4">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-zinc-400" aria-hidden="true" />
              <label htmlFor="grammar-search" className="visually-hidden">
                Поиск грамматики
              </label>
              <input
                id="grammar-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Найти конструкцию..."
                className="w-full rounded-xl border border-zinc-200 bg-white py-2 pr-3 pl-9 text-sm dark:border-zinc-800 dark:bg-[#14161b]"
              />
            </div>

            <div className="flex flex-wrap gap-1">
              {(['all', 1, 2, 3, 4, 5] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setLevelFilter(lvl)}
                  className={`rounded-lg px-2 py-1 text-[11px] font-medium transition ${
                    levelFilter === lvl
                      ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
                      : 'border border-zinc-200 bg-white text-zinc-600 dark:border-zinc-800 dark:bg-[#14161b] dark:text-zinc-400'
                  }`}
                >
                  {lvl === 'all' ? 'Все' : `${lvl} гып`}
                </button>
              ))}
            </div>

            <label htmlFor="grammar-cat-select" className="visually-hidden">
              Категория грамматики
            </label>
            <select
              id="grammar-cat-select"
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value as GrammarCategory | 'all')}
              className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-medium dark:border-zinc-800 dark:bg-[#14161b]"
            >
              <option value="all">Все смысловые категории</option>
              {GRAMMAR_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <div className="max-h-[540px] space-y-1.5 overflow-y-auto pr-1">
              {filtered.map((g) => {
                const active = selected.id === g.id;
                const done = state.masteredGrammarIds.includes(g.id);
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setSelectedId(g.id)}
                    className={`w-full rounded-xl border p-3 text-left transition ${
                      active
                        ? 'border-indigo-500 bg-indigo-50/70 dark:border-indigo-400 dark:bg-indigo-500/15'
                        : 'border-zinc-200 bg-white hover:bg-zinc-50 dark:border-zinc-800 dark:bg-[#14161b] dark:hover:bg-zinc-900'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span lang="ko" className="font-kr text-base font-bold">
                        {g.pattern}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] text-zinc-400">
                        {done && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />}
                        {g.level} гып
                      </span>
                    </div>
                    <p className="mt-0.5 line-clamp-1 text-xs text-zinc-600 dark:text-zinc-400">
                      {g.titleRu}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Detail Card */}
          <article className="space-y-5 rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6 dark:border-zinc-800 dark:bg-[#14161b] lg:col-span-8">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-zinc-100 pb-4 dark:border-zinc-800">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="rounded-md bg-indigo-50 px-2 py-0.5 font-semibold text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">
                    TOPIK {selected.level} гып
                  </span>
                  <span className="text-zinc-400">{selected.category}</span>
                </div>
                <h2 lang="ko" className="font-kr mt-2 text-3xl font-bold tracking-tight">
                  {selected.pattern}
                </h2>
                <p className="mt-1 text-sm font-medium text-zinc-700 dark:text-zinc-200">
                  {selected.titleRu}
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                  {selected.summary}
                </p>
              </div>

              <button
                type="button"
                onClick={() => toggleMasteredGrammar(selected.id)}
                aria-pressed={isMastered}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  isMastered
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                    : 'border-zinc-200 text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800'
                }`}
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                {isMastered ? 'Изучено' : 'Отметить изученной'}
              </button>
            </div>

            {/* Formation Formula */}
            <div className="space-y-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Формула присоединения
              </h3>
              <div className="grid gap-2.5 sm:grid-cols-2">
                <div className="rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-3 dark:border-zinc-800 dark:bg-zinc-900/50">
                  <div className="text-[11px] font-semibold text-zinc-500">С патчимом (받침 O)</div>
                  <p lang="ko" className="font-kr mt-1 text-sm font-medium">
                    {selected.formation.withBatchim}
                  </p>
                </div>
                <div className="rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-3 dark:border-zinc-800 dark:bg-zinc-900/50">
                  <div className="text-[11px] font-semibold text-zinc-500">Без патчима (받침 X)</div>
                  <p lang="ko" className="font-kr mt-1 text-sm font-medium">
                    {selected.formation.withoutBatchim}
                  </p>
                </div>
              </div>
              {selected.formation.rieulRule && (
                <div className="rounded-xl border border-sky-200/80 bg-sky-50/60 px-3.5 py-2.5 text-xs text-sky-900 dark:border-sky-900/60 dark:bg-sky-950/30 dark:text-sky-200">
                  <strong>Основы на ㄹ: </strong>
                  <span lang="ko" className="font-kr">{selected.formation.rieulRule}</span>
                </div>
              )}
              {selected.formation.irregularNotes.length > 0 && (
                <div className="rounded-xl border border-amber-200/80 bg-amber-50/60 p-3.5 text-xs text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/25 dark:text-amber-200">
                  <div className="mb-1 flex items-center gap-1.5 font-semibold">
                    <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    Нерегулярные основы и нюансы (ㅂ/ㄷ/르/ㅎ/ㅅ/ㅡ)
                  </div>
                  <ul className="list-disc space-y-1 pl-4">
                    {selected.formation.irregularNotes.map((note, idx) => (
                      <li key={idx} className="leading-relaxed">
                        {note}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {/* Comparisons */}
            {selected.comparisons.length > 0 && (
              <div className="space-y-2.5">
                <h3 className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  <GitCompare className="h-3.5 w-3.5" aria-hidden="true" />
                  Отличия от похожих конструкций
                </h3>
                {selected.comparisons.map((cmp, idx) => (
                  <div
                    key={idx}
                    className="space-y-2.5 rounded-xl border border-zinc-200/80 bg-zinc-50/50 p-4 dark:border-zinc-800 dark:bg-zinc-900/40"
                  >
                    <div className="text-sm font-semibold">
                      <span lang="ko" className="font-kr text-indigo-600 dark:text-indigo-400">
                        {selected.pattern}
                      </span>{' '}
                      vs{' '}
                      <span lang="ko" className="font-kr text-emerald-600 dark:text-emerald-400">
                        {cmp.vsPattern}
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
                      {cmp.explanation}
                    </p>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <div className="rounded-lg bg-white p-2.5 dark:bg-zinc-900">
                        <p lang="ko" className="font-kr text-sm font-medium">{cmp.exampleA.kr}</p>
                        <p className="mt-0.5 text-[11px] text-zinc-500">{cmp.exampleA.ru}</p>
                      </div>
                      <div className="rounded-lg bg-white p-2.5 dark:bg-zinc-900">
                        <p lang="ko" className="font-kr text-sm font-medium">{cmp.exampleB.kr}</p>
                        <p className="mt-0.5 text-[11px] text-zinc-500">{cmp.exampleB.ru}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Politeness Levels Examples */}
            <div className="space-y-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Примеры в трёх уровнях вежливости
              </h3>
              <div className="space-y-3">
                {selected.examples.map((ex, idx) => (
                  <div
                    key={idx}
                    className="space-y-2 rounded-xl border border-zinc-200/80 p-3.5 dark:border-zinc-800"
                  >
                    <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">{ex.ru}</div>
                    <div className="space-y-1.5">
                      {[
                        { tag: '하십시오체', text: ex.formal },
                        { tag: '해요체', text: ex.polite },
                        { tag: '반말', text: ex.casual },
                      ].map((row) => (
                        <div
                          key={row.tag}
                          className="flex items-center justify-between gap-2 rounded-lg bg-zinc-50 px-3 py-2 dark:bg-zinc-900/60"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              lang="ko"
                              className="w-20 shrink-0 text-[10px] font-semibold text-zinc-400"
                            >
                              {row.tag}
                            </span>
                            <span lang="ko" className="font-kr text-sm font-medium">
                              {row.text}
                            </span>
                          </div>
                          <AudioButton text={row.text} size="sm" />
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Jump to Drills */}
            <div className="flex flex-wrap gap-2 border-t border-zinc-100 pt-4 dark:border-zinc-800">
              <button
                type="button"
                onClick={() => {
                  setDrillGrammarId(selected.id);
                  setTab('builder');
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
              >
                <Dumbbell className="h-3.5 w-3.5" aria-hidden="true" />
                Собрать фразу с этой конструкцией
              </button>
              <button
                type="button"
                onClick={() => {
                  setDrillGrammarId(selected.id);
                  setTab('translation');
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 px-4 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                Перевести RU → KR
              </button>
            </div>
          </article>
        </div>
      )}

      {tab === 'conjugation' && <ConjugationTrainer />}
      {tab === 'nuance' && <ConfusableGrammarDrill />}
      {tab === 'builder' && (
        <div className="space-y-3">
          {drillGrammarId && (
            <button
              type="button"
              onClick={() => setDrillGrammarId(undefined)}
              className="text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
            >
              Показать все {GRAMMAR_ITEMS.length} конструкций
            </button>
          )}
          <SentenceBuilderDrill filterGrammarId={drillGrammarId} />
        </div>
      )}
      {tab === 'translation' && (
        <div className="space-y-3">
          {drillGrammarId && (
            <button
              type="button"
              onClick={() => setDrillGrammarId(undefined)}
              className="text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
            >
              Показать все {GRAMMAR_ITEMS.length} конструкций
            </button>
          )}
          <TranslationDrill filterGrammarId={drillGrammarId} />
        </div>
      )}
    </div>
  );
}

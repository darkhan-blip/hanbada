import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookMarked,
  FileUp,
  Play,
  Plus,
  Search,
  Shuffle,
  Trash2,
} from 'lucide-react';
import { VOCAB_TOPICS } from '../../data/vocabulary';
import { useApp } from '../../context/AppContext';
import { buildStudyQueue, getQueueCounts, type QueueFilter } from '../../lib/srs';
import type { TopikLevel, VocabItem, VocabTrainingMode } from '../../types';
import { AudioButton } from '../common/AudioButton';
import { FlashcardSession } from './FlashcardSession';
import { AddWordModal, BulkImportModal } from './VocabModals';

interface VocabularyViewProps {
  initialQueueFilter?: QueueFilter;
}

const TRAINING_MODES: { id: VocabTrainingMode; title: string; desc: string }[] = [
  { id: 'kr-ru', title: 'KR → RU', desc: 'Распознавание хангыля и нюансов' },
  { id: 'ru-kr', title: 'RU → KR', desc: 'Активный вывод + ввод хангыля' },
  { id: 'audio', title: 'Аудио / Диктант', desc: 'Только звук без текста' },
  { id: 'cloze', title: 'Контекст (Cloze)', desc: 'Пропуск слова в предложении' },
  { id: 'mixed', title: 'Смешанный', desc: 'Чередование всех направлений' },
];

export function VocabularyView({ initialQueueFilter }: VocabularyViewProps) {
  const { state, allVocab, deleteCustomWord, notify } = useApp();

  const [tab, setTab] = useState<'train' | 'catalog'>('train');
  const [selectedMode, setSelectedMode] = useState<VocabTrainingMode>(state.settings.defaultVocabMode);
  const [queueFilter, setQueueFilter] = useState<QueueFilter>(initialQueueFilter ?? 'smart');
  const [levelFilter, setLevelFilter] = useState<TopikLevel | 'all' | 'core12'>('all');
  const [topicFilter, setTopicFilter] = useState<string>('all');
  const [sessionLimit, setSessionLimit] = useState<number>(15);
  const [activeSessionCards, setActiveSessionCards] = useState<VocabItem[] | null>(null);

  // Catalog state
  const [search, setSearch] = useState('');
  const [catalogStatus, setCatalogStatus] = useState<'all' | 'new' | 'due' | 'mastered' | 'leeches' | 'custom'>(
    initialQueueFilter === 'leeches' ? 'leeches' : 'all'
  );
  const [visibleLimit, setVisibleLimit] = useState<number>(80);
  const [expandedWordId, setExpandedWordId] = useState<string | null>(null);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [bulkModalOpen, setBulkModalOpen] = useState(false);

  const filteredPool = useMemo(() => {
    return allVocab.filter((w) => {
      if (levelFilter === 'core12' && w.level > 2) return false;
      if (levelFilter !== 'all' && levelFilter !== 'core12' && w.level !== levelFilter) return false;
      if (topicFilter !== 'all' && w.topic !== topicFilter) return false;
      return true;
    });
  }, [allVocab, levelFilter, topicFilter]);

  const topicCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const w of allVocab) {
      map[w.topic] = (map[w.topic] ?? 0) + 1;
    }
    return map;
  }, [allVocab]);

  const counts = useMemo(
    () => getQueueCounts(filteredPool, state.srs, state.settings.leechThreshold),
    [filteredPool, state.srs, state.settings.leechThreshold]
  );

  const readyQueue = useMemo(
    () =>
      buildStudyQueue(
        filteredPool,
        state.srs,
        queueFilter,
        sessionLimit,
        state.settings.leechThreshold
      ),
    [filteredPool, state.srs, queueFilter, sessionLimit, state.settings.leechThreshold]
  );

  const allTopics = useMemo(() => {
    const customTopics = Array.from(
      new Set(state.customVocab.map((w) => w.topic).filter((t) => !VOCAB_TOPICS.includes(t as never)))
    );
    return [...VOCAB_TOPICS, ...customTopics];
  }, [state.customVocab]);

  const catalogItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    const now = Date.now();
    return filteredPool.filter((w) => {
      const p = state.srs[w.id];
      if (catalogStatus === 'new' && p && p.status !== 'new') return false;
      if (catalogStatus === 'due' && (!p || p.status === 'new' || p.dueDate > now)) return false;
      if (catalogStatus === 'mastered' && p?.status !== 'mastered') return false;
      if (catalogStatus === 'leeches' && (!p || p.lapses < state.settings.leechThreshold)) return false;
      if (catalogStatus === 'custom' && !w.isCustom) return false;

      if (!q) return true;
      return (
        w.korean.includes(q) ||
        w.russian.toLowerCase().includes(q) ||
        (w.pronunciation?.includes(q) ?? false) ||
        w.topic.toLowerCase().includes(q)
      );
    });
  }, [filteredPool, state.srs, state.settings.leechThreshold, catalogStatus, search]);

  if (activeSessionCards) {
    return (
      <FlashcardSession
        cards={activeSessionCards}
        mode={selectedMode}
        onExit={() => setActiveSessionCards(null)}
      />
    );
  }

  const startSession = (shuffleOrder = false) => {
    if (readyQueue.length === 0) {
      notify('В выбранной очереди пока нет карточек. Смените фильтр или очередь.', 'info');
      return;
    }
    const deck = shuffleOrder ? [...readyQueue].sort(() => Math.random() - 0.5) : readyQueue;
    setActiveSessionCards(deck);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Словарь и SRS (SM-2)</h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            База из {allVocab.length} слов ({state.customVocab.length} личных) с реальным произношением, корнями и коллокациями.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setAddModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Своё слово
          </button>
          <button
            type="button"
            onClick={() => setBulkModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
          >
            <FileUp className="h-3.5 w-3.5" aria-hidden="true" />
            Импорт CSV/JSON
          </button>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex gap-1 rounded-xl border border-zinc-200 bg-zinc-100/70 p-1 dark:border-zinc-800 dark:bg-zinc-900/70 sm:w-fit">
        <button
          type="button"
          onClick={() => setTab('train')}
          className={`flex-1 rounded-lg px-4 py-1.5 text-xs font-semibold transition sm:flex-none ${
            tab === 'train'
              ? 'bg-white text-zinc-950 shadow-xs dark:bg-zinc-800 dark:text-white'
              : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
          }`}
        >
          Тренировка карточек
        </button>
        <button
          type="button"
          onClick={() => setTab('catalog')}
          className={`flex-1 rounded-lg px-4 py-1.5 text-xs font-semibold transition sm:flex-none ${
            tab === 'catalog'
              ? 'bg-white text-zinc-950 shadow-xs dark:bg-zinc-800 dark:text-white'
              : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
          }`}
        >
          Словарь и поиск ({filteredPool.length})
        </button>
      </div>

      {/* Shared Level & Topic Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-zinc-200 bg-white p-1 dark:border-zinc-800 dark:bg-[#14161b]">
          {(['all', 'core12', 1, 2, 3, 4, 5] as const).map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => {
                setLevelFilter(lvl);
                setVisibleLimit(80);
              }}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                levelFilter === lvl
                  ? lvl === 'core12'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
                  : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800'
              }`}
            >
              {lvl === 'all' ? 'Все гыпы' : lvl === 'core12' ? 'База речи (1–2 гып)' : `${lvl} гып`}
            </button>
          ))}
        </div>

        <label htmlFor="vocab-topic-filter" className="visually-hidden">
          Фильтр по теме
        </label>
        <select
          id="vocab-topic-filter"
          value={topicFilter}
          onChange={(e) => {
            setTopicFilter(e.target.value);
            setVisibleLimit(80);
          }}
          className="rounded-xl border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium dark:border-zinc-800 dark:bg-[#14161b]"
        >
          <option value="all">Все темы ({allVocab.length})</option>
          {allTopics.map((t) => (
            <option key={t} value={t}>
              {t} ({topicCounts[t] ?? 0})
            </option>
          ))}
        </select>
      </div>

      {tab === 'train' ? (
        <div className="space-y-5">
          {/* SRS Queue Cards */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-[#14161b]">
              <div className="text-xs text-zinc-500">Новые</div>
              <div className="mt-1 text-2xl font-bold text-indigo-600 dark:text-indigo-400">{counts.newCount}</div>
            </div>
            <div className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-[#14161b]">
              <div className="text-xs text-zinc-500">На повторение</div>
              <div className="mt-1 text-2xl font-bold text-amber-600 dark:text-amber-400">{counts.dueCount}</div>
            </div>
            <div className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-[#14161b]">
              <div className="text-xs text-zinc-500">Изученные (21+ дн.)</div>
              <div className="mt-1 text-2xl font-bold text-emerald-600 dark:text-emerald-400">{counts.masteredCount}</div>
            </div>
            <div className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-[#14161b]">
              <div className="flex items-center gap-1 text-xs text-zinc-500">
                <AlertTriangle className="h-3.5 w-3.5 text-rose-500" aria-hidden="true" />
                Ошибки (Leeches)
              </div>
              <div className="mt-1 text-2xl font-bold text-rose-600 dark:text-rose-400">{counts.leechCount}</div>
            </div>
          </div>

          {/* Mode Selector */}
          <section className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#14161b]">
            <h2 className="text-sm font-semibold">1. Выберите режим тренировки</h2>
            <div className="mt-3 grid gap-2 sm:grid-cols-5">
              {TRAINING_MODES.map((m) => {
                const active = selectedMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelectedMode(m.id)}
                    aria-pressed={active}
                    className={`rounded-xl border p-3 text-left transition ${
                      active
                        ? 'border-indigo-500 bg-indigo-50/70 dark:border-indigo-400 dark:bg-indigo-500/15'
                        : 'border-zinc-200 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-900'
                    }`}
                  >
                    <div className="text-xs font-semibold">{m.title}</div>
                    <div className="mt-0.5 text-[11px] leading-snug text-zinc-500 dark:text-zinc-400">
                      {m.desc}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="mt-5 grid gap-4 border-t border-zinc-100 pt-4 sm:grid-cols-2 dark:border-zinc-800">
              <div>
                <span className="block text-xs font-semibold text-zinc-600 dark:text-zinc-300">
                  2. Очередь карточек
                </span>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {([
                    { id: 'smart', label: 'Умная (Повтор + Новые)' },
                    { id: 'due', label: `На повтор (${counts.dueCount})` },
                    { id: 'new', label: `Новые (${counts.newCount})` },
                    { id: 'leeches', label: `Leeches (${counts.leechCount})` },
                    { id: 'custom', label: `Личный (${state.customVocab.length})` },
                  ] as { id: QueueFilter; label: string }[]).map((q) => (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => setQueueFilter(q.id)}
                      className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                        queueFilter === q.id
                          ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900'
                          : 'border-zinc-200 text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800'
                      }`}
                    >
                      {q.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-xs font-semibold text-zinc-600 dark:text-zinc-300">
                  3. Размер сессии
                </span>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {[10, 15, 20, 30, 50].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setSessionLimit(n)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                        sessionLimit === n
                          ? 'border-indigo-500 bg-indigo-600 text-white'
                          : 'border-zinc-200 text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800'
                      }`}
                    >
                      {n} слов
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => startSession(false)}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 active:scale-[0.99]"
              >
                <Play className="h-4 w-4" aria-hidden="true" />
                Начать сессию ({readyQueue.length} карт.)
              </button>
              <button
                type="button"
                onClick={() => startSession(true)}
                className="inline-flex items-center gap-2 rounded-xl border border-zinc-200 bg-white px-4 py-3 text-sm font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                <Shuffle className="h-4 w-4" aria-hidden="true" />
                Вперемешку
              </button>
            </div>
          </section>
        </div>
      ) : (
        /* Dictionary Browser & Search */
        <div className="space-y-4">
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-zinc-400" aria-hidden="true" />
              <label htmlFor="vocab-search" className="visually-hidden">
                Поиск по словарю
              </label>
              <input
                id="vocab-search"
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setVisibleLimit(80);
                }}
                placeholder="Поиск по хангылю, переводу или теме..."
                className="w-full rounded-xl border border-zinc-200 bg-white py-2 pr-3 pl-9 text-sm dark:border-zinc-800 dark:bg-[#14161b]"
              />
            </div>

            <div className="flex flex-wrap gap-1">
              {([
                { id: 'all', label: 'Все' },
                { id: 'due', label: 'На повтор' },
                { id: 'leeches', label: 'Leeches' },
                { id: 'mastered', label: 'Выученные' },
                { id: 'custom', label: 'Личные' },
              ] as const).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    setCatalogStatus(f.id);
                    setVisibleLimit(80);
                  }}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                    catalogStatus === f.id
                      ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300'
                      : 'border-zinc-200 bg-white text-zinc-600 dark:border-zinc-800 dark:bg-[#14161b] dark:text-zinc-400'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-zinc-200/80 overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-[#14161b]">
            {catalogItems.length === 0 ? (
              <div className="p-8 text-center text-sm text-zinc-500">
                По вашему фильтру слова не найдены.
              </div>
            ) : (
              catalogItems.slice(0, visibleLimit).map((w) => {
                const p = state.srs[w.id];
                const isOpen = expandedWordId === w.id;
                const isLeech = p && p.lapses >= state.settings.leechThreshold;
                return (
                  <div key={w.id} className="transition hover:bg-zinc-50/70 dark:hover:bg-zinc-900/40">
                    <div
                      onClick={() => setExpandedWordId(isOpen ? null : w.id)}
                      className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline gap-2">
                          <span lang="ko" className="font-kr text-lg font-bold">
                            {w.korean}
                          </span>
                          {w.pronunciation && (
                            <span lang="ko" className="font-kr text-xs font-medium text-indigo-600 dark:text-indigo-400">
                              {w.pronunciation}
                            </span>
                          )}
                          <span className="text-sm text-zinc-700 dark:text-zinc-300">{w.russian}</span>
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-zinc-400">
                          <span>{w.level} гып</span>
                          <span>·</span>
                          <span>{w.pos}</span>
                          <span>·</span>
                          <span>{w.topic}</span>
                          {w.isCustom && (
                            <span className="inline-flex items-center gap-0.5 text-indigo-500">
                              · <BookMarked className="h-3 w-3" /> личное
                            </span>
                          )}
                          {isLeech && (
                            <span className="font-semibold text-rose-500">· Leech ({p.lapses})</span>
                          )}
                          {p?.status === 'mastered' && (
                            <span className="font-semibold text-emerald-600 dark:text-emerald-400">· Изучено</span>
                          )}
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <AudioButton text={w.korean} size="sm" />
                        {w.isCustom && (
                          <button
                            type="button"
                            aria-label={`Удалить слово ${w.korean}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              deleteCustomWord(w.id);
                              notify(`Удалено слово «${w.korean}».`, 'info');
                            }}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>

                    {isOpen && (
                      <div className="space-y-2.5 border-t border-zinc-100 bg-zinc-50/70 px-4 py-3 text-xs dark:border-zinc-800/80 dark:bg-zinc-900/50">
                        {w.note && (
                          <div className="rounded-lg border border-amber-200/80 bg-amber-50/70 p-2.5 leading-relaxed text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
                            <strong>Нюанс: </strong>
                            {w.note}
                          </div>
                        )}
                        {w.hanjaRoot && (
                          <div>
                            <span className="font-semibold text-zinc-500">Корень: </span>
                            <span lang="ko" className="font-kr font-semibold text-indigo-600 dark:text-indigo-400">
                              {w.hanjaRoot.root}
                            </span>{' '}
                            ({w.hanjaRoot.meaning}) →{' '}
                            <span lang="ko" className="font-kr">
                              {w.hanjaRoot.related.join(', ')}
                            </span>
                          </div>
                        )}
                        {w.collocations.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {w.collocations.map((c, idx) => (
                              <span
                                key={idx}
                                className="rounded-md border border-zinc-200 bg-white px-2 py-0.5 dark:border-zinc-700 dark:bg-zinc-900"
                              >
                                <strong lang="ko" className="font-kr">{c.kr}</strong> ({c.ru})
                              </span>
                            ))}
                          </div>
                        )}
                        {w.examples.map((ex, idx) => (
                          <div key={idx} className="flex items-start justify-between gap-2 rounded-lg bg-white p-2.5 dark:bg-zinc-900">
                            <div>
                              <p lang="ko" className="font-kr text-sm font-medium">{ex.kr}</p>
                              <p className="text-zinc-500 dark:text-zinc-400">{ex.ru} ({ex.style})</p>
                            </div>
                            <AudioButton text={ex.kr} size="sm" />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
            )}
            {catalogItems.length > visibleLimit && (
              <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs text-zinc-500">
                <span>
                  Показано {visibleLimit} из {catalogItems.length} слов
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setVisibleLimit((prev) => prev + 100)}
                    className="rounded-lg border border-zinc-200 bg-white px-3 py-1.5 font-semibold text-zinc-800 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
                  >
                    Показать ещё (+100)
                  </button>
                  {catalogItems.length - visibleLimit <= 400 && (
                    <button
                      type="button"
                      onClick={() => setVisibleLimit(catalogItems.length)}
                      className="rounded-lg px-2.5 py-1.5 font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                    >
                      Показать все
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <AddWordModal open={addModalOpen} onClose={() => setAddModalOpen(false)} />
      <BulkImportModal open={bulkModalOpen} onClose={() => setBulkModalOpen(false)} />
    </div>
  );
}

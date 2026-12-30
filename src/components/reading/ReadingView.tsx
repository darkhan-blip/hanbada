import { useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  FileEdit,
  Play,
  Plus,
  Square,
  Volume2,
} from 'lucide-react';
import { GRAMMAR_ITEMS } from '../../data/grammar';
import { READING_TEXTS } from '../../data/reading';
import { useApp } from '../../context/AppContext';
import {
  lookupKoreanWord,
  splitKoreanSentences,
  tokenizeKoreanText,
  type LookupResult,
} from '../../lib/koreanUtils';
import { speakKoreanSequence, SPEECH_RATES, stopSpeaking } from '../../lib/tts';
import type { ReadingGlossaryEntry, TopikLevel, VocabItem } from '../../types';
import { AudioButton } from '../common/AudioButton';

const SAMPLE_CUSTOM_TEXT = `오늘 퇴근하고 동네 작은 서점에 들렀어요.
조용한 음악이 흐르고 따뜻한 커피 냄새가 나서 기분이 아주 좋았습니다.
한국어 단편 소설 한 권을 골라서 주말에 카페에서 천천히 읽을 거예요.`;

export function ReadingView() {
  const { state, allVocab, speak, addCustomWords, markReadingDone, updateSettings, notify } = useApp();

  const [mode, setMode] = useState<'library' | 'custom'>('library');
  const [levelFilter, setLevelFilter] = useState<TopikLevel | 'all'>('all');
  const [selectedId, setSelectedId] = useState(READING_TEXTS[0].id);
  const [showTranslation, setShowTranslation] = useState(false);
  const [activeGrammarPreviewId, setActiveGrammarPreviewId] = useState<string | null>(null);
  const [rate, setRate] = useState(state.settings.speechRate);
  const [playingIdx, setPlayingIdx] = useState<number | null>(null);

  // Interactive word inspector state
  const [lookup, setLookup] = useState<LookupResult | null>(null);
  const [quickRuInput, setQuickRuInput] = useState('');

  // Comprehension answers
  const [answers, setAnswers] = useState<Record<string, number>>({});

  // Custom text mode
  const [customText, setCustomText] = useState('');
  const [customReaderActive, setCustomReaderActive] = useState(false);

  const visibleTexts = useMemo(
    () => (levelFilter === 'all' ? READING_TEXTS : READING_TEXTS.filter((t) => t.level === levelFilter)),
    [levelFilter]
  );

  const currentText = useMemo(
    () => visibleTexts.find((t) => t.id === selectedId) ?? visibleTexts[0] ?? READING_TEXTS[0],
    [selectedId, visibleTexts]
  );

  const textGrammars = useMemo(() => {
    if (!currentText.grammarIds?.length) return [];
    return currentText.grammarIds
      .map((id) => GRAMMAR_ITEMS.find((g) => g.id === id))
      .filter((g): g is NonNullable<typeof g> => Boolean(g));
  }, [currentText]);

  const previewGrammar = useMemo(
    () => textGrammars.find((g) => g.id === activeGrammarPreviewId) ?? null,
    [textGrammars, activeGrammarPreviewId]
  );

  const customSentences = useMemo(() => splitKoreanSentences(customText), [customText]);

  const handleSpeedChange = (nextRate: number) => {
    setRate(nextRate);
    updateSettings({ speechRate: nextRate });
  };

  const handleWordClick = (cleanWord: string, glossary: ReadingGlossaryEntry[]) => {
    const res = lookupKoreanWord(cleanWord, allVocab, glossary);
    setLookup(res);
    setQuickRuInput('');
    speak(res.matchedVocab?.korean ?? res.matchedGlossary?.lemma ?? cleanWord, rate);
  };

  const isInAllVocab = (korean: string) =>
    allVocab.some((v) => v.korean.trim() === korean.trim());

  const handleAddLookupToSrs = (lemma: string, russian: string, pron?: string) => {
    if (!lemma.trim() || !russian.trim()) return;
    const item: VocabItem = {
      id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      korean: lemma.trim(),
      pronunciation: pron,
      russian: russian.trim(),
      pos: lemma.trim().endsWith('다') ? 'глаг.' : 'сущ.',
      level: mode === 'library' ? currentText.level : 2,
      topic: 'Из чтения',
      collocations: [],
      examples: [],
      isCustom: true,
      createdAt: Date.now(),
    };
    const added = addCustomWords([item]);
    if (added > 0) {
      notify(`«${item.korean}» добавлено в ваш словарь SRS!`, 'success');
      setLookup((prev) => (prev ? { ...prev, matchedVocab: item } : null));
      setQuickRuInput('');
    } else {
      notify(`«${item.korean}» уже есть в базе SRS.`, 'info');
    }
  };

  const handlePlayAll = async (sentences: string[]) => {
    if (playingIdx !== null) {
      stopSpeaking();
      setPlayingIdx(null);
      return;
    }
    await speakKoreanSequence(sentences, {
      rate,
      preferredVoiceURI: state.settings.preferredVoiceURI || undefined,
      pauseMs: 550,
      onLineStart: (i) => setPlayingIdx(i),
      onComplete: () => setPlayingIdx(null),
    });
  };

  const renderClickableParagraph = (text: string, glossary: ReadingGlossaryEntry[]) => {
    const tokens = tokenizeKoreanText(text);
    return tokens.map((tok, i) => {
      if (!tok.isKorean) {
        return <span key={i}>{tok.raw}</span>;
      }
      const isSelected = lookup?.surface === tok.clean;
      return (
        <button
          key={i}
          type="button"
          onClick={() => handleWordClick(tok.clean, glossary)}
          lang="ko"
          className={`font-kr inline rounded px-0.5 text-left transition ${
            isSelected
              ? 'bg-indigo-600 text-white'
              : 'hover:bg-indigo-100/80 hover:text-indigo-900 dark:hover:bg-indigo-500/25 dark:hover:text-indigo-200'
          }`}
        >
          {tok.raw}
        </button>
      );
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Интерактивное чтение</h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Нажимайте на любое корейское слово, чтобы увидеть базовую форму, перевод и добавить его в SRS.
          </p>
        </div>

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

      {/* Mode Switch */}
      <div className="flex gap-1 rounded-xl border border-zinc-200 bg-zinc-100/70 p-1 dark:border-zinc-800 dark:bg-zinc-900/70 sm:w-fit">
        <button
          type="button"
          onClick={() => {
            stopSpeaking();
            setPlayingIdx(null);
            setMode('library');
            setLookup(null);
          }}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
            mode === 'library'
              ? 'bg-white text-zinc-950 shadow-xs dark:bg-zinc-800 dark:text-white'
              : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
          }`}
        >
          <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
          Тексты по уровням ({READING_TEXTS.length})
        </button>
        <button
          type="button"
          onClick={() => {
            stopSpeaking();
            setPlayingIdx(null);
            setMode('custom');
            setLookup(null);
          }}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
            mode === 'custom'
              ? 'bg-white text-zinc-950 shadow-xs dark:bg-zinc-800 dark:text-white'
              : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
          }`}
        >
          <FileEdit className="h-3.5 w-3.5" aria-hidden="true" />
          Свой текст
        </button>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Main Reading Area */}
        <div className="space-y-4 lg:col-span-8">
          {mode === 'library' ? (
            <>
              {/* Level Filter + Text Picker */}
              <div className="flex flex-wrap gap-1.5">
                {(['all', 1, 2, 3, 4, 5] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => {
                      setLevelFilter(lvl);
                      setActiveGrammarPreviewId(null);
                    }}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                      levelFilter === lvl
                        ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900'
                        : 'border-zinc-200 bg-white text-zinc-600 dark:border-zinc-800 dark:bg-[#14161b] dark:text-zinc-300'
                    }`}
                  >
                    {lvl === 'all' ? `Все (${READING_TEXTS.length})` : `${lvl} гып`}
                  </button>
                ))}
              </div>

              <div className="flex gap-2 overflow-x-auto pb-1">
                {visibleTexts.map((t) => {
                  const active = t.id === currentText.id;
                  const done = state.completedReadingIds.includes(t.id);
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        stopSpeaking();
                        setPlayingIdx(null);
                        setSelectedId(t.id);
                        setShowTranslation(false);
                        setActiveGrammarPreviewId(null);
                        setLookup(null);
                        setAnswers({});
                      }}
                      className={`shrink-0 rounded-xl border px-3.5 py-2.5 text-left transition ${
                        active
                          ? 'border-indigo-500 bg-indigo-50/70 dark:border-indigo-400 dark:bg-indigo-500/15'
                          : 'border-zinc-200 bg-white hover:bg-zinc-50 dark:border-zinc-800 dark:bg-[#14161b]'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                        <span>{t.level} гып</span>
                        <span>·</span>
                        <span className="text-zinc-400">{t.genre}</span>
                        {done && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />}
                      </div>
                      <p lang="ko" className="font-kr mt-0.5 text-sm font-semibold">
                        {t.titleKr}
                      </p>
                    </button>
                  );
                })}
              </div>

              {/* Reader Card */}
              <article className="space-y-5 rounded-2xl border border-zinc-200 bg-white p-5 sm:p-7 dark:border-zinc-800 dark:bg-[#14161b]">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-zinc-100 pb-4 dark:border-zinc-800">
                  <div>
                    <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                      TOPIK {currentText.level} гып · {currentText.genre}
                    </span>
                    <h2 lang="ko" className="font-kr mt-1 text-2xl font-bold tracking-tight">
                      {currentText.titleKr}
                    </h2>
                    <p className="mt-0.5 text-sm text-zinc-500 dark:text-zinc-400">{currentText.titleRu}</p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handlePlayAll(currentText.paragraphsKr)}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-white transition ${
                        playingIdx !== null ? 'bg-rose-600 hover:bg-rose-500' : 'bg-indigo-600 hover:bg-indigo-500'
                      }`}
                    >
                      {playingIdx !== null ? (
                        <>
                          <Square className="h-3.5 w-3.5" aria-hidden="true" />
                          Стоп
                        </>
                      ) : (
                        <>
                          <Play className="h-3.5 w-3.5" aria-hidden="true" />
                          Слушать текст
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowTranslation((s) => !s)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                    >
                      {showTranslation ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      {showTranslation ? 'Скрыть перевод' : 'Перевод'}
                    </button>
                  </div>
                </div>

                {/* Key Grammar Cross-links in this passage */}
                {textGrammars.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-semibold text-zinc-400">Грамматика в тексте:</span>
                      {textGrammars.map((g) => (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() =>
                            setActiveGrammarPreviewId((cur) => (cur === g.id ? null : g.id))
                          }
                          lang="ko"
                          className={`font-kr rounded-lg border px-2 py-0.5 text-xs font-semibold transition ${
                            activeGrammarPreviewId === g.id
                              ? 'border-indigo-500 bg-indigo-600 text-white'
                              : 'border-zinc-200 bg-zinc-50 text-indigo-700 hover:border-indigo-300 dark:border-zinc-700 dark:bg-zinc-900 dark:text-indigo-300'
                          }`}
                        >
                          {g.pattern}
                        </button>
                      ))}
                    </div>

                    {previewGrammar && (
                      <div className="rounded-xl border border-indigo-200/80 bg-indigo-50/50 p-3.5 text-xs dark:border-indigo-900/60 dark:bg-indigo-950/30">
                        <div className="font-semibold text-indigo-900 dark:text-indigo-200">
                          <span lang="ko" className="font-kr text-sm">{previewGrammar.pattern}</span> — {previewGrammar.titleRu} ({previewGrammar.level} гып)
                        </div>
                        <p className="mt-1 leading-relaxed text-zinc-600 dark:text-zinc-300">
                          {previewGrammar.summary}
                        </p>
                        <p lang="ko" className="font-kr mt-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                          <strong>Форма:</strong> {previewGrammar.formation.withBatchim}
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {/* Clickable Korean Paragraphs */}
                <div className="space-y-4">
                  {currentText.paragraphsKr.map((para, idx) => (
                    <div
                      key={idx}
                      className={`rounded-xl border p-4 transition ${
                        playingIdx === idx
                          ? 'border-indigo-400 bg-indigo-50/50 dark:bg-indigo-500/10'
                          : 'border-zinc-100 bg-zinc-50/40 dark:border-zinc-800/80 dark:bg-zinc-900/30'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <p className="font-kr text-lg leading-loose">
                          {renderClickableParagraph(para, currentText.glossary)}
                        </p>
                        <button
                          type="button"
                          onClick={() => speak(para, rate)}
                          aria-label={`Озвучить абзац ${idx + 1}`}
                          className="mt-1 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-500 hover:border-indigo-300 hover:text-indigo-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400"
                        >
                          <Volume2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                      {showTranslation && currentText.paragraphsRu[idx] && (
                        <p className="mt-2.5 border-t border-zinc-200/70 pt-2 text-sm leading-relaxed text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                          {currentText.paragraphsRu[idx]}
                        </p>
                      )}
                    </div>
                  ))}
                </div>

                {/* Comprehension Questions */}
                <div className="space-y-3 border-t border-zinc-100 pt-5 dark:border-zinc-800">
                  <h3 className="text-sm font-semibold">Проверка понимания</h3>
                  {currentText.questions.map((q, qIdx) => {
                    const key = `${currentText.id}-${qIdx}`;
                    const picked = answers[key];
                    return (
                      <div
                        key={key}
                        className="space-y-2 rounded-xl border border-zinc-200/80 p-4 dark:border-zinc-800"
                      >
                        <p className="text-sm font-medium">
                          {qIdx + 1}. {q.questionRu}
                        </p>
                        <div className="grid gap-1.5 sm:grid-cols-2">
                          {q.options.map((opt, oIdx) => {
                            const isCorrect = oIdx === q.correctIndex;
                            const isChosen = picked === oIdx;
                            let cls =
                              'border-zinc-200 hover:border-indigo-400 dark:border-zinc-700';
                            if (picked !== undefined) {
                              if (isCorrect) {
                                cls =
                                  'border-emerald-500 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200';
                              } else if (isChosen) {
                                cls =
                                  'border-rose-500 bg-rose-50 text-rose-900 dark:bg-rose-950/40 dark:text-rose-200';
                              } else {
                                cls = 'border-zinc-200 opacity-55 dark:border-zinc-800';
                              }
                            }
                            return (
                              <button
                                key={oIdx}
                                type="button"
                                disabled={picked !== undefined}
                                onClick={() => setAnswers((prev) => ({ ...prev, [key]: oIdx }))}
                                className={`rounded-xl border px-3 py-2 text-left text-xs font-medium transition ${cls}`}
                              >
                                {opt}
                              </button>
                            );
                          })}
                        </div>
                        {picked !== undefined && (
                          <p className="text-xs text-zinc-500 dark:text-zinc-400">{q.explanationRu}</p>
                        )}
                      </div>
                    );
                  })}

                  <div className="flex justify-end pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        markReadingDone(currentText.id);
                        notify('Текст отмечен как прочитанный!', 'success');
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      {state.completedReadingIds.includes(currentText.id)
                        ? 'Прочитано ✓'
                        : 'Отметить прочитанным'}
                    </button>
                  </div>
                </div>
              </article>
            </>
          ) : (
            /* CUSTOM TEXT READER */
            <div className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6 dark:border-zinc-800 dark:bg-[#14161b]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold">Режим «Свой текст»</h2>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Вставьте отрывок из учебника, новости или субтитров — слушайте по предложениям и выписывайте слова в SRS.
                  </p>
                </div>
                {!customReaderActive && (
                  <button
                    type="button"
                    onClick={() => setCustomText(SAMPLE_CUSTOM_TEXT)}
                    className="rounded-lg border border-zinc-200 px-2.5 py-1 text-xs font-medium text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300"
                  >
                    Вставить пример
                  </button>
                )}
              </div>

              {!customReaderActive ? (
                <div className="space-y-3">
                  <label htmlFor="custom-reading-input" className="visually-hidden">
                    Вставьте свой корейский текст
                  </label>
                  <textarea
                    id="custom-reading-input"
                    rows={7}
                    lang="ko"
                    value={customText}
                    onChange={(e) => setCustomText(e.target.value)}
                    placeholder="여기에 한국어 텍스트를 붙여넣으세요..."
                    className="font-kr w-full rounded-xl border border-zinc-300 bg-zinc-50/40 p-4 text-base leading-relaxed focus:border-indigo-500 focus:bg-white dark:border-zinc-700 dark:bg-zinc-900"
                  />
                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={!customText.trim()}
                      onClick={() => setCustomReaderActive(true)}
                      className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-40"
                    >
                      Открыть в интерактивном ридере
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        stopSpeaking();
                        setPlayingIdx(null);
                        setCustomReaderActive(false);
                      }}
                      className="rounded-xl border border-zinc-200 px-3 py-1.5 text-xs font-medium hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
                    >
                      ← Изменить текст
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePlayAll(customSentences)}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-white ${
                        playingIdx !== null ? 'bg-rose-600' : 'bg-indigo-600 hover:bg-indigo-500'
                      }`}
                    >
                      {playingIdx !== null ? <Square className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                      {playingIdx !== null ? 'Остановить' : `Слушать всё (${customSentences.length} предл.)`}
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    {customSentences.map((sent, idx) => (
                      <div
                        key={idx}
                        className={`flex items-start justify-between gap-3 rounded-xl border p-3.5 transition ${
                          playingIdx === idx
                            ? 'border-indigo-400 bg-indigo-50/60 dark:bg-indigo-500/15'
                            : 'border-zinc-200/80 bg-zinc-50/40 dark:border-zinc-800 dark:bg-zinc-900/40'
                        }`}
                      >
                        <p className="font-kr text-lg leading-relaxed">
                          {renderClickableParagraph(sent, [])}
                        </p>
                        <AudioButton text={sent} showSlow size="sm" />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Sticky Word Inspector */}
        <aside className="lg:col-span-4">
          <div className="sticky top-20 rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#14161b]">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Разбор слова · мгновенный SRS
            </h3>

            {!lookup ? (
              <p className="mt-3 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                Кликните по любому слову на хангыле в тексте слева — здесь появится его словарная форма, произношение, перевод и кнопка добавления в карточки SRS.
              </p>
            ) : (
              <div className="mt-3 space-y-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[11px] text-zinc-400">
                      В тексте: <span lang="ko" className="font-kr">{lookup.surface}</span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-baseline gap-2">
                      <span lang="ko" className="font-kr text-2xl font-bold">
                        {lookup.matchedVocab?.korean ?? lookup.matchedGlossary?.lemma ?? lookup.surface}
                      </span>
                      {(lookup.matchedVocab?.pronunciation ?? lookup.matchedGlossary?.pronunciation) && (
                        <span lang="ko" className="font-kr text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                          {lookup.matchedVocab?.pronunciation ?? lookup.matchedGlossary?.pronunciation}
                        </span>
                      )}
                    </div>
                  </div>
                  <AudioButton
                    text={lookup.matchedVocab?.korean ?? lookup.matchedGlossary?.lemma ?? lookup.surface}
                    size="sm"
                  />
                </div>

                {lookup.matchedVocab ? (
                  <div className="space-y-3">
                    <div className="flex items-center gap-1.5 text-[11px] text-zinc-500">
                      <span className="rounded bg-zinc-100 px-1.5 py-0.5 dark:bg-zinc-800">
                        {lookup.matchedVocab.level} гып
                      </span>
                      <span>{lookup.matchedVocab.pos}</span>
                      <span>·</span>
                      <span>{lookup.matchedVocab.topic}</span>
                    </div>
                    <p className="text-base font-semibold">{lookup.matchedVocab.russian}</p>
                    {lookup.matchedVocab.note && (
                      <div className="rounded-lg border border-amber-200/80 bg-amber-50/60 p-2.5 text-xs leading-relaxed text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
                        <strong>Нюанс: </strong>
                        {lookup.matchedVocab.note}
                      </div>
                    )}
                    {lookup.matchedVocab.collocations.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {lookup.matchedVocab.collocations.map((c, i) => (
                          <span
                            key={i}
                            className="rounded-md bg-zinc-100 px-2 py-0.5 text-[11px] dark:bg-zinc-800"
                          >
                            <strong lang="ko" className="font-kr">{c.kr}</strong> — {c.ru}
                          </span>
                        ))}
                      </div>
                    )}
                    <div className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50/70 py-2 text-xs font-semibold text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
                      <Check className="h-4 w-4" aria-hidden="true" />
                      Уже в вашей базе SRS
                    </div>
                  </div>
                ) : lookup.matchedGlossary ? (
                  <div className="space-y-3">
                    <p className="text-base font-semibold">{lookup.matchedGlossary.russian}</p>
                    <p className="text-xs text-zinc-500">
                      {lookup.matchedGlossary.pos} · TOPIK {lookup.matchedGlossary.level} гып
                    </p>
                    {isInAllVocab(lookup.matchedGlossary.lemma) ? (
                      <div className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 py-2 text-xs font-semibold text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
                        <Check className="h-4 w-4" /> Уже в словаре SRS
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          handleAddLookupToSrs(
                            lookup.matchedGlossary!.lemma,
                            lookup.matchedGlossary!.russian,
                            lookup.matchedGlossary!.pronunciation
                          )
                        }
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-600 py-2.5 text-xs font-semibold text-white hover:bg-indigo-500"
                      >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                        + В мой словарь SRS
                      </button>
                    )}
                  </div>
                ) : (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleAddLookupToSrs(lookup.surface, quickRuInput);
                    }}
                    className="space-y-2.5"
                  >
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      Этого слова пока нет в стартовой базе. Введите перевод, чтобы сразу добавить в личный словарь SRS:
                    </p>
                    <label htmlFor="quick-add-ru" className="visually-hidden">
                      Перевод слова
                    </label>
                    <input
                      id="quick-add-ru"
                      type="text"
                      required
                      value={quickRuInput}
                      onChange={(e) => setQuickRuInput(e.target.value)}
                      placeholder="Перевод на русский..."
                      className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900"
                    />
                    <button
                      type="submit"
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-600 py-2.5 text-xs font-semibold text-white hover:bg-indigo-500"
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      + В мой словарь SRS
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

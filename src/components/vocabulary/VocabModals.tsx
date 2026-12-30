import React, { useState } from 'react';
import { Plus, Upload } from 'lucide-react';
import { VOCAB_TOPICS } from '../../data/vocabulary';
import { useApp } from '../../context/AppContext';
import { parseBulkVocabImport } from '../../lib/koreanUtils';
import type { PartOfSpeech, TopikLevel, VocabItem } from '../../types';
import { ModalDialog } from '../common/ModalDialog';

interface AddWordModalProps {
  open: boolean;
  onClose: () => void;
  initialKorean?: string;
}

const POS_LIST: PartOfSpeech[] = ['сущ.', 'глаг.', 'прил.', 'нареч.', 'выраж.', 'идиома', 'мест.', 'числ.', 'союз', 'частица'];

export function AddWordModal({ open, onClose, initialKorean = '' }: AddWordModalProps) {
  const { addCustomWords, notify } = useApp();
  const [korean, setKorean] = useState(initialKorean);
  const [pronunciation, setPronunciation] = useState('');
  const [russian, setRussian] = useState('');
  const [pos, setPos] = useState<PartOfSpeech>('сущ.');
  const [level, setLevel] = useState<TopikLevel>(1);
  const [topic, setTopic] = useState<string>('Личный словарь');
  const [colKr, setColKr] = useState('');
  const [colRu, setColRu] = useState('');
  const [exKr, setExKr] = useState('');
  const [exRu, setExRu] = useState('');

  React.useEffect(() => {
    if (open && initialKorean) setKorean(initialKorean);
  }, [open, initialKorean]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!korean.trim() || !russian.trim()) return;

    const item: VocabItem = {
      id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      korean: korean.trim(),
      pronunciation: pronunciation.trim()
        ? pronunciation.trim().startsWith('[')
          ? pronunciation.trim()
          : `[${pronunciation.trim()}]`
        : undefined,
      russian: russian.trim(),
      pos,
      level,
      topic: topic.trim() || 'Личный словарь',
      collocations: colKr.trim() ? [{ kr: colKr.trim(), ru: colRu.trim() || russian.trim() }] : [],
      examples: exKr.trim() ? [{ kr: exKr.trim(), ru: exRu.trim() || russian.trim(), style: '해요체' }] : [],
      isCustom: true,
      createdAt: Date.now(),
    };

    const added = addCustomWords([item]);
    if (added > 0) {
      notify(`Слово «${item.korean}» добавлено в личный словарь SRS.`, 'success');
      setKorean('');
      setPronunciation('');
      setRussian('');
      setColKr('');
      setColRu('');
      setExKr('');
      setExRu('');
      onClose();
    } else {
      notify('Такое слово уже есть в словаре.', 'info');
    }
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Добавить своё слово в SRS"
      subtitle="Слово сразу попадёт в очередь новых карточек и экспорт JSON"
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="add-kr" className="block text-xs font-medium text-zinc-500">
              Слово на хангыле *
            </label>
            <input
              id="add-kr"
              required
              autoFocus
              lang="ko"
              value={korean}
              onChange={(e) => setKorean(e.target.value)}
              placeholder="например, 약속"
              className="font-kr mt-1 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-base dark:border-zinc-700 dark:bg-zinc-900"
            />
          </div>
          <div>
            <label htmlFor="add-pron" className="block text-xs font-medium text-zinc-500">
              Произношение (если отличается)
            </label>
            <input
              id="add-pron"
              lang="ko"
              value={pronunciation}
              onChange={(e) => setPronunciation(e.target.value)}
              placeholder="[약쏙]"
              className="font-kr mt-1 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-base dark:border-zinc-700 dark:bg-zinc-900"
            />
          </div>
        </div>

        <div>
          <label htmlFor="add-ru" className="block text-xs font-medium text-zinc-500">
            Перевод на русский *
          </label>
          <input
            id="add-ru"
            required
            value={russian}
            onChange={(e) => setRussian(e.target.value)}
            placeholder="обещание, встреча"
            className="mt-1 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="add-pos" className="block text-xs font-medium text-zinc-500">
              Часть речи
            </label>
            <select
              id="add-pos"
              value={pos}
              onChange={(e) => setPos(e.target.value as PartOfSpeech)}
              className="mt-1 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900"
            >
              {POS_LIST.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="add-lvl" className="block text-xs font-medium text-zinc-500">
              Уровень TOPIK
            </label>
            <select
              id="add-lvl"
              value={level}
              onChange={(e) => setLevel(Number(e.target.value) as TopikLevel)}
              className="mt-1 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900"
            >
              {[1, 2, 3, 4, 5].map((l) => (
                <option key={l} value={l}>
                  {l} гып
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="add-topic" className="block text-xs font-medium text-zinc-500">
              Тег / тема
            </label>
            <input
              id="add-topic"
              list="hanbada-topics"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              className="mt-1 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900"
            />
            <datalist id="hanbada-topics">
              <option value="Личный словарь" />
              {VOCAB_TOPICS.map((t) => (
                <option key={t} value={t} />
              ))}
            </datalist>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="add-col-kr" className="block text-xs font-medium text-zinc-500">
              Коллокация (KR)
            </label>
            <input
              id="add-col-kr"
              lang="ko"
              value={colKr}
              onChange={(e) => setColKr(e.target.value)}
              placeholder="약속을 지키다"
              className="font-kr mt-1 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900"
            />
          </div>
          <div>
            <label htmlFor="add-col-ru" className="block text-xs font-medium text-zinc-500">
              Перевод коллокации
            </label>
            <input
              id="add-col-ru"
              value={colRu}
              onChange={(e) => setColRu(e.target.value)}
              placeholder="сдержать обещание"
              className="mt-1 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900"
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="add-ex-kr" className="block text-xs font-medium text-zinc-500">
              Пример предложения (KR)
            </label>
            <input
              id="add-ex-kr"
              lang="ko"
              value={exKr}
              onChange={(e) => setExKr(e.target.value)}
              placeholder="친구와 약속이 있어요."
              className="font-kr mt-1 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900"
            />
          </div>
          <div>
            <label htmlFor="add-ex-ru" className="block text-xs font-medium text-zinc-500">
              Перевод примера (RU)
            </label>
            <input
              id="add-ex-ru"
              value={exRu}
              onChange={(e) => setExRu(e.target.value)}
              placeholder="У меня встреча с другом."
              className="mt-1 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900"
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-zinc-200 px-4 py-2 text-xs font-medium text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            Отмена
          </button>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Сохранить слово
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}

interface BulkImportModalProps {
  open: boolean;
  onClose: () => void;
}

const CSV_PLACEHOLDER = `слово, перевод, пример, тег
소확행, маленькое повседневное счастье, 커피 한 잔이 제 소확행이에요., Дорамы
꿀팁, полезный лайфхак, 한국어 공부 꿀팁을 공유할게요., Учёба`;

export function BulkImportModal({ open, onClose }: BulkImportModalProps) {
  const { addCustomWords, notify } = useApp();
  const [raw, setRaw] = useState('');
  const [preview, setPreview] = useState<{ items: VocabItem[]; errors: string[] } | null>(null);

  const handleParse = () => {
    setPreview(parseBulkVocabImport(raw));
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setRaw(text);
    setPreview(parseBulkVocabImport(text));
  };

  const handleCommit = () => {
    if (!preview || preview.items.length === 0) return;
    const added = addCustomWords(preview.items);
    notify(`Импортировано новых слов: ${added} (дубликаты пропущены).`, 'success');
    setRaw('');
    setPreview(null);
    onClose();
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Массовый импорт слов (CSV / JSON)"
      subtitle="Формат CSV: слово, перевод, пример (опц.), тег (опц.) · или JSON-массив"
    >
      <div className="space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="bulk-textarea" className="text-xs font-medium text-zinc-500">
            Вставьте строки CSV/TSV или JSON
          </label>
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-200 px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800">
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            Загрузить файл
            <input type="file" accept=".csv,.tsv,.txt,.json" onChange={handleFile} className="hidden" />
          </label>
        </div>

        <textarea
          id="bulk-textarea"
          rows={6}
          value={raw}
          onChange={(e) => {
            setRaw(e.target.value);
            setPreview(null);
          }}
          placeholder={CSV_PLACEHOLDER}
          className="font-kr w-full rounded-xl border border-zinc-200 bg-white p-3 text-sm dark:border-zinc-700 dark:bg-zinc-900"
        />

        {preview && (
          <div className="space-y-2 rounded-xl border border-zinc-200 bg-zinc-50/70 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-900/60">
            <div className="font-semibold text-zinc-800 dark:text-zinc-100">
              Распознано слов: {preview.items.length}
            </div>
            {preview.items.slice(0, 5).map((it) => (
              <div key={it.id} className="flex items-center justify-between gap-2 text-zinc-600 dark:text-zinc-300">
                <span>
                  <strong lang="ko" className="font-kr">{it.korean}</strong> — {it.russian}
                </span>
                <span className="rounded bg-zinc-200/70 px-1.5 py-0.5 text-[10px] dark:bg-zinc-800">
                  {it.topic}
                </span>
              </div>
            ))}
            {preview.items.length > 5 && (
              <div className="text-zinc-400">…и ещё {preview.items.length - 5}</div>
            )}
            {preview.errors.length > 0 && (
              <div className="mt-1 space-y-0.5 text-rose-600 dark:text-rose-400">
                {preview.errors.slice(0, 4).map((err, idx) => (
                  <div key={idx}>{err}</div>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-zinc-200 px-4 py-2 text-xs font-medium text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            Отмена
          </button>
          {!preview ? (
            <button
              type="button"
              onClick={handleParse}
              className="rounded-xl bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900"
            >
              Проверить список
            </button>
          ) : (
            <button
              type="button"
              disabled={preview.items.length === 0}
              onClick={handleCommit}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-40"
            >
              Импортировать ({preview.items.length})
            </button>
          )}
        </div>
      </div>
    </ModalDialog>
  );
}

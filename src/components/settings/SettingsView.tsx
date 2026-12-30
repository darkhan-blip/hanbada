import React, { useRef, useState } from 'react';
import {
  Check,
  Download,
  KeyRound,
  Monitor,
  Moon,
  RotateCcw,
  Sun,
  Upload,
  Volume2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { getLocalDateKey, parseBackupJson, serializeBackup } from '../../lib/storage';
import { getSystemPrefersDark } from '../../lib/theme';
import { SPEECH_RATES } from '../../lib/tts';
import type { ThemePreference, UserState, VocabTrainingMode } from '../../types';
import { ModalDialog } from '../common/ModalDialog';

export function SettingsView() {
  const {
    state,
    koreanVoices,
    updateSettings,
    speak,
    importState,
    resetAllProgress,
    notify,
  } = useApp();

  const [includeApiKeyInExport, setIncludeApiKeyInExport] = useState(false);
  const [importPreview, setImportPreview] = useState<{
    state: UserState;
    summary: { srsCards: number; customWords: number; activeDays: number; masteredGrammar: number };
  } | null>(null);
  const [importError, setImportError] = useState('');
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const systemDark = getSystemPrefersDark();

  const handleExportJson = () => {
    const json = serializeBackup(state, includeApiKeyInExport);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hanbada-backup-${getLocalDateKey()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Резервная копия JSON сохранена.', 'success');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError('');
    setImportPreview(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseBackupJson(text);
      if (!parsed.valid || !parsed.state || !parsed.summary) {
        setImportError(parsed.error ?? 'Не удалось прочитать файл.');
        return;
      }
      setImportPreview({ state: parsed.state, summary: parsed.summary });
    } catch {
      setImportError('Не удалось прочитать выбранный файл.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const themeOptions: { value: ThemePreference; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { value: 'system', label: `Системная (${systemDark ? 'тёмная' : 'светлая'})`, icon: Monitor },
    { value: 'light', label: 'Светлая', icon: Sun },
    { value: 'dark', label: 'Тёмная', icon: Moon },
  ];

  const modeOptions: { value: VocabTrainingMode; label: string }[] = [
    { value: 'kr-ru', label: 'Корейский → Русский' },
    { value: 'ru-kr', label: 'Русский → Корейский (ввод)' },
    { value: 'audio', label: 'Аудио → Перевод / Диктант' },
    { value: 'cloze', label: 'Контекст (Cloze-тест)' },
    { value: 'mixed', label: 'Смешанный режим' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Настройки и перенос данных</h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          Все данные хранятся локально в вашем браузере (IndexedDB). Используйте экспорт JSON для переноса между ПК и телефоном.
        </p>
      </div>

      {/* Appearance */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#14161b]">
        <h2 className="text-sm font-semibold">Тема оформления</h2>
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          {themeOptions.map((opt) => {
            const Icon = opt.icon;
            const selected = state.settings.theme === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => updateSettings({ theme: opt.value })}
                aria-pressed={selected}
                className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-3 text-left text-xs font-medium transition ${
                  selected
                    ? 'border-indigo-500 bg-indigo-50/70 text-indigo-900 dark:border-indigo-400 dark:bg-indigo-500/15 dark:text-indigo-200'
                    : 'border-zinc-200 text-zinc-700 hover:bg-zinc-50 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-900'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{opt.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Speech / Audio */}
      <section className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#14161b]">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">Корейская озвучка (Web Speech API)</h2>
          <button
            type="button"
            onClick={() => speak('안녕하세요. 한국어 공부를 시작해 볼까요?')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-medium hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
          >
            <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
            Проверить голос
          </button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="voice-select" className="block text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Корейский голос в системе
            </label>
            <select
              id="voice-select"
              value={state.settings.preferredVoiceURI}
              onChange={(e) => updateSettings({ preferredVoiceURI: e.target.value })}
              className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900"
            >
              <option value="">Автовыбор лучшего голоса (ko-KR)</option>
              {koreanVoices.map((v) => (
                <option key={v.voiceURI} value={v.voiceURI}>
                  {v.name} ({v.lang})
                </option>
              ))}
            </select>
            {koreanVoices.length === 0 && (
              <p className="mt-1.5 text-xs text-amber-600 dark:text-amber-400">
                В системе пока не обнаружено голосов ko-KR. Установите языковой пакет «Корейский» в настройках ОС или откройте в Chrome/Edge.
              </p>
            )}
          </div>

          <div>
            <span className="block text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Скорость речи по умолчанию
            </span>
            <div className="mt-1.5 grid grid-cols-4 gap-1.5">
              {SPEECH_RATES.map((rate) => {
                const active = state.settings.speechRate === rate;
                return (
                  <button
                    key={rate}
                    type="button"
                    onClick={() => updateSettings({ speechRate: rate })}
                    aria-pressed={active}
                    className={`rounded-xl border py-2 text-xs font-semibold transition ${
                      active
                        ? 'border-indigo-500 bg-indigo-600 text-white'
                        : 'border-zinc-200 text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-900'
                    }`}
                  >
                    {rate}×
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Learning Preferences */}
      <section className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#14161b]">
        <h2 className="text-sm font-semibold">Учебные цели и параметры SRS</h2>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="goal-new" className="block text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Новых слов в день
            </label>
            <input
              id="goal-new"
              type="number"
              min={1}
              max={100}
              value={state.settings.dailyGoals.newWords}
              onChange={(e) =>
                updateSettings({
                  dailyGoals: { ...state.settings.dailyGoals, newWords: Math.max(1, Number(e.target.value) || 1) },
                })
              }
              className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900"
            />
          </div>
          <div>
            <label htmlFor="goal-rev" className="block text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Повторений в день
            </label>
            <input
              id="goal-rev"
              type="number"
              min={5}
              max={300}
              value={state.settings.dailyGoals.reviews}
              onChange={(e) =>
                updateSettings({
                  dailyGoals: { ...state.settings.dailyGoals, reviews: Math.max(1, Number(e.target.value) || 1) },
                })
              }
              className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900"
            />
          </div>
          <div>
            <label htmlFor="goal-prac" className="block text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Упражнений практики в день
            </label>
            <input
              id="goal-prac"
              type="number"
              min={1}
              max={50}
              value={state.settings.dailyGoals.practiceTasks}
              onChange={(e) =>
                updateSettings({
                  dailyGoals: {
                    ...state.settings.dailyGoals,
                    practiceTasks: Math.max(1, Number(e.target.value) || 1),
                  },
                })
              }
              className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="default-srs-mode" className="block text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Режим карточек по умолчанию
            </label>
            <select
              id="default-srs-mode"
              value={state.settings.defaultVocabMode}
              onChange={(e) => updateSettings({ defaultVocabMode: e.target.value as VocabTrainingMode })}
              className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900"
            >
              {modeOptions.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="leech-threshold" className="block text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Порог «проблемного слова» (Leeches, число ошибок)
            </label>
            <input
              id="leech-threshold"
              type="number"
              min={2}
              max={10}
              value={state.settings.leechThreshold}
              onChange={(e) =>
                updateSettings({ leechThreshold: Math.max(2, Number(e.target.value) || 3) })
              }
              className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900"
            />
          </div>
        </div>
      </section>

      {/* Optional Gemini AI Review */}
      <section className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#14161b]">
        <div className="flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-indigo-500" aria-hidden="true" />
          <h2 className="text-sm font-semibold">Опциональная ИИ-проверка письма (Gemini API)</h2>
        </div>
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          Ключ хранится только в вашем браузере и используется исключительно при нажатии «Проверить текст (ИИ)» в модуле «Письмо». Без ключа все остальные функции работают на 100% офлайн.
        </p>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label htmlFor="gemini-key" className="block text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Gemini API Key
            </label>
            <input
              id="gemini-key"
              type="password"
              autoComplete="off"
              placeholder="AIza..."
              value={state.settings.geminiApiKey}
              onChange={(e) => updateSettings({ geminiApiKey: e.target.value })}
              className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900"
            />
          </div>
          <div>
            <label htmlFor="gemini-model" className="block text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Модель
            </label>
            <input
              id="gemini-model"
              type="text"
              value={state.settings.geminiModel}
              onChange={(e) => updateSettings({ geminiModel: e.target.value })}
              className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900"
            />
          </div>
        </div>
      </section>

      {/* JSON Export / Import */}
      <section className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#14161b]">
        <h2 className="text-sm font-semibold">Резервное копирование и перенос (JSON)</h2>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-2 rounded-xl bg-zinc-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Экспортировать прогресс в JSON
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-xl border border-zinc-300 bg-white px-4 py-2.5 text-sm font-medium text-zinc-800 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            Импортировать из JSON
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportFile}
            className="hidden"
          />
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
          <input
            type="checkbox"
            checked={includeApiKeyInExport}
            onChange={(e) => setIncludeApiKeyInExport(e.target.checked)}
            className="rounded border-zinc-300 accent-indigo-600"
          />
          <span>Включить сохранённый Gemini API-ключ в экспортируемый файл</span>
        </label>

        {importError && (
          <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
            {importError}
          </div>
        )}

        {importPreview && (
          <div className="space-y-3 rounded-xl border border-indigo-200 bg-indigo-50/50 p-4 dark:border-indigo-900/70 dark:bg-indigo-950/20">
            <div className="flex items-center gap-2 text-sm font-semibold text-indigo-900 dark:text-indigo-200">
              <Check className="h-4 w-4" aria-hidden="true" />
              Файл проверен и готов к импорту
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs text-zinc-600 dark:text-zinc-300 sm:grid-cols-4">
              <div>Карточек SRS: <strong>{importPreview.summary.srsCards}</strong></div>
              <div>Своих слов: <strong>{importPreview.summary.customWords}</strong></div>
              <div>Активных дней: <strong>{importPreview.summary.activeDays}</strong></div>
              <div>Грамм. тем: <strong>{importPreview.summary.masteredGrammar}</strong></div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  importState(importPreview.state, 'merge');
                  setImportPreview(null);
                }}
                className="rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
              >
                Объединить с текущим прогрессом
              </button>
              <button
                type="button"
                onClick={() => {
                  importState(importPreview.state, 'replace');
                  setImportPreview(null);
                }}
                className="rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
              >
                Заменить полностью
              </button>
              <button
                type="button"
                onClick={() => setImportPreview(null)}
                className="rounded-xl px-3 py-2 text-xs text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
              >
                Отмена
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Danger Zone */}
      <section className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-rose-200/80 bg-white p-5 dark:border-rose-950 dark:bg-[#14161b] sm:flex-row sm:items-center">
        <div>
          <h2 className="text-sm font-semibold text-rose-700 dark:text-rose-400">Сброс локальных данных</h2>
          <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
            Удалит историю повторений SRS, личный словарь и статистику на этом устройстве.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setConfirmResetOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-300 dark:hover:bg-rose-950/40"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Сбросить прогресс
        </button>
      </section>

      <ModalDialog
        open={confirmResetOpen}
        onClose={() => setConfirmResetOpen(false)}
        title="Сбросить весь прогресс?"
        subtitle="Это действие нельзя отменить. Советуем сначала сделать экспорт в JSON."
        maxWidthClass="w-[min(92vw,26rem)]"
      >
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            autoFocus
            onClick={() => setConfirmResetOpen(false)}
            className="rounded-xl border border-zinc-300 px-4 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            Отмена
          </button>
          <button
            type="button"
            onClick={() => {
              resetAllProgress();
              setConfirmResetOpen(false);
            }}
            className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-500"
          >
            Да, сбросить всё
          </button>
        </div>
      </ModalDialog>
    </div>
  );
}

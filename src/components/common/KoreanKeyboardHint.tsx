import { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, Delete, Keyboard, Space } from 'lucide-react';
import { appendJamoToText, backspaceHangulText, TWO_BEOLSIK_ROWS } from '../../lib/hangulKeyboard';

interface KoreanKeyboardHintProps {
  value?: string;
  onChange?: (nextValue: string) => void;
  defaultOpen?: boolean;
  compact?: boolean;
}

/**
 * Interactive 2-Beolsik (두벌식) keyboard guide.
 * - Lights up keys live when typing on physical keyboard.
 * - Supports clicking virtual keys to compose valid Hangul syllables into bound inputs.
 */
export function KoreanKeyboardHint({
  value,
  onChange,
  defaultOpen = false,
  compact = false,
}: KoreanKeyboardHintProps) {
  const [open, setOpen] = useState(defaultOpen);
  const [shiftActive, setShiftActive] = useState(false);
  const [pressedCode, setPressedCode] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: KeyboardEvent) => {
      if (e.key === 'Shift') setShiftActive(true);
      setPressedCode(e.code);
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.key === 'Shift') setShiftActive(false);
      setPressedCode((prev) => (prev === e.code ? null : prev));
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, [open]);

  const canInsert = typeof value === 'string' && typeof onChange === 'function';

  const handleJamoClick = (jamo: string) => {
    if (!canInsert) return;
    onChange(appendJamoToText(value, jamo));
    if (shiftActive) setShiftActive(false);
  };

  const handleBackspace = () => {
    if (!canInsert) return;
    onChange(backspaceHangulText(value));
  };

  const handleSpace = () => {
    if (!canInsert) return;
    onChange(`${value} `);
  };

  return (
    <div className="rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-[#14161b]">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs font-medium text-zinc-600 transition hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-zinc-100"
      >
        <span className="inline-flex items-center gap-2">
          <Keyboard className="h-4 w-4 text-indigo-500" aria-hidden="true" />
          <span>Подсказка корейской раскладки (2-벌식)</span>
          <span className="hidden text-[11px] text-zinc-400 sm:inline">
            · слева согласные, справа гласные
          </span>
        </span>
        {open ? (
          <ChevronUp className="h-4 w-4 text-zinc-400" aria-hidden="true" />
        ) : (
          <ChevronDown className="h-4 w-4 text-zinc-400" aria-hidden="true" />
        )}
      </button>

      {open && (
        <div className="border-t border-zinc-200 px-2.5 py-3 dark:border-zinc-800 sm:px-4">
          <div className="mx-auto flex max-w-2xl flex-col gap-1.5 select-none">
            {TWO_BEOLSIK_ROWS.map((row, rowIdx) => (
              <div
                key={rowIdx}
                className="flex justify-center gap-1 sm:gap-1.5"
                style={{ paddingLeft: rowIdx === 1 ? '0.6rem' : rowIdx === 2 ? '1.3rem' : 0 }}
              >
                {row.map((k) => {
                  const charToShow = shiftActive && k.shift ? k.shift : k.normal;
                  const isPressed = pressedCode === k.code;
                  const toneClass =
                    k.kind === 'consonant'
                      ? 'bg-zinc-50 border-zinc-200/90 dark:bg-zinc-900 dark:border-zinc-800'
                      : 'bg-indigo-50/50 border-indigo-200/70 dark:bg-indigo-950/25 dark:border-indigo-900/50';

                  return (
                    <button
                      key={k.code}
                      type="button"
                      onClick={() => handleJamoClick(charToShow)}
                      aria-label={`Клавиша ${k.qwerty}: ${charToShow}`}
                      className={`relative flex flex-col items-center justify-center rounded-lg border transition ${
                        compact ? 'h-10 min-w-[2rem] flex-1 max-w-[3.2rem]' : 'h-11 min-w-[2.1rem] flex-1 max-w-[3.6rem]'
                      } ${
                        isPressed
                          ? 'scale-95 border-indigo-500 bg-indigo-600 text-white shadow-sm'
                          : `${toneClass} text-zinc-900 hover:border-indigo-400 dark:text-zinc-100`
                      }`}
                    >
                      <span
                        className={`absolute top-0.5 left-1 text-[9px] font-medium ${
                          isPressed ? 'text-indigo-100' : 'text-zinc-400 dark:text-zinc-500'
                        }`}
                      >
                        {k.qwerty}
                      </span>
                      {k.shift && !shiftActive && (
                        <span
                          lang="ko"
                          className={`absolute top-0.5 right-1 text-[9px] ${
                            isPressed ? 'text-indigo-100' : 'text-zinc-400 dark:text-zinc-500'
                          }`}
                        >
                          {k.shift}
                        </span>
                      )}
                      <span lang="ko" className="font-kr mt-1 text-sm font-semibold sm:text-base">
                        {charToShow}
                      </span>
                    </button>
                  );
                })}
              </div>
            ))}

            <div className="mt-1 flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => setShiftActive((s) => !s)}
                aria-pressed={shiftActive}
                className={`inline-flex h-9 items-center justify-center rounded-lg border px-3 text-xs font-medium transition ${
                  shiftActive
                    ? 'border-indigo-500 bg-indigo-600 text-white'
                    : 'border-zinc-200 bg-zinc-50 text-zinc-700 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200'
                }`}
              >
                Shift (쌍자음)
              </button>

              {canInsert && (
                <>
                  <button
                    type="button"
                    onClick={handleSpace}
                    className="inline-flex h-9 flex-1 max-w-[14rem] items-center justify-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 text-xs font-medium text-zinc-700 transition hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
                  >
                    <Space className="h-3.5 w-3.5" aria-hidden="true" />
                    Пробел
                  </button>
                  <button
                    type="button"
                    onClick={handleBackspace}
                    aria-label="Удалить последний элемент"
                    className="inline-flex h-9 items-center justify-center gap-1 rounded-lg border border-zinc-200 bg-zinc-50 px-3 text-xs font-medium text-zinc-700 transition hover:border-rose-300 hover:text-rose-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
                  >
                    <Delete className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Стереть</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

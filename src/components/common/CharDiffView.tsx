import { computeCharDiff, computeDiffAccuracy } from '../../lib/koreanUtils';

interface CharDiffViewProps {
  userText: string;
  expectedText: string;
  showLegend?: boolean;
}

export function CharDiffView({ userText, expectedText, showLegend = true }: CharDiffViewProps) {
  const segments = computeCharDiff(userText, expectedText);
  const accuracy = computeDiffAccuracy(segments);

  return (
    <div className="space-y-2 rounded-xl border border-zinc-200 bg-zinc-50/80 p-3.5 dark:border-zinc-800 dark:bg-zinc-900/60">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-zinc-500 dark:text-zinc-400">Посимвольное сравнение</span>
        <span
          className={`rounded-full px-2 py-0.5 font-semibold ${
            accuracy === 100
              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
              : accuracy >= 75
              ? 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300'
              : 'bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300'
          }`}
        >
          Точность: {accuracy}%
        </span>
      </div>

      <div lang="ko" className="font-kr flex flex-wrap gap-0.5 text-lg leading-relaxed tracking-wide">
        {segments.map((seg, idx) => {
          if (seg.type === 'equal') {
            return (
              <span
                key={idx}
                className="rounded px-0.5 text-emerald-700 dark:text-emerald-300"
              >
                {seg.char === ' ' ? '\u00A0' : seg.char}
              </span>
            );
          }
          if (seg.type === 'extra') {
            return (
              <span
                key={idx}
                title="Лишний или ошибочный символ"
                className="rounded bg-rose-100 px-0.5 text-rose-700 line-through decoration-rose-500 dark:bg-rose-500/20 dark:text-rose-300"
              >
                {seg.char === ' ' ? '␣' : seg.char}
              </span>
            );
          }
          return (
            <span
              key={idx}
              title="Ожидаемый символ"
              className="rounded border-b-2 border-rose-500 bg-rose-50 px-0.5 font-semibold text-rose-700 dark:bg-rose-500/15 dark:text-rose-300"
            >
              {seg.char === ' ' ? '␣' : seg.char}
            </span>
          );
        })}
      </div>

      {showLegend && (
        <div className="flex flex-wrap gap-4 pt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-500" /> верно
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-rose-500" /> пропущено / ожидалось
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="line-through text-rose-500">а</span> лишний ввод
          </span>
        </div>
      )}
    </div>
  );
}

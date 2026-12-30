import { useMemo } from 'react';
import { getLocalDateKey } from '../../lib/storage';
import type { DailyActivity } from '../../types';

interface ActivityHeatmapProps {
  activityByDate: Record<string, DailyActivity>;
  weeks?: number;
}

const WEEKDAY_LABELS = ['Пн', '', 'Ср', '', 'Пт', '', 'Вс'];

export function ActivityHeatmap({ activityByDate, weeks = 18 }: ActivityHeatmapProps) {
  const columns = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Align end to Sunday of the current week (Mon=0..Sun=6)
    const todayDayMon = (today.getDay() + 6) % 7;
    const totalDays = weeks * 7;
    const start = new Date(today);
    start.setDate(today.getDate() - todayDayMon - (weeks - 1) * 7);

    const grid: { date: string; count: number; isFuture: boolean; label: string }[][] = [];
    const cursor = new Date(start);

    for (let w = 0; w < weeks; w++) {
      const col: { date: string; count: number; isFuture: boolean; label: string }[] = [];
      for (let d = 0; d < 7; d++) {
        const key = getLocalDateKey(cursor);
        const act = activityByDate[key];
        const count = act?.totalActions ?? 0;
        const isFuture = cursor.getTime() > today.getTime();
        const label = cursor.toLocaleDateString('ru-RU', {
          day: 'numeric',
          month: 'short',
        });
        col.push({ date: key, count, isFuture, label });
        cursor.setDate(cursor.getDate() + 1);
      }
      grid.push(col);
    }

    void totalDays;
    return grid;
  }, [activityByDate, weeks]);

  const getCellColor = (count: number, isFuture: boolean) => {
    if (isFuture) return 'bg-transparent border border-dashed border-zinc-200/60 dark:border-zinc-800/60';
    if (count === 0) return 'bg-zinc-100 dark:bg-zinc-800/80';
    if (count < 5) return 'bg-indigo-200 dark:bg-indigo-900/70';
    if (count < 15) return 'bg-indigo-400 dark:bg-indigo-700';
    if (count < 30) return 'bg-indigo-500 dark:bg-indigo-500';
    return 'bg-indigo-700 dark:bg-indigo-400';
  };

  return (
    <div className="space-y-2.5">
      <div className="overflow-x-auto pb-1">
        <div className="inline-flex items-start gap-2">
          <div className="grid grid-rows-7 gap-1 pt-0.5 text-[10px] leading-none text-zinc-400 dark:text-zinc-500">
            {WEEKDAY_LABELS.map((lbl, i) => (
              <span key={i} className="flex h-3 items-center">
                {lbl}
              </span>
            ))}
          </div>

          <div className="flex gap-1" role="img" aria-label="Календарь учебной активности за последние 18 недель">
            {columns.map((col, wIdx) => (
              <div key={wIdx} className="grid grid-rows-7 gap-1">
                {col.map((cell) => (
                  <div
                    key={cell.date}
                    title={
                      cell.isFuture
                        ? cell.label
                        : `${cell.label}: ${cell.count} ${cell.count === 1 ? 'действие' : 'действий'}`
                    }
                    className={`h-3 w-3 rounded-[3px] transition-colors ${getCellColor(cell.count, cell.isFuture)}`}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-end gap-1.5 text-[11px] text-zinc-400 dark:text-zinc-500">
        <span>Меньше</span>
        <span className="h-2.5 w-2.5 rounded-[2px] bg-zinc-100 dark:bg-zinc-800/80" />
        <span className="h-2.5 w-2.5 rounded-[2px] bg-indigo-200 dark:bg-indigo-900/70" />
        <span className="h-2.5 w-2.5 rounded-[2px] bg-indigo-400 dark:bg-indigo-700" />
        <span className="h-2.5 w-2.5 rounded-[2px] bg-indigo-600 dark:bg-indigo-500" />
        <span>Больше</span>
      </div>
    </div>
  );
}

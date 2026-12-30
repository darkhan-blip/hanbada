import { Turtle, Volume2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';

interface AudioButtonProps {
  text: string;
  size?: 'sm' | 'md';
  showSlow?: boolean;
  label?: string;
  className?: string;
}

export function AudioButton({
  text,
  size = 'md',
  showSlow = false,
  label,
  className = '',
}: AudioButtonProps) {
  const { speak } = useApp();

  const btnSize =
    size === 'sm'
      ? 'h-8 px-2.5 text-xs gap-1.5'
      : 'h-9 px-3 text-sm gap-1.5';

  return (
    <span className={`inline-flex items-center gap-1.5 ${className}`}>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          speak(text);
        }}
        aria-label={label ? `Озвучить: ${label}` : `Озвучить: ${text}`}
        className={`inline-flex ${btnSize} items-center justify-center rounded-lg border border-zinc-200 bg-white font-medium text-zinc-700 transition hover:border-indigo-300 hover:bg-indigo-50/70 hover:text-indigo-700 active:scale-[0.98] dark:border-zinc-700/80 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-indigo-500/60 dark:hover:bg-indigo-500/10 dark:hover:text-indigo-300`}
      >
        <Volume2 className={size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4'} aria-hidden="true" />
        {label && <span>{label}</span>}
      </button>

      {showSlow && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            speak(text, 0.7);
          }}
          aria-label={`Озвучить медленно (0.7x): ${text}`}
          title="Медленно (0.7x)"
          className={`inline-flex ${btnSize} items-center justify-center rounded-lg border border-zinc-200 bg-white font-medium text-zinc-600 transition hover:border-amber-300 hover:bg-amber-50/70 hover:text-amber-700 active:scale-[0.98] dark:border-zinc-700/80 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-amber-500/50 dark:hover:bg-amber-500/10 dark:hover:text-amber-300`}
        >
          <Turtle className={size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4'} aria-hidden="true" />
          <span className="text-[11px]">0.7×</span>
        </button>
      )}
    </span>
  );
}

import { Moon, Square, Sun } from 'lucide-react';
import { InstallAppButton } from './InstallAppButton';
import type { AppView, RecordingState, ThemeMode } from '../types/recorder';

interface TopBarProps {
  view: AppView;
  onChangeView: (view: AppView) => void;
  recordingState: RecordingState;
  onStartRecording: () => void;
  onStopRecording: () => void;
  onOpenShortcuts: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  libraryCount: number;
}

export function TopBar({
  view,
  onChangeView,
  recordingState,
  onStartRecording,
  onStopRecording,
  onOpenShortcuts,
  theme,
  onToggleTheme,
  libraryCount,
}: TopBarProps) {
  const isActiveRecording = recordingState === 'recording' || recordingState === 'paused';

  return (
    <header className="sticky top-0 z-30 flex h-15 items-center justify-between gap-6 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-sm dark:border-slate-800/80 dark:bg-[#0B0F17]/95 sm:px-6">
      {/* Zone 1: Single-line Brand Wordmark */}
      <button
        type="button"
        onClick={() => onChangeView('studio')}
        className="whitespace-nowrap shrink-0 text-left text-base font-bold tracking-tight text-slate-900 transition-opacity hover:opacity-80 dark:text-slate-50 sm:text-lg"
      >
        HBL ScereenRecorder
      </button>

      {/* Zone 2: Clean Typography Navigation Links */}
      <nav aria-label="Primary" className="hidden items-center gap-6 md:flex">
        <button
          type="button"
          onClick={() => onChangeView('studio')}
          className={`whitespace-nowrap shrink-0 border-b-2 py-1 text-sm font-medium transition-colors ${
            view === 'studio'
              ? 'border-red-600 text-slate-900 dark:text-white'
              : 'border-transparent text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
          }`}
        >
          Studio
        </button>
        <button
          type="button"
          onClick={() => onChangeView('library')}
          className={`whitespace-nowrap shrink-0 border-b-2 py-1 text-sm font-medium transition-colors ${
            view === 'library'
              ? 'border-red-600 text-slate-900 dark:text-white'
              : 'border-transparent text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
          }`}
        >
          Library{libraryCount > 0 ? ` (${libraryCount})` : ''}
        </button>
        <button
          type="button"
          onClick={onOpenShortcuts}
          className="whitespace-nowrap shrink-0 border-b-2 border-transparent py-1 text-sm font-medium text-slate-600 transition-colors hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
        >
          Shortcuts
        </button>
      </nav>

      {/* Zone 3: Install App + Theme Toggle + Primary Action */}
      <div className="flex shrink-0 items-center gap-2">
        <InstallAppButton />

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>

        {isActiveRecording ? (
          <button
            type="button"
            onClick={onStopRecording}
            className="inline-flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg bg-red-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-red-700 focus-visible:outline-2 focus-visible:outline-red-500"
          >
            <Square className="h-3.5 w-3.5 fill-current" />
            Stop
          </button>
        ) : (
          <button
            type="button"
            disabled={recordingState === 'countdown' || recordingState === 'saving'}
            onClick={onStartRecording}
            className="inline-flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg bg-red-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-red-500"
          >
            <span className="h-2.5 w-2.5 rounded-full bg-white" aria-hidden="true" />
            {recordingState === 'countdown'
              ? 'Starting…'
              : recordingState === 'saving'
              ? 'Saving…'
              : 'Record'}
          </button>
        )}
      </div>
    </header>
  );
}

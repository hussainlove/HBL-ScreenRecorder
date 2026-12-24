import { X } from 'lucide-react';

interface ShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

const SHORTCUTS = [
  { key: 'V', desc: 'Pointer / Cursor (click to auto-zoom)' },
  { key: 'P', desc: 'Pencil freehand draw' },
  { key: 'H', desc: 'Highlighter marker' },
  { key: 'R', desc: 'Rectangle / Box' },
  { key: 'C', desc: 'Circle / Ellipse' },
  { key: 'A', desc: 'Arrow pointer' },
  { key: 'L', desc: 'Straight line' },
  { key: 'T', desc: 'Text annotation' },
  { key: 'K', desc: 'Laser fading trail' },
  { key: 'S', desc: 'Spotlight cursor focus' },
  { key: 'E', desc: 'Eraser' },
  { key: 'Z', desc: 'Undo last annotation' },
  { key: 'Y', desc: 'Redo annotation' },
  { key: 'Space', desc: 'Pause / Resume while recording' },
];

export function ShortcutsModal({ open, onClose }: ShortcutsModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-[#0F141F]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Keyboard Shortcuts
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shortcuts"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="max-h-[65vh] divide-y divide-slate-100 overflow-y-auto px-5 py-2 dark:divide-slate-800/80">
          {SHORTCUTS.map((s) => (
            <div key={s.key} className="flex items-center justify-between py-2.5 text-sm">
              <span className="text-slate-600 dark:text-slate-300">{s.desc}</span>
              <kbd className="rounded border border-slate-200 bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                {s.key}
              </kbd>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

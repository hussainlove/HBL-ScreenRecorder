import { useState } from 'react';
import {
  Circle,
  Eraser,
  Highlighter,
  Minus,
  MousePointer2,
  MoveUpRight,
  Pencil,
  Redo2,
  Sparkles,
  Square,
  SunMedium,
  Trash2,
  Type,
  Undo2,
} from 'lucide-react';
import { ANNOTATION_COLORS, type AnnotationTool } from '../types/recorder';

interface AnnotationToolbarProps {
  activeTool: AnnotationTool;
  onSelectTool: (tool: AnnotationTool) => void;
  color: string;
  onChangeColor: (color: string) => void;
  strokeWidth: number;
  onChangeStrokeWidth: (w: number) => void;
  canUndo: boolean;
  canRedo: boolean;
  hasAnnotations: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onClearAll: () => void;
}

const TOOL_LIST: {
  id: AnnotationTool;
  label: string;
  shortcut: string;
  icon: typeof MousePointer2;
}[] = [
  { id: 'pointer', label: 'Pointer', shortcut: 'V', icon: MousePointer2 },
  { id: 'pencil', label: 'Pencil', shortcut: 'P', icon: Pencil },
  { id: 'highlighter', label: 'Highlighter', shortcut: 'H', icon: Highlighter },
  { id: 'rect', label: 'Box', shortcut: 'R', icon: Square },
  { id: 'circle', label: 'Circle', shortcut: 'C', icon: Circle },
  { id: 'arrow', label: 'Arrow', shortcut: 'A', icon: MoveUpRight },
  { id: 'line', label: 'Line', shortcut: 'L', icon: Minus },
  { id: 'text', label: 'Text', shortcut: 'T', icon: Type },
  { id: 'laser', label: 'Laser', shortcut: 'K', icon: Sparkles },
  { id: 'spotlight', label: 'Spotlight', shortcut: 'S', icon: SunMedium },
  { id: 'eraser', label: 'Eraser', shortcut: 'E', icon: Eraser },
];

export function AnnotationToolbar({
  activeTool,
  onSelectTool,
  color,
  onChangeColor,
  strokeWidth,
  onChangeStrokeWidth,
  canUndo,
  canRedo,
  hasAnnotations,
  onUndo,
  onRedo,
  onClearAll,
}: AnnotationToolbarProps) {
  const [styleOpen, setStyleOpen] = useState(false);

  return (
    <aside
      aria-label="Drawing and annotation tools"
      className="relative flex w-full shrink-0 flex-row items-center gap-1 overflow-x-auto border-b border-slate-200 bg-white px-2.5 py-2 dark:border-slate-800/80 dark:bg-[#0F141F] lg:w-14 lg:flex-col lg:overflow-visible lg:border-b-0 lg:border-r lg:px-0 lg:py-3"
    >
      {/* Tools */}
      <div className="flex flex-row items-center gap-1 lg:flex-col">
        {TOOL_LIST.map((tool) => {
          const Icon = tool.icon;
          const active = activeTool === tool.id;
          return (
            <button
              key={tool.id}
              type="button"
              onClick={() => onSelectTool(tool.id)}
              title={`${tool.label} (${tool.shortcut})`}
              aria-label={`${tool.label} (${tool.shortcut})`}
              aria-pressed={active}
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-red-500 ${
                active
                  ? 'bg-red-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/80 dark:hover:text-slate-100'
              }`}
            >
              <Icon className="h-4 w-4" />
            </button>
          );
        })}
      </div>

      <div className="mx-1 h-6 w-px shrink-0 bg-slate-200 dark:bg-slate-800 lg:my-2 lg:h-px lg:w-7" />

      {/* Color & Stroke Popover Button */}
      <div className="relative shrink-0">
        <button
          type="button"
          onClick={() => setStyleOpen((o) => !o)}
          title="Brush color and thickness"
          aria-label="Brush color and thickness"
          aria-expanded={styleOpen}
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800"
        >
          <span
            className="h-4 w-4 rounded-full border border-slate-300 dark:border-slate-600"
            style={{ backgroundColor: color }}
          />
        </button>

        {styleOpen && (
          <div className="absolute left-0 top-11 z-40 w-52 rounded-xl border border-slate-200 bg-white p-3 shadow-lg dark:border-slate-700 dark:bg-slate-900 lg:left-12 lg:top-0">
            <div className="mb-2 flex items-center justify-between text-xs font-medium text-slate-600 dark:text-slate-300">
              <span>Ink color</span>
              <button
                type="button"
                onClick={() => setStyleOpen(false)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-100"
              >
                Done
              </button>
            </div>
            <div className="mb-3 flex flex-wrap gap-2">
              {ANNOTATION_COLORS.map((c) => {
                const selected = c.value.toLowerCase() === color.toLowerCase();
                return (
                  <button
                    key={c.value}
                    type="button"
                    onClick={() => onChangeColor(c.value)}
                    aria-label={c.name}
                    title={c.name}
                    className={`h-6 w-6 rounded-full border transition-transform hover:scale-110 ${
                      selected
                        ? 'scale-110 border-slate-900 ring-2 ring-red-500/40 dark:border-white'
                        : 'border-slate-300 dark:border-slate-600'
                    }`}
                    style={{ backgroundColor: c.value }}
                  />
                );
              })}
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                <span>Thickness</span>
                <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {strokeWidth}px
                </span>
              </div>
              <input
                type="range"
                min={2}
                max={16}
                step={1}
                value={strokeWidth}
                onChange={(e) => onChangeStrokeWidth(Number(e.target.value))}
                className="studio-slider w-full"
              />
            </div>
          </div>
        )}
      </div>

      <div className="mx-1 h-6 w-px shrink-0 bg-slate-200 dark:bg-slate-800 lg:my-2 lg:h-px lg:w-7" />

      {/* History controls */}
      <div className="flex flex-row items-center gap-1 lg:flex-col">
        <button
          type="button"
          onClick={onUndo}
          disabled={!canUndo}
          title="Undo (Z)"
          aria-label="Undo"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:opacity-35 disabled:hover:bg-transparent dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
        >
          <Undo2 className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onRedo}
          disabled={!canRedo}
          title="Redo (Y)"
          aria-label="Redo"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:opacity-35 disabled:hover:bg-transparent dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
        >
          <Redo2 className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onClearAll}
          disabled={!hasAnnotations}
          title="Clear all annotations"
          aria-label="Clear all annotations"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-red-50 hover:text-red-600 disabled:opacity-35 disabled:hover:bg-transparent dark:text-slate-400 dark:hover:bg-red-950/50 dark:hover:text-red-400"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </aside>
  );
}

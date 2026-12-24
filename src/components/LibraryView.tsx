import { useEffect, useState } from 'react';
import { Download, Film, Play, Search, Trash2, X } from 'lucide-react';
import { getRecordingBlob } from '../lib/storage';
import {
  formatDuration,
  formatFileSize,
  RESOLUTIONS,
  type SavedRecording,
} from '../types/recorder';

interface LibraryViewProps {
  recordings: SavedRecording[];
  onRename: (id: string, title: string) => void;
  onDelete: (id: string) => void;
  onGoToStudio: () => void;
}

export function LibraryView({
  recordings,
  onRename,
  onDelete,
  onGoToStudio,
}: LibraryViewProps) {
  const [query, setQuery] = useState('');
  const [previewItem, setPreviewItem] = useState<SavedRecording | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;
    if (previewItem) {
      void getRecordingBlob(previewItem.id).then((blob) => {
        if (!active || !blob) return;
        createdUrl = URL.createObjectURL(blob);
        setPreviewUrl(createdUrl);
      });
    } else {
      setPreviewUrl(null);
    }
    return () => {
      active = false;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [previewItem]);

  const handleDownload = async (item: SavedRecording) => {
    const blob = await getRecordingBlob(item.id);
    if (!blob) return;
    const ext = item.mimeType.includes('mp4') ? 'mp4' : 'webm';
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${item.title.replace(/[^\w\- ]+/g, '').trim() || 'HBL-Recording'}.${ext}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const filtered = recordings.filter((r) =>
    r.title.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const totalBytes = recordings.reduce((acc, r) => acc + r.sizeBytes, 0);

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5 dark:border-slate-800">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Recordings Library
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            <span className="font-mono tabular-nums">{recordings.length}</span>{' '}
            {recordings.length === 1 ? 'recording' : 'recordings'}
            <span className="mx-2" aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{formatFileSize(totalBytes)}</span> stored locally
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search recordings"
            className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-red-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-6 py-20 text-center dark:border-slate-800 dark:bg-[#0F141F]">
          <Film className="mb-3 h-8 w-8 text-slate-400" />
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {recordings.length === 0 ? 'No recordings yet' : 'No matching recordings'}
          </h2>
          <p className="mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">
            {recordings.length === 0
              ? 'Record your screen or practice stage in 4K with live annotations and auto-zoom. Clips save right here with no time limit.'
              : 'Try a different search keyword to find your saved video.'}
          </p>
          {recordings.length === 0 && (
            <button
              type="button"
              onClick={onGoToStudio}
              className="mt-5 inline-flex h-9 items-center gap-2 rounded-lg bg-red-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-red-700"
            >
              Open Studio
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => {
            const spec = RESOLUTIONS[item.resolution];
            const dateStr = new Date(item.createdAt).toLocaleDateString(undefined, {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            });
            return (
              <article
                key={item.id}
                className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white transition-colors hover:border-slate-300 dark:border-slate-800 dark:bg-[#0F141F] dark:hover:border-slate-700"
              >
                <button
                  type="button"
                  onClick={() => setPreviewItem(item)}
                  className="group relative aspect-video w-full overflow-hidden bg-slate-900 text-left"
                >
                  {item.thumbnailDataUrl ? (
                    <img
                      src={item.thumbnailDataUrl}
                      alt={item.title}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-slate-900 text-slate-500">
                      <Film className="h-8 w-8" />
                    </div>
                  )}
                  <div className="absolute inset-0 flex items-center justify-center bg-black/0 transition-colors group-hover:bg-black/35">
                    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white/90 text-slate-900 opacity-0 shadow-sm transition-opacity group-hover:opacity-100">
                      <Play className="ml-0.5 h-5 w-5 fill-current" />
                    </span>
                  </div>
                  <span className="absolute bottom-2 right-2 rounded bg-black/75 px-1.5 py-0.5 font-mono text-[11px] font-medium text-white tabular-nums">
                    {formatDuration(item.durationSec)}
                  </span>
                </button>

                <div className="flex flex-1 flex-col p-4">
                  {editingId === item.id ? (
                    <input
                      type="text"
                      autoFocus
                      value={editingTitle}
                      onChange={(e) => setEditingTitle(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          onRename(item.id, editingTitle.trim() || item.title);
                          setEditingId(null);
                        }
                        if (e.key === 'Escape') setEditingId(null);
                      }}
                      onBlur={() => {
                        onRename(item.id, editingTitle.trim() || item.title);
                        setEditingId(null);
                      }}
                      className="rounded border border-red-500 bg-transparent px-1.5 py-0.5 text-sm font-semibold text-slate-900 outline-none dark:text-slate-100"
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(item.id);
                        setEditingTitle(item.title);
                      }}
                      title="Click to rename"
                      className="truncate text-left text-sm font-semibold text-slate-900 hover:underline dark:text-slate-100"
                    >
                      {item.title}
                    </button>
                  )}

                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                    <span>{dateStr}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {spec.shortLabel} {item.fps}fps
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{formatFileSize(item.sizeBytes)}</span>
                  </div>

                  <div className="mt-4 flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => void handleDownload(item)}
                      className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download
                    </button>

                    {confirmDeleteId === item.id ? (
                      <button
                        type="button"
                        onClick={() => {
                          onDelete(item.id);
                          setConfirmDeleteId(null);
                        }}
                        className="inline-flex h-8 items-center justify-center rounded-lg bg-red-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-red-700"
                      >
                        Confirm
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(item.id)}
                        aria-label={`Delete ${item.title}`}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition-colors hover:border-red-300 hover:bg-red-50 hover:text-red-600 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Playback Modal */}
      {previewItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
          onClick={() => setPreviewItem(null)}
        >
          <div
            className="w-full max-w-4xl overflow-hidden rounded-xl border border-slate-700 bg-[#0F141F] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
              <div className="min-w-0">
                <h3 className="truncate text-sm font-semibold text-white">{previewItem.title}</h3>
                <p className="font-mono text-xs text-slate-400 tabular-nums">
                  {RESOLUTIONS[previewItem.resolution].shortLabel} · {previewItem.fps} FPS ·{' '}
                  {formatDuration(previewItem.durationSec)} · {formatFileSize(previewItem.sizeBytes)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleDownload(previewItem)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-red-600 px-3 text-xs font-semibold text-white hover:bg-red-700"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewItem(null)}
                  aria-label="Close preview"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="aspect-video w-full bg-black">
              {previewUrl ? (
                <video src={previewUrl} controls autoPlay className="h-full w-full" />
              ) : (
                <div className="flex h-full items-center justify-center text-sm text-slate-400">
                  Loading video…
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

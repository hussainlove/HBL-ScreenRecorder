import { useState } from 'react';
import { Download, Monitor, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function InstallAppButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) {
        return;
      }
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        title="Install HBL ScereenRecorder on your desktop"
        className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
      >
        <Download className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Install App</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-[#0F141F]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                <Monitor className="h-4 w-4 text-red-600" />
                Install HBL ScereenRecorder
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install guide"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 px-5 py-4 text-sm text-slate-600 dark:text-slate-300">
              {isIOS ? (
                <ol className="list-decimal space-y-2 pl-5">
                  <li>
                    Tap the <strong className="text-slate-900 dark:text-white">Share</strong> button in Safari.
                  </li>
                  <li>
                    Select <strong className="text-slate-900 dark:text-white">Add to Home Screen</strong>.
                  </li>
                  <li>
                    Tap <strong className="text-slate-900 dark:text-white">Add</strong> to launch full screen.
                  </li>
                </ol>
              ) : (
                <>
                  <p>
                    Install as a standalone desktop app with full 4K recording, live annotations, auto-zoom, and offline library access:
                  </p>
                  <div className="space-y-3 text-xs leading-relaxed">
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-white">
                        Chrome / Edge / Brave (Windows, Mac, Linux)
                      </div>
                      <p className="mt-0.5 text-slate-500 dark:text-slate-400">
                        Open this app in its own browser tab, then click the <strong className="text-slate-700 dark:text-slate-200">Install</strong> icon on the right side of the address bar (or Menu → Save and Share → Install HBL ScereenRecorder).
                      </p>
                    </div>
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-white">
                        Safari (macOS)
                      </div>
                      <p className="mt-0.5 text-slate-500 dark:text-slate-400">
                        Click <strong className="text-slate-700 dark:text-slate-200">File → Add to Dock</strong> to launch it like a native Mac app.
                      </p>
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="flex justify-end border-t border-slate-200 px-5 py-3 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="h-9 rounded-lg bg-slate-900 px-4 text-xs font-semibold text-white transition-colors hover:bg-slate-800 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

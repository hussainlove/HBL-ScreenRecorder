import { useCallback, useEffect, useRef, useState } from 'react';
import { AnnotationToolbar } from './components/AnnotationToolbar';
import { InspectorPanel } from './components/InspectorPanel';
import { LibraryView } from './components/LibraryView';
import { OfflineNotice } from './components/OfflineNotice';
import { ShortcutsModal } from './components/ShortcutsModal';
import { StageCanvas } from './components/StageCanvas';
import { TopBar } from './components/TopBar';
import { AudioMixerEngine, listAudioInputDevices } from './lib/audioEngine';
import {
  deleteRecording,
  listRecordings,
  loadJsonPref,
  renameRecording,
  saveJsonPref,
  saveRecordingToLibrary,
} from './lib/storage';
import {
  DEFAULT_AUDIO_SETTINGS,
  DEFAULT_CAPTURE_SETTINGS,
  DEFAULT_CURSOR_ZOOM_SETTINGS,
  getBitrateBps,
  RESOLUTIONS,
  selectBestMimeType,
  type AnnotationItem,
  type AnnotationTool,
  type AppView,
  type AudioSettings,
  type CaptureSettings,
  type CursorZoomSettings,
  type RecordingState,
  type SavedRecording,
  type ThemeMode,
} from './types/recorder';

const PREF_THEME = 'hbl_sr_theme';
const PREF_CAPTURE = 'hbl_sr_capture';
const PREF_AUDIO = 'hbl_sr_audio';
const PREF_CURSOR = 'hbl_sr_cursor';

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem(PREF_THEME);
      return saved === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });

  const [view, setView] = useState<AppView>('studio');
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  const [captureSettings, setCaptureSettings] = useState<CaptureSettings>(() =>
    loadJsonPref(PREF_CAPTURE, DEFAULT_CAPTURE_SETTINGS),
  );
  const [audioSettings, setAudioSettings] = useState<AudioSettings>(() =>
    loadJsonPref(PREF_AUDIO, DEFAULT_AUDIO_SETTINGS),
  );
  const [cursorSettings, setCursorSettings] = useState<CursorZoomSettings>(() =>
    loadJsonPref(PREF_CURSOR, DEFAULT_CURSOR_ZOOM_SETTINGS),
  );

  // Annotation state with undo/redo
  const [activeTool, setActiveTool] = useState<AnnotationTool>('pointer');
  const [brushColor, setBrushColor] = useState('#EF4444');
  const [strokeWidth, setStrokeWidth] = useState(4);
  const [annotations, setAnnotations] = useState<AnnotationItem[]>([]);
  const [redoStack, setRedoStack] = useState<AnnotationItem[]>([]);

  // Media streams & recorder state
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const webcamElRef = useRef<HTMLVideoElement | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const webcamStreamRef = useRef<MediaStream | null>(null);
  const audioEngineRef = useRef<AudioMixerEngine | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recordingStartRef = useRef(0);
  const pausedAccumRef = useRef(0);
  const pauseStartedAtRef = useRef(0);
  const recordingMimeRef = useRef('video/webm');
  const timerIntervalRef = useRef<number | null>(null);
  const countdownIntervalRef = useRef<number | null>(null);

  const [hasLiveScreen, setHasLiveScreen] = useState(false);
  const [hasSystemAudioTrack, setHasSystemAudioTrack] = useState(false);
  const [hasWebcam, setHasWebcam] = useState(false);
  const [micReady, setMicReady] = useState(false);
  const [audioDevices, setAudioDevices] = useState<MediaDeviceInfo[]>([]);
  const [systemLevel, setSystemLevel] = useState(0);
  const [micLevel, setMicLevel] = useState(0);

  const [recordingState, setRecordingState] = useState<RecordingState>('idle');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [countdownValue, setCountdownValue] = useState(0);
  const [recordings, setRecordings] = useState<SavedRecording[]>([]);
  const [toast, setToast] = useState<{ message: string; tone: 'info' | 'error' } | null>(null);

  const showToast = useCallback((message: string, tone: 'info' | 'error' = 'info') => {
    setToast({ message, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3600);
  }, []);

  // Sync Tailwind dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#0B0F17' : '#FFFFFF');
    }
    try {
      localStorage.setItem(PREF_THEME, theme);
    } catch {
      // Ignore storage error
    }
  }, [theme]);

  useEffect(() => saveJsonPref(PREF_CAPTURE, captureSettings), [captureSettings]);
  useEffect(() => saveJsonPref(PREF_AUDIO, audioSettings), [audioSettings]);
  useEffect(() => saveJsonPref(PREF_CURSOR, cursorSettings), [cursorSettings]);

  // Initialize audio mixer and load local library
  useEffect(() => {
    const engine = new AudioMixerEngine();
    audioEngineRef.current = engine;
    void listRecordings().then(setRecordings);
    void listAudioInputDevices().then(setAudioDevices);

    const meterTimer = window.setInterval(() => {
      if (!audioEngineRef.current) return;
      const levels = audioEngineRef.current.getLevels();
      setSystemLevel(levels.systemLevel);
      setMicLevel(levels.micLevel);
    }, 70);

    return () => {
      window.clearInterval(meterTimer);
      if (timerIntervalRef.current) window.clearInterval(timerIntervalRef.current);
      if (countdownIntervalRef.current) window.clearInterval(countdownIntervalRef.current);
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      webcamStreamRef.current?.getTracks().forEach((t) => t.stop());
      engine.dispose();
    };
  }, []);

  // Keep AudioMixerEngine live-synced with volume/noise-cancellation changes
  useEffect(() => {
    audioEngineRef.current?.updateSettings(audioSettings);
  }, [audioSettings]);

  const handleStopScreenShare = useCallback(() => {
    screenStreamRef.current?.getTracks().forEach((t) => t.stop());
    screenStreamRef.current = null;
    if (videoElRef.current) {
      videoElRef.current.srcObject = null;
    }
    audioEngineRef.current?.detachSystem();
    setHasLiveScreen(false);
    setHasSystemAudioTrack(false);
  }, []);

  const handleShareScreen = useCallback(async () => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
      showToast('Screen sharing is not supported in this browser window. Use Practice Stage to test.', 'error');
      return;
    }
    const spec = RESOLUTIONS[captureSettings.resolution];
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          width: { ideal: spec.width },
          height: { ideal: spec.height },
          frameRate: { ideal: captureSettings.fps },
        },
        audio: audioSettings.systemAudioEnabled
          ? {
              echoCancellation: false,
              noiseSuppression: false,
              autoGainControl: false,
            }
          : false,
      });

      // Clean up previous stream if any
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = stream;

      const vEl = videoElRef.current;
      if (vEl) {
        vEl.srcObject = stream;
        await vEl.play().catch(() => {});
      }

      const gotSystemAudio = audioEngineRef.current?.attachSystemStream(stream, audioSettings) ?? false;
      setHasSystemAudioTrack(gotSystemAudio);
      setHasLiveScreen(true);

      const videoTrack = stream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.addEventListener('ended', () => {
          handleStopScreenShare();
        });
      }

      if (audioSettings.systemAudioEnabled && !gotSystemAudio) {
        showToast('Screen shared without audio. Re-share and check "Share audio" to capture system sound.');
      } else {
        showToast('Screen shared successfully.');
      }
    } catch (err) {
      const name = err instanceof Error ? err.name : '';
      if (name !== 'NotAllowedError' && name !== 'AbortError') {
        showToast('Could not start screen share. You can still record the Practice Stage.', 'error');
      }
    }
  }, [audioSettings, captureSettings.fps, captureSettings.resolution, handleStopScreenShare, showToast]);

  const handleEnableMicPreview = useCallback(async () => {
    const engine = audioEngineRef.current;
    if (!engine) return;
    const result = await engine.startMicrophone(audioSettings);
    if (result.ok) {
      setMicReady(true);
      void listAudioInputDevices().then(setAudioDevices);
      showToast('Microphone active with noise cancellation ready.');
    } else {
      showToast(result.error || 'Microphone access denied.', 'error');
    }
  }, [audioSettings, showToast]);

  const handleToggleWebcam = useCallback(async () => {
    if (hasWebcam && captureSettings.webcamOverlay) {
      webcamStreamRef.current?.getTracks().forEach((t) => t.stop());
      webcamStreamRef.current = null;
      if (webcamElRef.current) webcamElRef.current.srcObject = null;
      setHasWebcam(false);
      setCaptureSettings((prev) => ({ ...prev, webcamOverlay: false }));
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      showToast('Webcam is unavailable in this browser.', 'error');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 360 }, facingMode: 'user' },
        audio: false,
      });
      webcamStreamRef.current = stream;
      if (webcamElRef.current) {
        webcamElRef.current.srcObject = stream;
        await webcamElRef.current.play().catch(() => {});
      }
      setHasWebcam(true);
      setCaptureSettings((prev) => ({ ...prev, webcamOverlay: true }));
    } catch {
      showToast('Camera permission denied or unavailable.', 'error');
    }
  }, [captureSettings.webcamOverlay, hasWebcam, showToast]);

  const finalizeRecording = useCallback(async () => {
    const durationSec = Math.max(
      1,
      (performance.now() - recordingStartRef.current - pausedAccumRef.current) / 1000,
    );
    const mime = recordingMimeRef.current || 'video/webm';
    const blob = new Blob(chunksRef.current, { type: mime });
    chunksRef.current = [];

    if (blob.size === 0) {
      setRecordingState('idle');
      setElapsedSec(0);
      showToast('Recording was empty and discarded.', 'error');
      return;
    }

    let thumbnailDataUrl = '';
    try {
      const canvas = canvasRef.current;
      if (canvas) {
        const thumbCanvas = document.createElement('canvas');
        thumbCanvas.width = 480;
        thumbCanvas.height = 270;
        const tCtx = thumbCanvas.getContext('2d');
        if (tCtx) {
          tCtx.drawImage(canvas, 0, 0, 480, 270);
          thumbnailDataUrl = thumbCanvas.toDataURL('image/jpeg', 0.72);
        }
      }
    } catch {
      // Ignore thumbnail capture errors
    }

    const now = new Date();
    const labelTime = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const meta: SavedRecording = {
      id: `rec_${Date.now()}`,
      title: `HBL Capture ${labelTime}`,
      createdAt: Date.now(),
      durationSec,
      sizeBytes: blob.size,
      mimeType: mime,
      resolution: captureSettings.resolution,
      fps: captureSettings.fps,
      hasSystemAudio: audioSettings.systemAudioEnabled && hasSystemAudioTrack,
      hasMicAudio: audioSettings.micEnabled && micReady,
      noiseCancellation: audioSettings.noiseCancellation,
      thumbnailDataUrl,
    };

    try {
      await saveRecordingToLibrary(meta, blob);
      const updated = await listRecordings();
      setRecordings(updated);
      showToast('Recording saved to Library.');
      setView('library');
    } catch {
      // Fallback instant download if IndexedDB quota is reached on huge multi-GB 4K recordings
      const ext = mime.includes('mp4') ? 'mp4' : 'webm';
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${meta.title}.${ext}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast('Storage full — downloaded recording directly to your device.');
    } finally {
      setRecordingState('idle');
      setElapsedSec(0);
    }
  }, [
    audioSettings.micEnabled,
    audioSettings.noiseCancellation,
    audioSettings.systemAudioEnabled,
    captureSettings.fps,
    captureSettings.resolution,
    hasSystemAudioTrack,
    micReady,
    showToast,
  ]);

  const beginMediaRecording = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!canvas || typeof canvas.captureStream !== 'function') {
      showToast('Canvas recording is unavailable in this browser.', 'error');
      setRecordingState('idle');
      return;
    }

    // Start mic stream automatically if enabled and not yet running
    if (audioSettings.micEnabled && !micReady && audioEngineRef.current) {
      const micRes = await audioEngineRef.current.startMicrophone(audioSettings);
      if (micRes.ok) {
        setMicReady(true);
      }
    }

    // Step canvas up to target output resolution (up to 4K)
    const spec = RESOLUTIONS[captureSettings.resolution];
    canvas.width = spec.width;
    canvas.height = spec.height;

    const canvasStream = canvas.captureStream(captureSettings.fps);
    const tracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];
    const mixedAudioTrack = audioEngineRef.current?.getOutputAudioTrack();
    if (mixedAudioTrack) {
      tracks.push(mixedAudioTrack);
    }
    const combinedStream = new MediaStream(tracks);

    const mimeType = selectBestMimeType();
    recordingMimeRef.current = mimeType;
    chunksRef.current = [];

    try {
      const recorder = new MediaRecorder(combinedStream, {
        mimeType,
        videoBitsPerSecond: getBitrateBps(captureSettings.resolution, captureSettings.bitratePreset),
        audioBitsPerSecond: 192_000,
      });

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        if (timerIntervalRef.current) {
          window.clearInterval(timerIntervalRef.current);
          timerIntervalRef.current = null;
        }
        setRecordingState('saving');
        void finalizeRecording();
      };

      mediaRecorderRef.current = recorder;
      // 1-second chunking supports limitless duration without buffering lag
      recorder.start(1000);
      recordingStartRef.current = performance.now();
      pausedAccumRef.current = 0;
      setElapsedSec(0);
      setRecordingState('recording');

      timerIntervalRef.current = window.setInterval(() => {
        if (mediaRecorderRef.current?.state === 'recording') {
          const secs = (performance.now() - recordingStartRef.current - pausedAccumRef.current) / 1000;
          setElapsedSec(secs);
        }
      }, 250);
    } catch {
      setRecordingState('idle');
      showToast('Failed to start recorder with selected codec. Try 1080p or 30 FPS.', 'error');
    }
  }, [audioSettings, captureSettings, finalizeRecording, micReady, showToast]);

  const handleStartRecording = useCallback(() => {
    setView('studio');
    if (captureSettings.countdownSeconds === 0) {
      void beginMediaRecording();
      return;
    }
    let remaining = captureSettings.countdownSeconds;
    setCountdownValue(remaining);
    setRecordingState('countdown');

    if (countdownIntervalRef.current) window.clearInterval(countdownIntervalRef.current);
    countdownIntervalRef.current = window.setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        if (countdownIntervalRef.current) {
          window.clearInterval(countdownIntervalRef.current);
          countdownIntervalRef.current = null;
        }
        setCountdownValue(0);
        void beginMediaRecording();
      } else {
        setCountdownValue(remaining);
      }
    }, 1000);
  }, [beginMediaRecording, captureSettings.countdownSeconds]);

  const handlePauseRecording = useCallback(() => {
    if (mediaRecorderRef.current?.state === 'recording') {
      mediaRecorderRef.current.pause();
      pauseStartedAtRef.current = performance.now();
      setRecordingState('paused');
    }
  }, []);

  const handleResumeRecording = useCallback(() => {
    if (mediaRecorderRef.current?.state === 'paused') {
      mediaRecorderRef.current.resume();
      pausedAccumRef.current += performance.now() - pauseStartedAtRef.current;
      setRecordingState('recording');
    }
  }, []);

  const handleStopRecording = useCallback(() => {
    if (
      mediaRecorderRef.current &&
      (mediaRecorderRef.current.state === 'recording' || mediaRecorderRef.current.state === 'paused')
    ) {
      mediaRecorderRef.current.stop();
    }
  }, []);

  // Annotation handlers
  const handleAddAnnotation = useCallback((item: AnnotationItem) => {
    setAnnotations((prev) => [...prev, item]);
    setRedoStack([]);
  }, []);

  const handleRemoveAnnotationAt = useCallback((id: string) => {
    setAnnotations((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const handleUndo = useCallback(() => {
    setAnnotations((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setRedoStack((r) => [...r, last]);
      return prev.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setRedoStack((prev) => {
      if (prev.length === 0) return prev;
      const item = prev[prev.length - 1];
      setAnnotations((a) => [...a, item]);
      return prev.slice(0, -1);
    });
  }, []);

  const handleClearAll = useCallback(() => {
    if (annotations.length === 0) return;
    setAnnotations([]);
    setRedoStack([]);
  }, [annotations.length]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
      ) {
        return;
      }

      if (e.code === 'Space' && (recordingState === 'recording' || recordingState === 'paused')) {
        e.preventDefault();
        if (recordingState === 'recording') handlePauseRecording();
        else handleResumeRecording();
        return;
      }

      const key = e.key.toLowerCase();
      if (key === 'v') setActiveTool('pointer');
      else if (key === 'p') setActiveTool('pencil');
      else if (key === 'h') setActiveTool('highlighter');
      else if (key === 'r') setActiveTool('rect');
      else if (key === 'c') setActiveTool('circle');
      else if (key === 'a') setActiveTool('arrow');
      else if (key === 'l') setActiveTool('line');
      else if (key === 't') setActiveTool('text');
      else if (key === 'k') setActiveTool('laser');
      else if (key === 's') setActiveTool('spotlight');
      else if (key === 'e') setActiveTool('eraser');
      else if (key === 'z') handleUndo();
      else if (key === 'y') handleRedo();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handlePauseRecording, handleRedo, handleResumeRecording, handleUndo, recordingState]);

  const handleRenameRecording = async (id: string, title: string) => {
    await renameRecording(id, title);
    setRecordings((prev) => prev.map((r) => (r.id === id ? { ...r, title } : r)));
  };

  const handleDeleteRecording = async (id: string) => {
    await deleteRecording(id);
    setRecordings((prev) => prev.filter((r) => r.id !== id));
    showToast('Recording deleted.');
  };

  const isRecordingLocked =
    recordingState === 'recording' ||
    recordingState === 'paused' ||
    recordingState === 'countdown';

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900 dark:bg-[#0B0F17] dark:text-slate-100">
      {/* Hidden media elements fed into the compositor canvas */}
      <video ref={videoElRef} muted playsInline className="hidden" />
      <video ref={webcamElRef} muted playsInline className="hidden" />

      <TopBar
        view={view}
        onChangeView={setView}
        recordingState={recordingState}
        onStartRecording={handleStartRecording}
        onStopRecording={handleStopRecording}
        onOpenShortcuts={() => setShortcutsOpen(true)}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        libraryCount={recordings.length}
      />

      {/* Mobile View Switcher (since center nav hides on narrow screens) */}
      <div className="flex items-center gap-4 border-b border-slate-200 bg-white px-4 py-2 text-xs font-medium dark:border-slate-800 dark:bg-[#0D121D] md:hidden">
        <button
          type="button"
          onClick={() => setView('studio')}
          className={
            view === 'studio'
              ? 'text-red-600 dark:text-red-400'
              : 'text-slate-600 dark:text-slate-400'
          }
        >
          Studio
        </button>
        <button
          type="button"
          onClick={() => setView('library')}
          className={
            view === 'library'
              ? 'text-red-600 dark:text-red-400'
              : 'text-slate-600 dark:text-slate-400'
          }
        >
          Library ({recordings.length})
        </button>
        <button
          type="button"
          onClick={() => setShortcutsOpen(true)}
          className="text-slate-600 dark:text-slate-400"
        >
          Shortcuts
        </button>
      </div>

      {view === 'studio' ? (
        <div className="flex flex-1 flex-col lg:min-h-[calc(100vh-3.75rem)] lg:flex-row">
          <AnnotationToolbar
            activeTool={activeTool}
            onSelectTool={setActiveTool}
            color={brushColor}
            onChangeColor={setBrushColor}
            strokeWidth={strokeWidth}
            onChangeStrokeWidth={setStrokeWidth}
            canUndo={annotations.length > 0}
            canRedo={redoStack.length > 0}
            hasAnnotations={annotations.length > 0}
            onUndo={handleUndo}
            onRedo={handleRedo}
            onClearAll={handleClearAll}
          />

          <StageCanvas
            canvasRef={canvasRef}
            videoElRef={videoElRef}
            webcamElRef={webcamElRef}
            hasLiveScreen={hasLiveScreen}
            hasWebcam={hasWebcam}
            captureSettings={captureSettings}
            cursorSettings={cursorSettings}
            theme={theme}
            activeTool={activeTool}
            brushColor={brushColor}
            strokeWidth={strokeWidth}
            annotations={annotations}
            onAddAnnotation={handleAddAnnotation}
            onRemoveAnnotationAt={handleRemoveAnnotationAt}
            recordingState={recordingState}
            elapsedSec={elapsedSec}
            countdownValue={countdownValue}
            onStartRecording={handleStartRecording}
            onPauseRecording={handlePauseRecording}
            onResumeRecording={handleResumeRecording}
            onStopRecording={handleStopRecording}
            onShareScreen={() => void handleShareScreen()}
            onStopScreenShare={handleStopScreenShare}
            onToggleWebcam={() => void handleToggleWebcam()}
          />

          <InspectorPanel
            captureSettings={captureSettings}
            onChangeCapture={setCaptureSettings}
            audioSettings={audioSettings}
            onChangeAudio={setAudioSettings}
            cursorSettings={cursorSettings}
            onChangeCursor={setCursorSettings}
            audioDevices={audioDevices}
            systemLevel={systemLevel}
            micLevel={micLevel}
            hasSystemAudioTrack={hasSystemAudioTrack}
            micReady={micReady}
            onEnableMicPreview={() => void handleEnableMicPreview()}
            isRecordingLocked={isRecordingLocked}
          />
        </div>
      ) : (
        <LibraryView
          recordings={recordings}
          onRename={(id, title) => void handleRenameRecording(id, title)}
          onDelete={(id) => void handleDeleteRecording(id)}
          onGoToStudio={() => setView('studio')}
        />
      )}

      <ShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />

      <OfflineNotice />

      {/* Subtle Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 rounded-lg border px-4 py-2.5 text-sm font-medium shadow-lg ${
            toast.tone === 'error'
              ? 'border-red-500/40 bg-red-950 text-red-100'
              : 'border-slate-700 bg-slate-900 text-white'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  CameraOff,
  Maximize2,
  Monitor,
  MonitorOff,
  Pause,
  Play,
  RotateCcw,
  Square,
  ZoomIn,
} from 'lucide-react';
import {
  hitTestAnnotation,
  renderCompositeFrame,
  type CameraState,
  type CursorRenderState,
} from '../lib/canvasRenderer';
import {
  formatDuration,
  RESOLUTIONS,
  type AnnotationItem,
  type AnnotationTool,
  type CaptureSettings,
  type ClickRipple,
  type CursorZoomSettings,
  type LaserPoint,
  type Point,
  type RecordingState,
  type ThemeMode,
} from '../types/recorder';

interface StageCanvasProps {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  videoElRef: React.RefObject<HTMLVideoElement | null>;
  webcamElRef: React.RefObject<HTMLVideoElement | null>;
  hasLiveScreen: boolean;
  hasWebcam: boolean;
  captureSettings: CaptureSettings;
  cursorSettings: CursorZoomSettings;
  theme: ThemeMode;
  activeTool: AnnotationTool;
  brushColor: string;
  strokeWidth: number;
  annotations: AnnotationItem[];
  onAddAnnotation: (item: AnnotationItem) => void;
  onRemoveAnnotationAt: (id: string) => void;
  recordingState: RecordingState;
  elapsedSec: number;
  countdownValue: number;
  onStartRecording: () => void;
  onPauseRecording: () => void;
  onResumeRecording: () => void;
  onStopRecording: () => void;
  onShareScreen: () => void;
  onStopScreenShare: () => void;
  onToggleWebcam: () => void;
}

function makeId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function StageCanvas({
  canvasRef,
  videoElRef,
  webcamElRef,
  hasLiveScreen,
  hasWebcam,
  captureSettings,
  cursorSettings,
  theme,
  activeTool,
  brushColor,
  strokeWidth,
  annotations,
  onAddAnnotation,
  onRemoveAnnotationAt,
  recordingState,
  elapsedSec,
  countdownValue,
  onStartRecording,
  onPauseRecording,
  onResumeRecording,
  onStopRecording,
  onShareScreen,
  onStopScreenShare,
  onToggleWebcam,
}: StageCanvasProps) {
  const [zoomReadout, setZoomReadout] = useState(1.0);
  const [textPrompt, setTextPrompt] = useState<{
    screenX: number;
    screenY: number;
    worldPt: Point;
    value: string;
  } | null>(null);

  const cameraRef = useRef<CameraState>({
    zoom: 1,
    targetZoom: 1,
    focusX: 0.5,
    focusY: 0.5,
    targetX: 0.5,
    targetY: 0.5,
  });

  const cursorRef = useRef<CursorRenderState>({
    x: 0.5,
    y: 0.5,
    vx: 0,
    vy: 0,
    inside: false,
    isDown: false,
  });

  const lastClickAtRef = useRef(0);
  const lastZoomOutAtRef = useRef(0);
  const isClickZoomedRef = useRef(false);
  const lastMoveAtRef = useRef(0);
  const rippleIdRef = useRef(1);
  const ripplesRef = useRef<ClickRipple[]>([]);
  const laserPointsRef = useRef<LaserPoint[]>([]);
  const trailPointsRef = useRef<{ x: number; y: number; createdAt: number }[]>([]);
  const draftAnnotationRef = useRef<AnnotationItem | null>(null);
  const manualZoomRef = useRef(1);

  // Latest props ref so rAF loop stays stable and silky at 60fps
  const latestRef = useRef({
    hasLiveScreen,
    hasWebcam,
    captureSettings,
    cursorSettings,
    theme,
    activeTool,
    annotations,
  });
  latestRef.current = {
    hasLiveScreen,
    hasWebcam,
    captureSettings,
    cursorSettings,
    theme,
    activeTool,
    annotations,
  };

  // Keep canvas backing store matched to chosen output resolution (up to 4K 3840x2160)
  // while keeping preview fast during idle on smaller screens
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const spec = RESOLUTIONS[captureSettings.resolution];
    // For ultra-smooth live rendering, use exact requested resolution when recording or <= 1440p;
    // when idle previewing 4K, use crisp 1920x1080 then step up automatically for capture
    const isRec =
      recordingState === 'recording' ||
      recordingState === 'paused' ||
      recordingState === 'countdown';
    const targetW = !isRec && spec.width > 1920 ? 1920 : spec.width;
    const targetH = !isRec && spec.height > 1080 ? 1080 : spec.height;
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
  }, [canvasRef, captureSettings.resolution, recordingState]);

  // Map normalized stage pointer position (0..1) into zoomed world coordinates (0..1)
  const screenToWorld = useCallback((clientX: number, clientY: number): Point => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0.5, y: 0.5 };
    const rect = canvas.getBoundingClientRect();
    const sx = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const sy = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));

    const cam = cameraRef.current;
    const zoom = Math.max(1, cam.zoom);
    const viewW = 1 / zoom;
    const viewH = 1 / zoom;
    const centerX = Math.max(viewW / 2, Math.min(1 - viewW / 2, cam.focusX));
    const centerY = Math.max(viewH / 2, Math.min(1 - viewH / 2, cam.focusY));

    const wx = centerX + (sx - 0.5) * viewW;
    const wy = centerY + (sy - 0.5) * viewH;
    return { x: Math.max(0, Math.min(1, wx)), y: Math.max(0, Math.min(1, wy)) };
  }, [canvasRef]);

  // Main 60fps animation & compositor loop
  useEffect(() => {
    let rafId = 0;
    let lastReadoutAt = 0;

    const tick = (now: number) => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const {
            hasLiveScreen: liveVid,
            hasWebcam: camOn,
            captureSettings: cap,
            cursorSettings: curCfg,
            theme: curTheme,
            activeTool: tool,
            annotations: items,
          } = latestRef.current;

          const cam = cameraRef.current;
          const cur = cursorRef.current;

          // Update auto-zoom target physics
          if (curCfg.autoZoomMode === 'off') {
            cam.targetZoom = manualZoomRef.current;
            if (manualZoomRef.current <= 1.01) {
              cam.targetX = 0.5;
              cam.targetY = 0.5;
            } else if (cur.inside) {
              cam.targetX = cur.x;
              cam.targetY = cur.y;
            }
          } else if (curCfg.autoZoomMode === 'follow') {
            if (cur.inside) {
              cam.targetZoom = curCfg.zoomIntensity;
              cam.targetX = cur.x;
              cam.targetY = cur.y;
            } else {
              cam.targetZoom = 1;
              cam.targetX = 0.5;
              cam.targetY = 0.5;
            }
          } else if (curCfg.autoZoomMode === 'click') {
            if (isClickZoomedRef.current) {
              cam.targetZoom = curCfg.zoomIntensity;
            } else {
              cam.targetZoom = 1;
              cam.targetX = 0.5;
              cam.targetY = 0.5;
            }
          } else {
            // Smart auto-zoom: click toggles zoom in/out; calm focus dwell gently zooms in
            const sinceClick = now - lastClickAtRef.current;
            const sinceZoomOut = now - lastZoomOutAtRef.current;
            const sinceMove = now - lastMoveAtRef.current;
            const speed = Math.hypot(cur.vx, cur.vy);
            if (isClickZoomedRef.current) {
              if (sinceClick < curCfg.holdDurationMs) {
                cam.targetZoom = curCfg.zoomIntensity;
              } else {
                isClickZoomedRef.current = false;
                cam.targetZoom = 1;
                cam.targetX = 0.5;
                cam.targetY = 0.5;
              }
            } else if (
              sinceZoomOut > 1200 &&
              cur.inside &&
              sinceMove < 2600 &&
              speed < 0.018 &&
              tool === 'pointer'
            ) {
              cam.targetZoom = Math.min(curCfg.zoomIntensity, 1 + (curCfg.zoomIntensity - 1) * 0.72);
              cam.targetX = cur.x;
              cam.targetY = cur.y;
            } else if (!cur.inside || sinceMove >= 2800 || sinceZoomOut <= 1200) {
              cam.targetZoom = 1;
              cam.targetX = 0.5;
              cam.targetY = 0.5;
            }
          }

          // Spring smoothing lerp
          const alpha = Math.max(0.03, Math.min(0.35, curCfg.smoothness));
          cam.zoom += (cam.targetZoom - cam.zoom) * alpha;
          cam.focusX += (cam.targetX - cam.focusX) * alpha;
          cam.focusY += (cam.targetY - cam.focusY) * alpha;

          // Decay velocity smoothly
          cur.vx *= 0.84;
          cur.vy *= 0.84;

          // Prune expired ripples, trail, and laser strokes
          ripplesRef.current = ripplesRef.current.filter((r) => now - r.createdAt < 820);
          laserPointsRef.current = laserPointsRef.current.filter((p) => now - p.createdAt < 980);
          trailPointsRef.current = trailPointsRef.current.filter((p) => now - p.createdAt < 280);

          renderCompositeFrame({
            ctx,
            width: canvas.width,
            height: canvas.height,
            now,
            theme: curTheme,
            videoEl: videoElRef.current,
            hasLiveVideo: liveVid,
            webcamEl: webcamElRef.current,
            webcamEnabled: camOn && cap.webcamOverlay,
            camera: cam,
            cursor: cur,
            cursorSettings: curCfg,
            annotations: items,
            draftAnnotation: draftAnnotationRef.current,
            activeTool: tool,
            laserPoints: laserPointsRef.current,
            ripples: ripplesRef.current,
            trailPoints: trailPointsRef.current,
          });

          if (now - lastReadoutAt > 120) {
            setZoomReadout(Math.round(cam.zoom * 100) / 100);
            lastReadoutAt = now;
          }
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [canvasRef, videoElRef, webcamElRef]);

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = screenToWorld(e.clientX, e.clientY);
    const now = performance.now();
    const cur = cursorRef.current;

    if (cur.inside) {
      cur.vx = pt.x - cur.x;
      cur.vy = pt.y - cur.y;
    }
    cur.x = pt.x;
    cur.y = pt.y;
    cur.inside = true;
    lastMoveAtRef.current = now;

    trailPointsRef.current.push({ x: pt.x, y: pt.y, createdAt: now });
    if (trailPointsRef.current.length > 26) {
      trailPointsRef.current.shift();
    }

    if (activeTool === 'laser') {
      laserPointsRef.current.push({ x: pt.x, y: pt.y, createdAt: now });
      return;
    }

    const draft = draftAnnotationRef.current;
    if (draft && cur.isDown) {
      if (draft.tool === 'pencil' || draft.tool === 'highlighter') {
        draft.points.push(pt);
      } else if (draft.points.length >= 1) {
        draft.points = [draft.points[0], pt];
      }
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);

    const pt = screenToWorld(e.clientX, e.clientY);
    const now = performance.now();
    const cur = cursorRef.current;
    cur.x = pt.x;
    cur.y = pt.y;
    cur.inside = true;
    cur.isDown = true;

    // Emit click ripple animation on every press
    if (cursorSettings.clickEffectEnabled) {
      ripplesRef.current.push({
        id: rippleIdRef.current++,
        x: pt.x,
        y: pt.y,
        createdAt: now,
        color: cursorSettings.cursorColor,
        style: cursorSettings.clickEffectStyle,
      });
    }

    if (activeTool === 'pointer' || activeTool === 'spotlight') {
      if (cursorSettings.autoZoomMode === 'click' || cursorSettings.autoZoomMode === 'smart') {
        const isCurrentlyZoomed = isClickZoomedRef.current || cameraRef.current.zoom > 1.15;
        if (isCurrentlyZoomed) {
          // Clicking while zoomed in smoothly zooms back out
          isClickZoomedRef.current = false;
          lastClickAtRef.current = 0;
          lastZoomOutAtRef.current = now;
          cameraRef.current.targetZoom = 1;
          cameraRef.current.targetX = 0.5;
          cameraRef.current.targetY = 0.5;
        } else {
          // First click smoothly zooms in on cursor
          isClickZoomedRef.current = true;
          lastClickAtRef.current = now;
          cameraRef.current.targetX = pt.x;
          cameraRef.current.targetY = pt.y;
          cameraRef.current.targetZoom = cursorSettings.zoomIntensity;
        }
      } else if (cursorSettings.autoZoomMode === 'follow') {
        cameraRef.current.targetX = pt.x;
        cameraRef.current.targetY = pt.y;
        cameraRef.current.targetZoom = cursorSettings.zoomIntensity;
      }
      return;
    }

    if (activeTool === 'laser') {
      laserPointsRef.current.push({ x: pt.x, y: pt.y, createdAt: now });
      return;
    }

    if (activeTool === 'eraser') {
      for (let i = annotations.length - 1; i >= 0; i--) {
        if (hitTestAnnotation(annotations[i], pt)) {
          onRemoveAnnotationAt(annotations[i].id);
          break;
        }
      }
      return;
    }

    if (activeTool === 'text') {
      const rect = canvas.getBoundingClientRect();
      setTextPrompt({
        screenX: e.clientX - rect.left,
        screenY: e.clientY - rect.top,
        worldPt: pt,
        value: '',
      });
      cur.isDown = false;
      return;
    }

    draftAnnotationRef.current = {
      id: makeId(),
      tool: activeTool,
      color: brushColor,
      strokeWidth,
      points: activeTool === 'pencil' || activeTool === 'highlighter' ? [pt] : [pt, pt],
    };
  };

  const handlePointerUp = () => {
    cursorRef.current.isDown = false;
    const draft = draftAnnotationRef.current;
    if (draft) {
      draftAnnotationRef.current = null;
      onAddAnnotation(draft);
    }
  };

  const handlePointerLeave = () => {
    cursorRef.current.inside = false;
    cursorRef.current.isDown = false;
    const draft = draftAnnotationRef.current;
    if (draft) {
      draftAnnotationRef.current = null;
      onAddAnnotation(draft);
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    if (cursorSettings.autoZoomMode !== 'off') return;
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.15 : -0.15;
    manualZoomRef.current = Math.max(1, Math.min(3, manualZoomRef.current + delta));
    cameraRef.current.targetZoom = manualZoomRef.current;
  };

  const handleCommitText = () => {
    if (!textPrompt) return;
    const trimmed = textPrompt.value.trim();
    if (trimmed) {
      onAddAnnotation({
        id: makeId(),
        tool: 'text',
        color: brushColor,
        strokeWidth,
        points: [textPrompt.worldPt],
        text: trimmed,
      });
    }
    setTextPrompt(null);
  };

  const handleResetZoom = () => {
    isClickZoomedRef.current = false;
    lastClickAtRef.current = 0;
    lastZoomOutAtRef.current = performance.now();
    manualZoomRef.current = 1;
    cameraRef.current.targetZoom = 1;
    cameraRef.current.targetX = 0.5;
    cameraRef.current.targetY = 0.5;
  };

  const cursorClass =
    activeTool === 'pointer'
      ? 'cursor-default'
      : activeTool === 'text'
      ? 'cursor-text'
      : activeTool === 'eraser'
      ? 'cursor-cell'
      : 'cursor-crosshair';

  const resSpec = RESOLUTIONS[captureSettings.resolution];
  const isRecording = recordingState === 'recording';
  const isPaused = recordingState === 'paused';

  return (
    <div className="flex min-w-0 flex-1 flex-col bg-slate-100 dark:bg-[#080B11]">
      {/* Compact Source Bar above Stage */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-2 text-xs dark:border-slate-800/80 dark:bg-[#0D121D]">
        <div className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
          <span className="font-medium text-slate-900 dark:text-slate-100">
            {hasLiveScreen ? 'Live Screen Feed' : 'Practice Preview Stage'}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">
            {resSpec.shortLabel} {captureSettings.fps} FPS
          </span>
          <span aria-hidden="true">·</span>
          <span>No time limit</span>
        </div>

        <div className="flex items-center gap-2">
          {hasLiveScreen ? (
            <button
              type="button"
              onClick={onStopScreenShare}
              className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <MonitorOff className="h-3.5 w-3.5" />
              Switch to Stage
            </button>
          ) : (
            <button
              type="button"
              onClick={onShareScreen}
              className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Monitor className="h-3.5 w-3.5" />
              Share Screen
            </button>
          )}

          <button
            type="button"
            onClick={onToggleWebcam}
            className={`inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 text-xs font-medium transition-colors ${
              hasWebcam && captureSettings.webcamOverlay
                ? 'border-red-500/40 bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300'
                : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            {hasWebcam && captureSettings.webcamOverlay ? (
              <Camera className="h-3.5 w-3.5" />
            ) : (
              <CameraOff className="h-3.5 w-3.5" />
            )}
            Webcam
          </button>
        </div>
      </div>

      {/* Main 16:9 Compositor Viewport */}
      <div className="flex flex-1 items-center justify-center p-3 sm:p-5">
        <div className="relative aspect-video w-full max-w-5xl overflow-hidden rounded-xl border border-slate-300/80 bg-slate-950 shadow-sm dark:border-slate-800">
          <canvas
            ref={canvasRef}
            onPointerMove={handlePointerMove}
            onPointerDown={handlePointerDown}
            onPointerUp={handlePointerUp}
            onPointerLeave={handlePointerLeave}
            onWheel={handleWheel}
            className={`h-full w-full touch-none select-none ${cursorClass}`}
          />

          {/* Inline Text Tool Input */}
          {textPrompt && (
            <div
              className="absolute z-20"
              style={{
                left: Math.min(textPrompt.screenX, 520),
                top: Math.max(8, textPrompt.screenY - 8),
              }}
            >
              <input
                type="text"
                autoFocus
                value={textPrompt.value}
                onChange={(e) => setTextPrompt({ ...textPrompt, value: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleCommitText();
                  if (e.key === 'Escape') setTextPrompt(null);
                }}
                onBlur={handleCommitText}
                placeholder="Type note & press Enter"
                className="rounded-md border border-red-500 bg-slate-950/90 px-2.5 py-1 text-sm font-semibold text-white outline-none placeholder:text-slate-400"
              />
            </div>
          )}

          {/* Countdown Overlay */}
          {recordingState === 'countdown' && countdownValue > 0 && (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs">
              <div className="flex h-28 w-28 items-center justify-center rounded-full border-2 border-white/80 bg-red-600/90 font-mono text-5xl font-bold text-white tabular-nums">
                {countdownValue}
              </div>
            </div>
          )}

          {/* Subtle Corner Zoom Readout only when zoomed in */}
          {zoomReadout > 1.04 && (
            <div className="pointer-events-none absolute right-3 top-3 rounded-md bg-slate-950/70 px-2 py-1 font-mono text-xs font-medium text-white tabular-nums backdrop-blur-xs">
              {zoomReadout.toFixed(2)}×
            </div>
          )}
        </div>
      </div>

      {/* Bottom Transport Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white px-4 py-3 dark:border-slate-800/80 dark:bg-[#0D121D]">
        <div className="flex items-center gap-3">
          {isRecording || isPaused ? (
            <>
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  isRecording ? 'bg-red-600 animate-pulse' : 'bg-amber-500'
                }`}
                aria-hidden="true"
              />
              <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                {formatDuration(elapsedSec)}
              </span>
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {isRecording ? 'Recording' : 'Paused'}
              </span>
            </>
          ) : (
            <span className="font-mono text-sm text-slate-500 tabular-nums dark:text-slate-400">
              00:00
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {isRecording || isPaused ? (
            <>
              {isRecording ? (
                <button
                  type="button"
                  onClick={onPauseRecording}
                  className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-slate-50 px-3.5 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
                >
                  <Pause className="h-4 w-4" />
                  Pause
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onResumeRecording}
                  className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-slate-50 px-3.5 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
                >
                  <Play className="h-4 w-4" />
                  Resume
                </button>
              )}
              <button
                type="button"
                onClick={onStopRecording}
                className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-red-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-red-700"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
                Stop & Save
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={recordingState === 'countdown' || recordingState === 'saving'}
              onClick={onStartRecording}
              className="inline-flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg bg-red-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-red-700 disabled:opacity-60"
            >
              <span className="h-2.5 w-2.5 rounded-full bg-white" aria-hidden="true" />
              {recordingState === 'countdown'
                ? `Starting in ${countdownValue}…`
                : recordingState === 'saving'
                ? 'Saving video…'
                : 'Start Recording'}
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400">
            <ZoomIn className="h-3.5 w-3.5" />
            <span className="font-mono tabular-nums">{zoomReadout.toFixed(2)}×</span>
          </div>
          <button
            type="button"
            onClick={handleResetZoom}
            title="Reset zoom to 1.0×"
            className="inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <RotateCcw className="h-3 w-3" />
            Reset
          </button>
          <button
            type="button"
            onClick={() => {
              const canvas = canvasRef.current;
              if (canvas && canvas.requestFullscreen) {
                void canvas.requestFullscreen().catch(() => {});
              }
            }}
            title="Fullscreen preview"
            aria-label="Fullscreen preview"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

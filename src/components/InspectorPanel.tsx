import { useState } from 'react';
import {
  Mic,
  MicOff,
  Monitor,
  MousePointerClick,
  SlidersHorizontal,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  ANNOTATION_COLORS,
  getBitrateBps,
  RESOLUTIONS,
  type AudioSettings,
  type AutoZoomMode,
  type BitratePreset,
  type CaptureSettings,
  type ClickEffectStyle,
  type CursorZoomSettings,
  type FrameRate,
  type NoiseCancellationStrength,
  type ResolutionKey,
} from '../types/recorder';

type InspectorTab = 'capture' | 'audio' | 'cursor';

interface InspectorPanelProps {
  captureSettings: CaptureSettings;
  onChangeCapture: (next: CaptureSettings) => void;
  audioSettings: AudioSettings;
  onChangeAudio: (next: AudioSettings) => void;
  cursorSettings: CursorZoomSettings;
  onChangeCursor: (next: CursorZoomSettings) => void;
  audioDevices: MediaDeviceInfo[];
  systemLevel: number;
  micLevel: number;
  hasSystemAudioTrack: boolean;
  micReady: boolean;
  onEnableMicPreview: () => void;
  isRecordingLocked: boolean;
}

function ToggleRow({
  label,
  description,
  checked,
  onChange,
  disabled,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <div className="text-sm font-medium text-slate-900 dark:text-slate-100">{label}</div>
        {description && (
          <div className="mt-0.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            {description}
          </div>
        )}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-red-500 ${
          checked ? 'bg-red-600' : 'bg-slate-300 dark:bg-slate-700'
        }`}
      >
        <span
          className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
            checked ? 'translate-x-4.5' : 'translate-x-1'
          }`}
        />
      </button>
    </div>
  );
}

function LevelMeter({ level, active }: { level: number; active: boolean }) {
  const pct = active ? Math.min(100, Math.round(level * 100)) : 0;
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
      <div
        className={`h-full rounded-full transition-all duration-75 ${
          pct > 82 ? 'bg-red-500' : pct > 55 ? 'bg-amber-500' : 'bg-emerald-500'
        }`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

export function InspectorPanel({
  captureSettings,
  onChangeCapture,
  audioSettings,
  onChangeAudio,
  cursorSettings,
  onChangeCursor,
  audioDevices,
  systemLevel,
  micLevel,
  hasSystemAudioTrack,
  micReady,
  onEnableMicPreview,
  isRecordingLocked,
}: InspectorPanelProps) {
  const [tab, setTab] = useState<InspectorTab>('cursor');

  const bitrateMbps = (getBitrateBps(captureSettings.resolution, captureSettings.bitratePreset) / 1_000_000).toFixed(1);

  return (
    <aside
      aria-label="Recording inspector"
      className="flex w-full shrink-0 flex-col border-t border-slate-200 bg-white dark:border-slate-800/80 dark:bg-[#0F141F] lg:w-80 lg:border-l lg:border-t-0"
    >
      {/* Segmented Tabs */}
      <div className="border-b border-slate-200 p-3 dark:border-slate-800/80">
        <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setTab('capture')}
            className={`inline-flex h-8 items-center justify-center gap-1.5 whitespace-nowrap rounded-md text-xs font-medium transition-colors ${
              tab === 'capture'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            <Monitor className="h-3.5 w-3.5" />
            Capture
          </button>
          <button
            type="button"
            onClick={() => setTab('audio')}
            className={`inline-flex h-8 items-center justify-center gap-1.5 whitespace-nowrap rounded-md text-xs font-medium transition-colors ${
              tab === 'audio'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Audio
          </button>
          <button
            type="button"
            onClick={() => setTab('cursor')}
            className={`inline-flex h-8 items-center justify-center gap-1.5 whitespace-nowrap rounded-md text-xs font-medium transition-colors ${
              tab === 'cursor'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            <MousePointerClick className="h-3.5 w-3.5" />
            Cursor
          </button>
        </div>
      </div>

      {/* Scrollable Inspector Body */}
      <div className="flex-1 space-y-6 overflow-y-auto p-4">
        {tab === 'capture' && (
          <>
            <section className="space-y-3">
              <h2 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Video Resolution
              </h2>
              <div className="grid grid-cols-2 gap-2">
                {(Object.keys(RESOLUTIONS) as ResolutionKey[]).map((key) => {
                  const spec = RESOLUTIONS[key];
                  const selected = captureSettings.resolution === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      disabled={isRecordingLocked}
                      onClick={() => onChangeCapture({ ...captureSettings, resolution: key })}
                      className={`rounded-lg border px-3 py-2 text-left transition-colors disabled:opacity-50 ${
                        selected
                          ? 'border-red-600 bg-red-50 text-red-700 dark:bg-red-950/35 dark:text-red-300'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-300 dark:hover:bg-slate-800'
                      }`}
                    >
                      <div className="font-mono text-sm font-semibold tabular-nums">
                        {spec.shortLabel}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                        {spec.width}×{spec.height}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            <div className="h-px bg-slate-200 dark:bg-slate-800/80" />

            <section className="space-y-3">
              <h2 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Frame Rate
              </h2>
              <div className="grid grid-cols-2 gap-2">
                {([30, 60] as FrameRate[]).map((fps) => {
                  const selected = captureSettings.fps === fps;
                  return (
                    <button
                      key={fps}
                      type="button"
                      disabled={isRecordingLocked}
                      onClick={() => onChangeCapture({ ...captureSettings, fps })}
                      className={`h-9 rounded-lg border font-mono text-sm font-medium tabular-nums transition-colors disabled:opacity-50 ${
                        selected
                          ? 'border-red-600 bg-red-50 text-red-700 dark:bg-red-950/35 dark:text-red-300'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-300 dark:hover:bg-slate-800'
                      }`}
                    >
                      {fps} FPS
                    </button>
                  );
                })}
              </div>
            </section>

            <div className="h-px bg-slate-200 dark:bg-slate-800/80" />

            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Quality Profile
                </h2>
                <span className="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                  {bitrateMbps} Mbps
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(['standard', 'high', 'studio'] as BitratePreset[]).map((preset) => {
                  const selected = captureSettings.bitratePreset === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      disabled={isRecordingLocked}
                      onClick={() => onChangeCapture({ ...captureSettings, bitratePreset: preset })}
                      className={`h-8 rounded-lg border text-xs font-medium capitalize transition-colors disabled:opacity-50 ${
                        selected
                          ? 'border-red-600 bg-red-50 text-red-700 dark:bg-red-950/35 dark:text-red-300'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-300 dark:hover:bg-slate-800'
                      }`}
                    >
                      {preset}
                    </button>
                  );
                })}
              </div>
            </section>

            <div className="h-px bg-slate-200 dark:bg-slate-800/80" />

            <section className="space-y-3">
              <h2 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Start Countdown
              </h2>
              <div className="grid grid-cols-3 gap-1.5">
                {([0, 3, 5] as const).map((sec) => {
                  const selected = captureSettings.countdownSeconds === sec;
                  return (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => onChangeCapture({ ...captureSettings, countdownSeconds: sec })}
                      className={`h-8 rounded-lg border font-mono text-xs font-medium tabular-nums transition-colors ${
                        selected
                          ? 'border-red-600 bg-red-50 text-red-700 dark:bg-red-950/35 dark:text-red-300'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-300 dark:hover:bg-slate-800'
                      }`}
                    >
                      {sec === 0 ? 'Off' : `${sec}s`}
                    </button>
                  );
                })}
              </div>
            </section>

            <div className="h-px bg-slate-200 dark:bg-slate-800/80" />

            <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              All tools and 4K recording are free with no time limit. Recordings save directly to your browser library for instant replay and download.
            </p>
          </>
        )}

        {tab === 'audio' && (
          <>
            {/* Screen / System Voice */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {audioSettings.systemAudioEnabled ? (
                    <Volume2 className="h-4 w-4 text-slate-500 dark:text-slate-400" />
                  ) : (
                    <VolumeX className="h-4 w-4 text-slate-400" />
                  )}
                  Screen Audio
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={audioSettings.systemAudioEnabled}
                  onClick={() =>
                    onChangeAudio({
                      ...audioSettings,
                      systemAudioEnabled: !audioSettings.systemAudioEnabled,
                    })
                  }
                  className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                    audioSettings.systemAudioEnabled ? 'bg-red-600' : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                      audioSettings.systemAudioEnabled ? 'translate-x-4.5' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>{hasSystemAudioTrack ? 'System voice active' : 'Share a tab or screen with audio'}</span>
                  <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {Math.round(audioSettings.systemVolume * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1.5}
                  step={0.05}
                  value={audioSettings.systemVolume}
                  disabled={!audioSettings.systemAudioEnabled}
                  onChange={(e) =>
                    onChangeAudio({ ...audioSettings, systemVolume: Number(e.target.value) })
                  }
                  className="studio-slider w-full disabled:opacity-40"
                />
                <LevelMeter
                  level={systemLevel}
                  active={audioSettings.systemAudioEnabled && hasSystemAudioTrack}
                />
              </div>
            </section>

            <div className="h-px bg-slate-200 dark:bg-slate-800/80" />

            {/* Microphone */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {audioSettings.micEnabled ? (
                    <Mic className="h-4 w-4 text-slate-500 dark:text-slate-400" />
                  ) : (
                    <MicOff className="h-4 w-4 text-slate-400" />
                  )}
                  Microphone
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={audioSettings.micEnabled}
                  onClick={() =>
                    onChangeAudio({
                      ...audioSettings,
                      micEnabled: !audioSettings.micEnabled,
                    })
                  }
                  className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                    audioSettings.micEnabled ? 'bg-red-600' : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                      audioSettings.micEnabled ? 'translate-x-4.5' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              {audioDevices.length > 0 && (
                <select
                  aria-label="Microphone device"
                  value={audioSettings.selectedMicId}
                  onChange={(e) =>
                    onChangeAudio({ ...audioSettings, selectedMicId: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-800 outline-none focus:border-red-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  <option value="">Default Microphone</option>
                  {audioDevices.map((dev, idx) => (
                    <option key={dev.deviceId || idx} value={dev.deviceId}>
                      {dev.label || `Microphone ${idx + 1}`}
                    </option>
                  ))}
                </select>
              )}

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>{micReady ? 'Input level live' : 'Click to test mic'}</span>
                  <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {Math.round(audioSettings.micVolume * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1.5}
                  step={0.05}
                  value={audioSettings.micVolume}
                  disabled={!audioSettings.micEnabled}
                  onChange={(e) =>
                    onChangeAudio({ ...audioSettings, micVolume: Number(e.target.value) })
                  }
                  className="studio-slider w-full disabled:opacity-40"
                />
                <LevelMeter level={micLevel} active={audioSettings.micEnabled && micReady} />
              </div>

              {audioSettings.micEnabled && !micReady && (
                <button
                  type="button"
                  onClick={onEnableMicPreview}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  Test Microphone & Level Meter
                </button>
              )}
            </section>

            <div className="h-px bg-slate-200 dark:bg-slate-800/80" />

            {/* Noise Cancellation DSP */}
            <section className="space-y-4">
              <ToggleRow
                label="Noise Cancellation"
                description="High-pass, low-pass, and compressor cleanup remove fan hum and background hiss."
                checked={audioSettings.noiseCancellation}
                onChange={(checked) =>
                  onChangeAudio({ ...audioSettings, noiseCancellation: checked })
                }
              />

              {audioSettings.noiseCancellation && (
                <div className="grid grid-cols-3 gap-1.5">
                  {(['light', 'balanced', 'studio'] as NoiseCancellationStrength[]).map((level) => {
                    const selected = audioSettings.noiseStrength === level;
                    return (
                      <button
                        key={level}
                        type="button"
                        onClick={() => onChangeAudio({ ...audioSettings, noiseStrength: level })}
                        className={`h-8 rounded-lg border text-xs font-medium capitalize transition-colors ${
                          selected
                            ? 'border-red-600 bg-red-50 text-red-700 dark:bg-red-950/35 dark:text-red-300'
                            : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-300 dark:hover:bg-slate-800'
                        }`}
                      >
                        {level}
                      </button>
                    );
                  })}
                </div>
              )}

              <ToggleRow
                label="Echo Cancellation"
                checked={audioSettings.echoCancellation}
                onChange={(checked) =>
                  onChangeAudio({ ...audioSettings, echoCancellation: checked })
                }
              />

              <ToggleRow
                label="Auto Gain Control"
                checked={audioSettings.autoGainControl}
                onChange={(checked) =>
                  onChangeAudio({ ...audioSettings, autoGainControl: checked })
                }
              />
            </section>
          </>
        )}

        {tab === 'cursor' && (
          <>
            {/* Auto Zoom */}
            <section className="space-y-3">
              <h2 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Auto Zoom Mode
              </h2>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { id: 'smart', label: 'Smart Auto' },
                    { id: 'click', label: 'Click In / Out' },
                    { id: 'follow', label: 'Follow Cursor' },
                    { id: 'off', label: 'Manual / Off' },
                  ] as { id: AutoZoomMode; label: string }[]
                ).map((mode) => {
                  const selected = cursorSettings.autoZoomMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => onChangeCursor({ ...cursorSettings, autoZoomMode: mode.id })}
                      className={`h-8 whitespace-nowrap rounded-lg border px-2 text-xs font-medium transition-colors ${
                        selected
                          ? 'border-red-600 bg-red-50 text-red-700 dark:bg-red-950/35 dark:text-red-300'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-300 dark:hover:bg-slate-800'
                      }`}
                    >
                      {mode.label}
                    </button>
                  );
                })}
              </div>

              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                  <span>Zoom Intensity</span>
                  <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {cursorSettings.zoomIntensity.toFixed(2)}×
                  </span>
                </div>
                <input
                  type="range"
                  min={1.2}
                  max={3.0}
                  step={0.05}
                  value={cursorSettings.zoomIntensity}
                  onChange={(e) =>
                    onChangeCursor({ ...cursorSettings, zoomIntensity: Number(e.target.value) })
                  }
                  className="studio-slider w-full"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                  <span>Transition Smoothness</span>
                  <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {cursorSettings.smoothness < 0.08
                      ? 'Cinema'
                      : cursorSettings.smoothness > 0.17
                      ? 'Snappy'
                      : 'Smooth'}
                  </span>
                </div>
                <input
                  type="range"
                  min={0.04}
                  max={0.28}
                  step={0.01}
                  value={cursorSettings.smoothness}
                  onChange={(e) =>
                    onChangeCursor({ ...cursorSettings, smoothness: Number(e.target.value) })
                  }
                  className="studio-slider w-full"
                />
              </div>

              {cursorSettings.autoZoomMode === 'smart' && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                    <span>Hold Before Zoom Out</span>
                    <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                      {(cursorSettings.holdDurationMs / 1000).toFixed(1)}s
                    </span>
                  </div>
                  <input
                    type="range"
                    min={800}
                    max={5000}
                    step={200}
                    value={cursorSettings.holdDurationMs}
                    onChange={(e) =>
                      onChangeCursor({ ...cursorSettings, holdDurationMs: Number(e.target.value) })
                    }
                    className="studio-slider w-full"
                  />
                </div>
              )}

              {cursorSettings.autoZoomMode === 'click' && (
                <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  First click zooms smoothly into the cursor. Next click zooms smoothly back out.
                </p>
              )}
            </section>

            <div className="h-px bg-slate-200 dark:bg-slate-800/80" />

            {/* Cursor Animations & Click Highlight */}
            <section className="space-y-4">
              <ToggleRow
                label="Cursor Highlight Ring"
                checked={cursorSettings.cursorHaloEnabled}
                onChange={(checked) =>
                  onChangeCursor({ ...cursorSettings, cursorHaloEnabled: checked })
                }
              />

              <ToggleRow
                label="Direction Trail & Arrow"
                description="Shows smooth motion tail on the side the cursor moves."
                checked={cursorSettings.directionIndicator}
                onChange={(checked) =>
                  onChangeCursor({ ...cursorSettings, directionIndicator: checked })
                }
              />

              <ToggleRow
                label="Click Ripple Effect"
                checked={cursorSettings.clickEffectEnabled}
                onChange={(checked) =>
                  onChangeCursor({ ...cursorSettings, clickEffectEnabled: checked })
                }
              />

              {cursorSettings.clickEffectEnabled && (
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      { id: 'ripple', label: 'Ripple' },
                      { id: 'pulse', label: 'Pulse' },
                      { id: 'burst', label: 'Burst' },
                      { id: 'spotlight', label: 'Spotlight Ring' },
                    ] as { id: ClickEffectStyle; label: string }[]
                  ).map((st) => {
                    const selected = cursorSettings.clickEffectStyle === st.id;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => onChangeCursor({ ...cursorSettings, clickEffectStyle: st.id })}
                        className={`h-8 whitespace-nowrap rounded-lg border px-2 text-xs font-medium transition-colors ${
                          selected
                            ? 'border-red-600 bg-red-50 text-red-700 dark:bg-red-950/35 dark:text-red-300'
                            : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-300 dark:hover:bg-slate-800'
                        }`}
                      >
                        {st.label}
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                  <span>Highlight Size</span>
                  <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {cursorSettings.cursorSize}px
                  </span>
                </div>
                <input
                  type="range"
                  min={14}
                  max={42}
                  step={1}
                  value={cursorSettings.cursorSize}
                  onChange={(e) =>
                    onChangeCursor({ ...cursorSettings, cursorSize: Number(e.target.value) })
                  }
                  className="studio-slider w-full"
                />
              </div>

              <div className="space-y-2">
                <span className="block text-xs text-slate-600 dark:text-slate-400">
                  Highlight Color
                </span>
                <div className="flex flex-wrap gap-2">
                  {ANNOTATION_COLORS.slice(0, 6).map((c) => {
                    const selected =
                      c.value.toLowerCase() === cursorSettings.cursorColor.toLowerCase();
                    return (
                      <button
                        key={c.value}
                        type="button"
                        aria-label={c.name}
                        title={c.name}
                        onClick={() => onChangeCursor({ ...cursorSettings, cursorColor: c.value })}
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
              </div>
            </section>
          </>
        )}
      </div>
    </aside>
  );
}

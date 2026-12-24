export type ThemeMode = 'dark' | 'light';

export type AppView = 'studio' | 'library';

export type RecordingState = 'idle' | 'countdown' | 'recording' | 'paused' | 'saving';

export type ResolutionKey = '720p' | '1080p' | '1440p' | '4k';

export type FrameRate = 30 | 60;

export type BitratePreset = 'standard' | 'high' | 'studio';

export type NoiseCancellationStrength = 'light' | 'balanced' | 'studio';

export type AutoZoomMode = 'smart' | 'click' | 'follow' | 'off';

export type ClickEffectStyle = 'ripple' | 'pulse' | 'burst' | 'spotlight';

export type AnnotationTool =
  | 'pointer'
  | 'pencil'
  | 'highlighter'
  | 'rect'
  | 'circle'
  | 'arrow'
  | 'line'
  | 'text'
  | 'laser'
  | 'spotlight'
  | 'eraser';

export type CaptureSourceMode = 'screen' | 'stage';

export interface ResolutionSpec {
  key: ResolutionKey;
  label: string;
  shortLabel: string;
  width: number;
  height: number;
  recommendedBitrate: number;
}

export const RESOLUTIONS: Record<ResolutionKey, ResolutionSpec> = {
  '720p': {
    key: '720p',
    label: '720p HD (1280×720)',
    shortLabel: '720p',
    width: 1280,
    height: 720,
    recommendedBitrate: 6_000_000,
  },
  '1080p': {
    key: '1080p',
    label: '1080p Full HD (1920×1080)',
    shortLabel: '1080p',
    width: 1920,
    height: 1080,
    recommendedBitrate: 12_000_000,
  },
  '1440p': {
    key: '1440p',
    label: '1440p QHD (2560×1440)',
    shortLabel: '1440p',
    width: 2560,
    height: 1440,
    recommendedBitrate: 22_000_000,
  },
  '4k': {
    key: '4k',
    label: '4K UHD (3840×2160)',
    shortLabel: '4K',
    width: 3840,
    height: 2160,
    recommendedBitrate: 40_000_000,
  },
};

export interface CaptureSettings {
  resolution: ResolutionKey;
  fps: FrameRate;
  bitratePreset: BitratePreset;
  countdownSeconds: 0 | 3 | 5;
  webcamOverlay: boolean;
  sourceMode: CaptureSourceMode;
}

export interface AudioSettings {
  systemAudioEnabled: boolean;
  systemVolume: number; // 0 to 1.5
  micEnabled: boolean;
  micVolume: number; // 0 to 1.5
  selectedMicId: string;
  noiseCancellation: boolean;
  noiseStrength: NoiseCancellationStrength;
  echoCancellation: boolean;
  autoGainControl: boolean;
}

export interface CursorZoomSettings {
  autoZoomMode: AutoZoomMode;
  zoomIntensity: number; // 1.2 to 3.0
  smoothness: number; // 0.04 to 0.28
  holdDurationMs: number; // 800 to 5000
  cursorHaloEnabled: boolean;
  cursorColor: string;
  cursorSize: number; // 14 to 42
  clickEffectEnabled: boolean;
  clickEffectStyle: ClickEffectStyle;
  directionIndicator: boolean;
  spotlightDimOpacity: number; // 0.3 to 0.8
}

export interface Point {
  x: number; // normalized 0..1 inside stage
  y: number; // normalized 0..1 inside stage
}

export interface AnnotationItem {
  id: string;
  tool: Exclude<AnnotationTool, 'pointer' | 'eraser' | 'laser' | 'spotlight'>;
  color: string;
  strokeWidth: number;
  points: Point[]; // for pencil/highlighter: all points; for shapes: [start, end]; for text: [pos]
  text?: string;
}

export interface LaserPoint {
  x: number;
  y: number;
  createdAt: number;
}

export interface ClickRipple {
  id: number;
  x: number;
  y: number;
  createdAt: number;
  color: string;
  style: ClickEffectStyle;
}

export interface SavedRecording {
  id: string;
  title: string;
  createdAt: number;
  durationSec: number;
  sizeBytes: number;
  mimeType: string;
  resolution: ResolutionKey;
  fps: FrameRate;
  hasSystemAudio: boolean;
  hasMicAudio: boolean;
  noiseCancellation: boolean;
  thumbnailDataUrl: string;
}

export const ANNOTATION_COLORS = [
  { name: 'Crimson', value: '#EF4444' },
  { name: 'Amber', value: '#F59E0B' },
  { name: 'Emerald', value: '#10B981' },
  { name: 'Sky', value: '#0EA5E9' },
  { name: 'Violet', value: '#8B5CF6' },
  { name: 'White', value: '#FFFFFF' },
  { name: 'Ink', value: '#0F172A' },
];

export const DEFAULT_CAPTURE_SETTINGS: CaptureSettings = {
  resolution: '4k',
  fps: 60,
  bitratePreset: 'studio',
  countdownSeconds: 3,
  webcamOverlay: false,
  sourceMode: 'stage',
};

export const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  systemAudioEnabled: true,
  systemVolume: 1.0,
  micEnabled: true,
  micVolume: 1.0,
  selectedMicId: '',
  noiseCancellation: true,
  noiseStrength: 'balanced',
  echoCancellation: true,
  autoGainControl: true,
};

export const DEFAULT_CURSOR_ZOOM_SETTINGS: CursorZoomSettings = {
  autoZoomMode: 'smart',
  zoomIntensity: 1.65,
  smoothness: 0.11,
  holdDurationMs: 2200,
  cursorHaloEnabled: true,
  cursorColor: '#EF4444',
  cursorSize: 22,
  clickEffectEnabled: true,
  clickEffectStyle: 'ripple',
  directionIndicator: true,
  spotlightDimOpacity: 0.58,
};

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (n: number) => n.toString().padStart(2, '0');
  if (hrs > 0) {
    return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
  }
  return `${pad(mins)}:${pad(secs)}`;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb.toFixed(1)} MB`;
  return `${(mb / 1024).toFixed(2)} GB`;
}

export function getBitrateBps(resolution: ResolutionKey, preset: BitratePreset): number {
  const base = RESOLUTIONS[resolution].recommendedBitrate;
  if (preset === 'standard') return Math.round(base * 0.65);
  if (preset === 'high') return Math.round(base * 1.0);
  return Math.round(base * 1.25);
}

export function selectBestMimeType(): string {
  const candidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm;codecs=av1,opus',
    'video/mp4;codecs=avc1,mp4a.40.2',
    'video/webm',
    'video/mp4',
  ];
  if (typeof MediaRecorder === 'undefined') return 'video/webm';
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return 'video/webm';
}

import type {
  AnnotationItem,
  AnnotationTool,
  ClickRipple,
  CursorZoomSettings,
  LaserPoint,
  Point,
  ThemeMode,
} from '../types/recorder';

export interface CameraState {
  zoom: number;
  targetZoom: number;
  focusX: number; // 0..1
  focusY: number; // 0..1
  targetX: number;
  targetY: number;
}

export interface CursorRenderState {
  x: number; // normalized 0..1
  y: number; // normalized 0..1
  vx: number;
  vy: number;
  inside: boolean;
  isDown: boolean;
}

export interface RenderFrameParams {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  now: number;
  theme: ThemeMode;
  videoEl: HTMLVideoElement | null;
  hasLiveVideo: boolean;
  webcamEl: HTMLVideoElement | null;
  webcamEnabled: boolean;
  camera: CameraState;
  cursor: CursorRenderState;
  cursorSettings: CursorZoomSettings;
  annotations: AnnotationItem[];
  draftAnnotation: AnnotationItem | null;
  activeTool: AnnotationTool;
  laserPoints: LaserPoint[];
  ripples: ClickRipple[];
  trailPoints: { x: number; y: number; createdAt: number }[];
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawPracticeStage(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  theme: ThemeMode,
  cursor: CursorRenderState,
  now: number,
) {
  const isDark = theme === 'dark';

  // Crisp studio backdrop
  const bg = ctx.createLinearGradient(0, 0, w, h);
  if (isDark) {
    bg.addColorStop(0, '#0F172A');
    bg.addColorStop(0.55, '#111827');
    bg.addColorStop(1, '#090D16');
  } else {
    bg.addColorStop(0, '#F1F5F9');
    bg.addColorStop(0.55, '#E2E8F0');
    bg.addColorStop(1, '#F8FAFC');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle architectural dot grid
  const step = Math.max(28, Math.round(w / 42));
  ctx.fillStyle = isDark ? 'rgba(148, 163, 184, 0.14)' : 'rgba(51, 65, 85, 0.12)';
  for (let gx = step; gx < w; gx += step) {
    for (let gy = step; gy < h; gy += step) {
      ctx.beginPath();
      ctx.arc(gx, gy, Math.max(1, w / 1100), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Mock desktop studio window inside stage for intuitive zoom & annotation testing
  const padX = w * 0.08;
  const padY = h * 0.095;
  const winW = w - padX * 2;
  const winH = h - padY * 2;
  const radius = Math.max(10, w * 0.014);

  ctx.save();
  ctx.shadowColor = isDark ? 'rgba(0,0,0,0.45)' : 'rgba(15,23,42,0.14)';
  ctx.shadowBlur = Math.max(18, w * 0.03);
  ctx.shadowOffsetY = Math.max(8, h * 0.018);
  drawRoundedRect(ctx, padX, padY, winW, winH, radius);
  ctx.fillStyle = isDark ? '#151B28' : '#FFFFFF';
  ctx.fill();
  ctx.restore();

  drawRoundedRect(ctx, padX, padY, winW, winH, radius);
  ctx.strokeStyle = isDark ? 'rgba(148, 163, 184, 0.2)' : 'rgba(15, 23, 42, 0.12)';
  ctx.lineWidth = Math.max(1, w / 960);
  ctx.stroke();

  // Window header bar
  const headerH = winH * 0.095;
  ctx.save();
  drawRoundedRect(ctx, padX, padY, winW, winH, radius);
  ctx.clip();

  ctx.fillStyle = isDark ? '#1B2333' : '#F8FAFC';
  ctx.fillRect(padX, padY, winW, headerH);
  ctx.fillStyle = isDark ? 'rgba(148, 163, 184, 0.14)' : 'rgba(15, 23, 42, 0.08)';
  ctx.fillRect(padX, padY + headerH, winW, Math.max(1, w / 1000));

  // Window traffic dots (standard OS chrome)
  const dotR = Math.max(3.5, w * 0.0045);
  const dotY = padY + headerH / 2;
  const colors = ['#EF4444', '#F59E0B', '#22C55E'];
  colors.forEach((c, idx) => {
    ctx.beginPath();
    ctx.arc(padX + winW * 0.032 + idx * dotR * 3.1, dotY, dotR, 0, Math.PI * 2);
    ctx.fillStyle = c;
    ctx.fill();
  });

  // Window URL bar / title
  const fontBase = Math.max(11, Math.round(w * 0.0135));
  ctx.fillStyle = isDark ? '#94A3B8' : '#64748B';
  ctx.font = `500 ${fontBase}px "Plus Jakarta Sans", sans-serif`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillText(
    'Practice Canvas — Move, Click to Auto-Zoom, or Draw Annotations',
    padX + winW / 2,
    dotY,
  );

  // Content area inside mock window
  const contentX = padX + winW * 0.045;
  const contentY = padY + headerH + winH * 0.065;
  const contentW = winW * 0.91;

  // Title block
  ctx.textAlign = 'left';
  ctx.fillStyle = isDark ? '#F8FAFC' : '#0F172A';
  ctx.font = `700 ${Math.round(w * 0.025)}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillText('Interactive Studio Preview', contentX, contentY + h * 0.018);

  ctx.fillStyle = isDark ? '#94A3B8' : '#475569';
  ctx.font = `400 ${Math.round(w * 0.0135)}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillText(
    'Click any card below to test cursor ripple highlights and smooth zoom transitions. Choose Share Screen when ready.',
    contentX,
    contentY + h * 0.065,
  );

  // 3 Interactive target cards
  const cardGap = contentW * 0.03;
  const cardW = (contentW - cardGap * 2) / 3;
  const cardY = contentY + h * 0.115;
  const cardH = winH * 0.43;

  const cards = [
    {
      title: 'Click Auto-Zoom',
      subtitle: 'Click anywhere on this card to inspect smooth spring camera zoom around your cursor.',
      accent: '#EF4444',
      metric: '1.2× – 3.0×',
    },
    {
      title: 'Live Annotations',
      subtitle: 'Pick Pencil, Box, Circle, Arrow, Highlighter, or Text from the left toolbar to draw right on video.',
      accent: '#0EA5E9',
      metric: '10 Free Tools',
    },
    {
      title: 'Studio Noise Filter',
      subtitle: 'System audio and microphone mix together with real-time high-pass, low-pass, and compressor cleanup.',
      accent: '#10B981',
      metric: '4K · 60 FPS',
    },
  ];

  cards.forEach((card, i) => {
    const cx = contentX + i * (cardW + cardGap);
    const hovered =
      cursor.inside &&
      cursor.x * w >= cx &&
      cursor.x * w <= cx + cardW &&
      cursor.y * h >= cardY &&
      cursor.y * h <= cardY + cardH;

    drawRoundedRect(ctx, cx, cardY, cardW, cardH, Math.max(8, w * 0.01));
    ctx.fillStyle = hovered
      ? isDark
        ? '#222C40'
        : '#F1F5F9'
      : isDark
      ? '#1B2333'
      : '#F8FAFC';
    ctx.fill();
    ctx.strokeStyle = hovered
      ? card.accent
      : isDark
      ? 'rgba(148, 163, 184, 0.18)'
      : 'rgba(15, 23, 42, 0.1)';
    ctx.lineWidth = Math.max(1, hovered ? w / 520 : w / 1050);
    ctx.stroke();

    // Accent bar (small horizontal indicator)
    drawRoundedRect(ctx, cx + cardW * 0.1, cardY + cardH * 0.12, cardW * 0.18, Math.max(3, h * 0.006), 3);
    ctx.fillStyle = card.accent;
    ctx.fill();

    ctx.fillStyle = isDark ? '#F1F5F9' : '#0F172A';
    ctx.font = `600 ${Math.round(w * 0.016)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(card.title, cx + cardW * 0.1, cardY + cardH * 0.28);

    // Wrap subtitle
    ctx.fillStyle = isDark ? '#94A3B8' : '#475569';
    ctx.font = `400 ${Math.round(w * 0.0115)}px "Plus Jakarta Sans", sans-serif`;
    wrapText(ctx, card.subtitle, cx + cardW * 0.1, cardY + cardH * 0.43, cardW * 0.8, h * 0.032);

    ctx.fillStyle = card.accent;
    ctx.font = `600 ${Math.round(w * 0.0125)}px "JetBrains Mono", monospace`;
    ctx.fillText(card.metric, cx + cardW * 0.1, cardY + cardH * 0.84);
  });

  // Subtle animated waveform bar strip at bottom of mock window
  const waveY = cardY + cardH + winH * 0.085;
  const barCount = 46;
  const barW = contentW / (barCount * 1.65);
  const barGap = (contentW - barCount * barW) / (barCount - 1);
  for (let b = 0; b < barCount; b++) {
    const phase = now * 0.0028 + b * 0.32;
    const amp = 0.22 + 0.78 * Math.abs(Math.sin(phase) * Math.cos(phase * 0.47));
    const bh = Math.max(4, winH * 0.09 * amp);
    const bx = contentX + b * (barW + barGap);
    drawRoundedRect(ctx, bx, waveY + (winH * 0.09 - bh) / 2, barW, bh, 3);
    ctx.fillStyle = isDark ? 'rgba(239, 68, 68, 0.48)' : 'rgba(220, 38, 38, 0.38)';
    ctx.fill();
  }

  ctx.restore();
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
) {
  const words = text.split(' ');
  let line = '';
  let cy = y;
  for (let n = 0; n < words.length; n++) {
    const testLine = line + words[n] + ' ';
    const metrics = ctx.measureText(testLine);
    if (metrics.width > maxWidth && n > 0) {
      ctx.fillText(line.trim(), x, cy);
      line = words[n] + ' ';
      cy += lineHeight;
    } else {
      line = testLine;
    }
  }
  ctx.fillText(line.trim(), x, cy);
}

function drawAnnotation(
  ctx: CanvasRenderingContext2D,
  item: AnnotationItem,
  w: number,
  h: number,
) {
  const scaleFactor = w / 1280;
  const lineWidth = Math.max(1.5, item.strokeWidth * scaleFactor);

  ctx.save();
  ctx.strokeStyle = item.color;
  ctx.fillStyle = item.color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (item.tool === 'pencil' || item.tool === 'highlighter') {
    if (item.points.length < 2) {
      if (item.points.length === 1) {
        const p = item.points[0];
        ctx.beginPath();
        ctx.arc(p.x * w, p.y * h, lineWidth * (item.tool === 'highlighter' ? 1.8 : 0.6), 0, Math.PI * 2);
        ctx.globalAlpha = item.tool === 'highlighter' ? 0.34 : 1;
        ctx.fill();
      }
      ctx.restore();
      return;
    }
    ctx.globalAlpha = item.tool === 'highlighter' ? 0.34 : 1;
    ctx.lineWidth = item.tool === 'highlighter' ? lineWidth * 3.8 : lineWidth;
    ctx.beginPath();
    ctx.moveTo(item.points[0].x * w, item.points[0].y * h);
    for (let i = 1; i < item.points.length - 1; i++) {
      const midX = ((item.points[i].x + item.points[i + 1].x) / 2) * w;
      const midY = ((item.points[i].y + item.points[i + 1].y) / 2) * h;
      ctx.quadraticCurveTo(item.points[i].x * w, item.points[i].y * h, midX, midY);
    }
    const last = item.points[item.points.length - 1];
    ctx.lineTo(last.x * w, last.y * h);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (item.tool === 'rect' && item.points.length >= 2) {
    const [a, b] = item.points;
    const x = Math.min(a.x, b.x) * w;
    const y = Math.min(a.y, b.y) * h;
    const rw = Math.abs(b.x - a.x) * w;
    const rh = Math.abs(b.y - a.y) * h;
    ctx.lineWidth = lineWidth;
    drawRoundedRect(ctx, x, y, rw, rh, Math.max(2, 6 * scaleFactor));
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (item.tool === 'circle' && item.points.length >= 2) {
    const [a, b] = item.points;
    const cx = ((a.x + b.x) / 2) * w;
    const cy = ((a.y + b.y) / 2) * h;
    const rx = Math.abs((b.x - a.x) * w) / 2;
    const ry = Math.abs((b.y - a.y) * h) / 2;
    ctx.lineWidth = lineWidth;
    ctx.beginPath();
    ctx.ellipse(cx, cy, Math.max(1, rx), Math.max(1, ry), 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (item.tool === 'line' && item.points.length >= 2) {
    const [a, b] = item.points;
    ctx.lineWidth = lineWidth;
    ctx.beginPath();
    ctx.moveTo(a.x * w, a.y * h);
    ctx.lineTo(b.x * w, b.y * h);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (item.tool === 'arrow' && item.points.length >= 2) {
    const [a, b] = item.points;
    const x1 = a.x * w;
    const y1 = a.y * h;
    const x2 = b.x * w;
    const y2 = b.y * h;
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const headLen = Math.max(10, lineWidth * 4.2);

    ctx.lineWidth = lineWidth;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - headLen * Math.cos(angle - Math.PI / 6), y2 - headLen * Math.sin(angle - Math.PI / 6));
    ctx.lineTo(x2 - headLen * Math.cos(angle + Math.PI / 6), y2 - headLen * Math.sin(angle + Math.PI / 6));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    return;
  }

  if (item.tool === 'text' && item.points.length >= 1 && item.text) {
    const p = item.points[0];
    const fontSize = Math.max(16, (14 + item.strokeWidth * 3.2) * scaleFactor);
    ctx.font = `700 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
    ctx.textBaseline = 'top';

    // Subtle readability shadow
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 6 * scaleFactor;
    ctx.shadowOffsetY = 2 * scaleFactor;
    ctx.fillText(item.text, p.x * w, p.y * h);
    ctx.restore();
    return;
  }

  ctx.restore();
}

function drawClickRipples(
  ctx: CanvasRenderingContext2D,
  ripples: ClickRipple[],
  w: number,
  h: number,
  now: number,
) {
  const scaleFactor = w / 1280;
  for (const ripple of ripples) {
    const age = now - ripple.createdAt;
    const duration = ripple.style === 'pulse' ? 750 : 620;
    if (age < 0 || age > duration) continue;

    const t = age / duration;
    const ease = 1 - Math.pow(1 - t, 3);
    const rx = ripple.x * w;
    const ry = ripple.y * h;

    ctx.save();
    if (ripple.style === 'ripple') {
      const r1 = (12 + ease * 46) * scaleFactor;
      const r2 = (4 + ease * 26) * scaleFactor;
      ctx.strokeStyle = ripple.color;
      ctx.globalAlpha = (1 - t) * 0.92;
      ctx.lineWidth = Math.max(1.5, (3.2 * (1 - t * 0.5)) * scaleFactor);
      ctx.beginPath();
      ctx.arc(rx, ry, r1, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = (1 - t) * 0.5;
      ctx.beginPath();
      ctx.arc(rx, ry, r2, 0, Math.PI * 2);
      ctx.fillStyle = ripple.color;
      ctx.fill();
    } else if (ripple.style === 'pulse') {
      const r = (10 + Math.sin(t * Math.PI) * 34) * scaleFactor;
      ctx.fillStyle = ripple.color;
      ctx.globalAlpha = (1 - t) * 0.42;
      ctx.beginPath();
      ctx.arc(rx, ry, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = ripple.color;
      ctx.globalAlpha = (1 - t) * 0.95;
      ctx.lineWidth = 2.5 * scaleFactor;
      ctx.stroke();
    } else if (ripple.style === 'burst') {
      const spokes = 8;
      ctx.strokeStyle = ripple.color;
      ctx.lineWidth = Math.max(1.5, 2.6 * scaleFactor);
      ctx.lineCap = 'round';
      ctx.globalAlpha = 1 - t;
      for (let i = 0; i < spokes; i++) {
        const ang = (i / spokes) * Math.PI * 2;
        const inner = (8 + ease * 14) * scaleFactor;
        const outer = (16 + ease * 36) * scaleFactor;
        ctx.beginPath();
        ctx.moveTo(rx + Math.cos(ang) * inner, ry + Math.sin(ang) * inner);
        ctx.lineTo(rx + Math.cos(ang) * outer, ry + Math.sin(ang) * outer);
        ctx.stroke();
      }
    } else if (ripple.style === 'spotlight') {
      const r = (24 + ease * 34) * scaleFactor;
      ctx.strokeStyle = '#FFFFFF';
      ctx.globalAlpha = (1 - t) * 0.95;
      ctx.lineWidth = 3 * scaleFactor;
      ctx.beginPath();
      ctx.arc(rx, ry, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = ripple.color;
      ctx.globalAlpha = (1 - t) * 0.75;
      ctx.lineWidth = 2 * scaleFactor;
      ctx.beginPath();
      ctx.arc(rx, ry, r + 6 * scaleFactor, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawCursorAnimation(
  ctx: CanvasRenderingContext2D,
  cursor: CursorRenderState,
  trailPoints: { x: number; y: number; createdAt: number }[],
  settings: CursorZoomSettings,
  w: number,
  h: number,
  now: number,
) {
  if (!cursor.inside) return;
  const scaleFactor = w / 1280;
  const cx = cursor.x * w;
  const cy = cursor.y * h;

  // Directional velocity tail ("jis side cursor move ho animation dikhe")
  if (settings.directionIndicator && trailPoints.length > 1) {
    ctx.save();
    for (let i = 1; i < trailPoints.length; i++) {
      const prev = trailPoints[i - 1];
      const curr = trailPoints[i];
      const age = now - curr.createdAt;
      if (age > 260) continue;
      const alpha = (1 - age / 260) * 0.42;
      ctx.strokeStyle = settings.cursorColor;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = Math.max(1.5, ((1 - age / 260) * 7) * scaleFactor);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(prev.x * w, prev.y * h);
      ctx.lineTo(curr.x * w, curr.y * h);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Animated cursor ring / halo
  if (settings.cursorHaloEnabled) {
    const baseR = settings.cursorSize * scaleFactor;
    const pressScale = cursor.isDown ? 0.78 : 1;
    const r = baseR * pressScale;

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = settings.cursorColor;
    ctx.globalAlpha = cursor.isDown ? 0.34 : 0.16;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = settings.cursorColor;
    ctx.globalAlpha = 0.85;
    ctx.lineWidth = Math.max(1.5, 2.2 * scaleFactor);
    ctx.stroke();

    // Directional chevron pointing toward movement side
    const speed = Math.hypot(cursor.vx, cursor.vy);
    if (settings.directionIndicator && speed > 0.0025) {
      const angle = Math.atan2(cursor.vy, cursor.vx);
      const tipDist = r + 10 * scaleFactor;
      const tx = cx + Math.cos(angle) * tipDist;
      const ty = cy + Math.sin(angle) * tipDist;
      ctx.translate(tx, ty);
      ctx.rotate(angle);
      ctx.globalAlpha = Math.min(0.95, speed * 55);
      ctx.fillStyle = settings.cursorColor;
      ctx.beginPath();
      ctx.moveTo(6 * scaleFactor, 0);
      ctx.lineTo(-4 * scaleFactor, -4.5 * scaleFactor);
      ctx.lineTo(-4 * scaleFactor, 4.5 * scaleFactor);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}

export function renderCompositeFrame(params: RenderFrameParams): void {
  const {
    ctx,
    width: w,
    height: h,
    now,
    theme,
    videoEl,
    hasLiveVideo,
    webcamEl,
    webcamEnabled,
    camera,
    cursor,
    cursorSettings,
    annotations,
    draftAnnotation,
    activeTool,
    laserPoints,
    ripples,
    trailPoints,
  } = params;

  ctx.save();
  ctx.clearRect(0, 0, w, h);

  // Compute clamped zoom transform so canvas edges never show blank gaps
  const zoom = Math.max(1, camera.zoom);
  const viewW = w / zoom;
  const viewH = h / zoom;
  const rawCenterX = camera.focusX * w;
  const rawCenterY = camera.focusY * h;
  const minX = viewW / 2;
  const maxX = w - viewW / 2;
  const minY = viewH / 2;
  const maxY = h - viewH / 2;
  const centerX = Math.max(minX, Math.min(maxX, rawCenterX));
  const centerY = Math.max(minY, Math.min(maxY, rawCenterY));

  ctx.translate(w / 2, h / 2);
  ctx.scale(zoom, zoom);
  ctx.translate(-centerX, -centerY);

  // 1. Base video or interactive practice stage
  if (hasLiveVideo && videoEl && videoEl.readyState >= 2) {
    ctx.fillStyle = '#090D16';
    ctx.fillRect(0, 0, w, h);
    const vw = videoEl.videoWidth || w;
    const vh = videoEl.videoHeight || h;
    const videoAspect = vw / vh;
    const canvasAspect = w / h;
    let drawW = w;
    let drawH = h;
    let offsetX = 0;
    let offsetY = 0;
    if (videoAspect > canvasAspect) {
      drawH = w / videoAspect;
      offsetY = (h - drawH) / 2;
    } else {
      drawW = h * videoAspect;
      offsetX = (w - drawW) / 2;
    }
    ctx.drawImage(videoEl, offsetX, offsetY, drawW, drawH);
  } else {
    drawPracticeStage(ctx, w, h, theme, cursor, now);
  }

  // 2. Permanent & draft annotations (move smoothly with zoom so they stay anchored to video content!)
  for (const item of annotations) {
    drawAnnotation(ctx, item, w, h);
  }
  if (draftAnnotation) {
    drawAnnotation(ctx, draftAnnotation, w, h);
  }

  // 3. Laser trail (fades smoothly)
  if (laserPoints.length > 1) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const scaleFactor = w / 1280;
    for (let i = 1; i < laserPoints.length; i++) {
      const p0 = laserPoints[i - 1];
      const p1 = laserPoints[i];
      const age = now - p1.createdAt;
      if (age > 950) continue;
      const life = 1 - age / 950;
      ctx.strokeStyle = '#EF4444';
      ctx.globalAlpha = life * 0.9;
      ctx.lineWidth = Math.max(2, (life * 8) * scaleFactor);
      ctx.shadowColor = '#EF4444';
      ctx.shadowBlur = 12 * scaleFactor;
      ctx.beginPath();
      ctx.moveTo(p0.x * w, p0.y * h);
      ctx.lineTo(p1.x * w, p1.y * h);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 4. Spotlight dimming overlay around cursor
  if (activeTool === 'spotlight' && cursor.inside) {
    const r = Math.max(60, w * 0.11);
    const sx = cursor.x * w;
    const sy = cursor.y * h;
    ctx.save();
    ctx.fillStyle = `rgba(0, 0, 0, ${cursorSettings.spotlightDimOpacity})`;
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.arc(sx, sy, r, 0, Math.PI * 2, true);
    ctx.fill('evenodd');

    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = Math.max(1.5, w / 640);
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 5. Click ripple effects & animated cursor
  drawClickRipples(ctx, ripples, w, h, now);
  drawCursorAnimation(ctx, cursor, trailPoints, cursorSettings, w, h, now);

  ctx.restore();

  // 6. Optional Picture-in-Picture webcam bubble (kept un-zoomed in bottom-right corner)
  if (webcamEnabled && webcamEl && webcamEl.readyState >= 2) {
    const bubbleR = Math.round(Math.min(w, h) * 0.115);
    const margin = Math.round(Math.min(w, h) * 0.038);
    const bx = w - margin - bubbleR;
    const by = h - margin - bubbleR;

    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.38)';
    ctx.shadowBlur = Math.round(w * 0.02);
    ctx.beginPath();
    ctx.arc(bx, by, bubbleR, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();

    // Mirror horizontally for natural webcam presentation
    ctx.translate(bx, by);
    ctx.scale(-1, 1);
    const vw = webcamEl.videoWidth || 16;
    const vh = webcamEl.videoHeight || 9;
    const aspect = vw / vh;
    const drawH = bubbleR * 2;
    const drawW = drawH * aspect;
    ctx.drawImage(webcamEl, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.arc(bx, by, bubbleR, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = Math.max(2, w / 480);
    ctx.stroke();
    ctx.restore();
  }
}

export function hitTestAnnotation(item: AnnotationItem, pt: Point, tolerance = 0.025): boolean {
  if (item.tool === 'text' && item.points.length >= 1) {
    const p = item.points[0];
    return Math.abs(pt.x - p.x) < 0.14 && Math.abs(pt.y - p.y) < 0.05;
  }
  if (item.tool === 'pencil' || item.tool === 'highlighter') {
    return item.points.some((p) => Math.hypot(pt.x - p.x, pt.y - p.y) < tolerance);
  }
  if (item.points.length >= 2) {
    const [a, b] = item.points;
    const minX = Math.min(a.x, b.x) - tolerance;
    const maxX = Math.max(a.x, b.x) + tolerance;
    const minY = Math.min(a.y, b.y) - tolerance;
    const maxY = Math.max(a.y, b.y) + tolerance;
    return pt.x >= minX && pt.x <= maxX && pt.y >= minY && pt.y <= maxY;
  }
  return false;
}

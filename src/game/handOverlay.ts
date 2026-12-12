import { gestureBrainEngine } from './robustGestureBrain';
import type { GestureActionCode, HandLandmark } from './types';

export function getActionAccentColor(action: GestureActionCode): string {
  switch (action) {
    case 1:
      return '#00f0ff'; // 1 ngón -> Nhảy (Cyan)
    case 2:
      return '#ffb800'; // 2 ngón -> Nhảy 2 lần (Gold)
    case 3:
      return '#e85cff'; // Xòe tay -> Lép xuống (Violet)
    case 4:
      return '#ff4d6d'; // Ngón cái xuống -> Tạm dừng (Crimson)
    case 5:
      return '#a3e635'; // Ngón cái lên -> Tiếp tục (Lime)
    default:
      return '#2ceaa3'; // Chạy (Emerald)
  }
}

/**
 * Draws ONLY the clean mirrored live webcam feed.
 * Hand landmark joints, connectors, and dots are intentionally disabled from rendering
 * while MediaPipe + GestureNet continue running in the background.
 */
export function drawLiveCameraWithSkeleton(
  targetCanvas: HTMLCanvasElement,
  _landmarks: HandLandmark[] | null,
  _action: GestureActionCode,
  _showSkeleton = false
): void {
  const ctx = targetCanvas.getContext('2d');
  if (!ctx) return;

  const w = targetCanvas.width;
  const h = targetCanvas.height;

  const drewLive = gestureBrainEngine.drawCachedPreview(ctx, w, h);
  if (!drewLive) {
    ctx.fillStyle = '#0c1428';
    ctx.fillRect(0, 0, w, h);
  }
}

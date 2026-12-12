import { memo, useEffect, useRef } from 'react';
import { drawPixelCharacter, type PixelAnimState } from '../game/pixelCharacter';
import type { CubeSkin } from '../game/types';

interface CubeSkinPreviewProps {
  skin: CubeSkin;
  size?: number;
  pose?: PixelAnimState;
  animated?: boolean;
  invincible?: boolean;
  className?: string;
}

export const CubeSkinPreview = memo(function CubeSkinPreview({
  skin,
  size = 40,
  pose = 'idle',
  animated = false,
  invincible = false,
  className = '',
}: CubeSkinPreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Generous square padding so tall Saiyan hair (Vegeta/Goku), straw hat, crowns,
  // diamond pickaxe, Zangetsu blade, and flowing capes NEVER clip!
  const box = Math.round(size * 1.56);
  const cssW = box;
  const cssH = box;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.max(1, Math.round(cssW * dpr));
    canvas.height = Math.max(1, Math.round(cssH * dpr));
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const renderFrame = (t: number) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cssW, cssH);
      ctx.imageSmoothingEnabled = false;
      ctx.save();
      // Slightly lower baseline so tall hair/hats/crowns breathe cleanly at top
      ctx.translate(cssW * 0.5, cssH * 0.5 + size * 0.14);
      drawPixelCharacter(ctx, skin, size, {
        anim: pose,
        time: t,
        invincible,
        castStyle: 'kamehameha',
      });
      ctx.restore();
    };

    if (!animated) {
      renderFrame(0.2);
      return;
    }

    let rafId = 0;
    let start: number | null = null;
    let lastDraw = -Infinity;
    const loop = (now: number) => {
      if (start === null) start = now;
      // 24fps matches the 13Hz pixel-art run cadence smoothly with less than half the CPU work
      if (now - lastDraw >= 42) {
        lastDraw = now;
        renderFrame(Math.max(0, (now - start) / 1000));
      }
      rafId = window.requestAnimationFrame(loop);
    };
    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [skin, size, pose, animated, invincible, cssW, cssH]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: cssW, height: cssH }}
      className={`block shrink-0 ${className}`}
      aria-hidden="true"
    />
  );
});

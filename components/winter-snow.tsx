'use client';

import { useEffect, useRef, useState } from 'react';
import {
  DEFAULT_SNOW_CONFIG,
  loadSiteEffects,
  readCachedSnowConfig,
  SITE_EFFECTS_EVENT,
  type SnowConfig,
  type SnowDensity,
} from '../lib/site-effects';

type DepthLayer = 'far' | 'mid' | 'near';

type Flake = {
  x: number;
  y: number;
  radius: number;
  speedY: number;
  windX: number;
  driftAmp: number;
  driftFreq: number;
  phase: number;
  rotation: number;
  rotSpeed: number;
  alpha: number;
  twinkleAmp: number;
  twinkleFreq: number;
  layer: DepthLayer;
  isCrystal: boolean;
};

const DENSITY_COUNT: Record<SnowDensity, number> = {
  gentle: 44,
  medium: 76,
  festive: 118,
};

function drawSoftFlake(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  alpha: number,
  isDark: boolean
) {
  if (isDark) {
    const outer = radius * 1.7;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, outer);
    grad.addColorStop(0, `rgba(244, 250, 255, ${alpha})`);
    grad.addColorStop(0.45, `rgba(218, 236, 255, ${alpha * 0.65})`);
    grad.addColorStop(1, 'rgba(200, 224, 255, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, outer, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  // Light mode on warm cream paper: cool frosted sky-blue outer halo + crisp white core
  const outer = radius * 1.8;
  const grad = ctx.createRadialGradient(x, y, 0, x, y, outer);
  grad.addColorStop(0, `rgba(255, 255, 255, ${Math.min(1, alpha * 1.25)})`);
  grad.addColorStop(0.42, `rgba(116, 168, 224, ${alpha * 0.78})`);
  grad.addColorStop(1, 'rgba(116, 168, 224, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, outer, 0, Math.PI * 2);
  ctx.fill();
}

function drawFrostCrystal(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  rotation: number,
  alpha: number,
  isDark: boolean
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.strokeStyle = isDark
    ? `rgba(232, 244, 255, ${alpha})`
    : `rgba(92, 148, 208, ${alpha * 0.9})`;
  ctx.lineWidth = 0.95;
  ctx.lineCap = 'round';

  const arm = radius;
  const branchPos = radius * 0.58;
  const branchLen = radius * 0.32;

  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const angle = (i * Math.PI) / 3;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    ctx.moveTo(0, 0);
    ctx.lineTo(cos * arm, sin * arm);

    const bx = cos * branchPos;
    const by = sin * branchPos;
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + Math.cos(angle + 0.6) * branchLen, by + Math.sin(angle + 0.6) * branchLen);
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + Math.cos(angle - 0.6) * branchLen, by + Math.sin(angle - 0.6) * branchLen);
  }
  ctx.stroke();

  ctx.fillStyle = isDark
    ? `rgba(255, 255, 255, ${Math.min(1, alpha * 1.15)})`
    : `rgba(255, 255, 255, ${Math.min(1, alpha * 1.25)})`;
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function WinterSnow() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [config, setConfig] = useState<SnowConfig>(DEFAULT_SNOW_CONFIG);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    Promise.resolve().then(() => {
      if (!controller.signal.aborted) setConfig(readCachedSnowConfig());
    });
    loadSiteEffects(controller.signal)
      .then(next => {
        if (!controller.signal.aborted) setConfig(next);
      })
      .catch(() => {
        // Keep cached/default config if backend is unreachable.
      });

    const onChanged = (event: Event) => {
      const custom = event as CustomEvent<SnowConfig>;
      if (custom.detail) setConfig(custom.detail);
    };
    window.addEventListener(SITE_EFFECTS_EVENT, onChanged);

    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    Promise.resolve().then(() => {
      if (!controller.signal.aborted) setReducedMotion(media.matches);
    });
    const onMotionChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    media.addEventListener('change', onMotionChange);

    return () => {
      controller.abort();
      window.removeEventListener(SITE_EFFECTS_EVENT, onChanged);
      media.removeEventListener('change', onMotionChange);
    };
  }, []);

  useEffect(() => {
    document.documentElement.dataset.winterSnow = config.enabled ? 'on' : 'off';
    return () => {
      delete document.documentElement.dataset.winterSnow;
    };
  }, [config.enabled]);

  useEffect(() => {
    if (!config.enabled || reducedMotion) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let tileW = width;
    let tileH = Math.max(height, 1100);
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      tileW = width;
      tileH = Math.max(height, 1100);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    let isDark = document.documentElement.classList.contains('dark');
    const themeObserver = new MutationObserver(() => {
      isDark = document.documentElement.classList.contains('dark');
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });

    const count = DENSITY_COUNT[config.density] ?? DENSITY_COUNT.gentle;
    const flakes: Flake[] = Array.from({ length: count }, (_, idx) => {
      const r = Math.random();
      const layer: DepthLayer = r < 0.45 ? 'far' : r < 0.86 ? 'mid' : 'near';
      const isCrystal =
        config.style === 'flakes'
          ? true
          : config.style === 'mixed'
            ? layer === 'near' && idx % 2 === 0
            : false;

      const radius = isCrystal
        ? 3.8 + Math.random() * 1.6
        : layer === 'far'
          ? 1.0 + Math.random() * 0.6
          : layer === 'mid'
            ? 1.7 + Math.random() * 0.9
            : 2.4 + Math.random() * 1.0;

      const alpha =
        layer === 'far'
          ? 0.28 + Math.random() * 0.16
          : layer === 'mid'
            ? 0.46 + Math.random() * 0.22
            : 0.6 + Math.random() * 0.24;

      const speedY =
        layer === 'far'
          ? 9 + Math.random() * 6
          : layer === 'mid'
            ? 15 + Math.random() * 8
            : 21 + Math.random() * 9;

      const windX = layer === 'far' ? 3 : layer === 'mid' ? 6 : 9;

      return {
        x: Math.random() * tileW,
        y: Math.random() * tileH,
        radius,
        speedY,
        windX: windX + Math.random() * 3,
        driftAmp: layer === 'far' ? 3 : layer === 'mid' ? 6 : 10,
        driftFreq: 0.35 + Math.random() * 0.4,
        phase: Math.random() * Math.PI * 2,
        rotation: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.4,
        alpha,
        twinkleAmp: 0.08 + Math.random() * 0.08,
        twinkleFreq: 0.5 + Math.random() * 0.7,
        layer,
        isCrystal,
      };
    });

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    const renderFrame = (advanceTime: boolean, now: number) => {
      if (advanceTime) {
        const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
        lastTime = now;
        elapsed += dt;
        for (const f of flakes) {
          f.y += f.speedY * dt;
          f.x += f.windX * dt;
          if (f.isCrystal) f.rotation += f.rotSpeed * dt;
        }
      }

      const scrollX = window.scrollX;
      const scrollY = window.scrollY;
      ctx.clearRect(0, 0, width, height);

      for (const f of flakes) {
        const swayX = f.x + Math.sin(elapsed * f.driftFreq + f.phase) * f.driftAmp;
        // Strict 1:1 world-coordinate projection so scrolling moves naturally past each flake
        const screenY = (((f.y - scrollY) % tileH) + tileH) % tileH;
        if (screenY > height + 10) continue;
        const screenX = (((swayX - scrollX) % tileW) + tileW) % tileW;

        const twinkle =
          1 - f.twinkleAmp + Math.sin(elapsed * f.twinkleFreq + f.phase) * f.twinkleAmp;
        const alpha = Math.max(0.08, Math.min(0.88, f.alpha * twinkle));

        if (f.isCrystal) {
          drawFrostCrystal(ctx, screenX, screenY, f.radius, f.rotation, alpha, isDark);
        } else {
          drawSoftFlake(ctx, screenX, screenY, f.radius, alpha, isDark);
        }
      }
    };

    const tick = (now: number) => {
      renderFrame(true, now);
      rafId = window.requestAnimationFrame(tick);
    };

    const start = () => {
      if (rafId || document.hidden) return;
      lastTime = performance.now();
      rafId = window.requestAnimationFrame(tick);
    };

    const stop = () => {
      if (!rafId) return;
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    };

    const onVisibility = () => {
      if (document.hidden) stop();
      else start();
    };

    const onScroll = () => {
      if (!document.hidden) renderFrame(false, performance.now());
    };

    window.addEventListener('resize', resize);
    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);
    start();

    return () => {
      stop();
      window.removeEventListener('resize', resize);
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('visibilitychange', onVisibility);
      themeObserver.disconnect();
    };
  }, [config.enabled, config.density, config.style, reducedMotion]);

  if (!config.enabled || reducedMotion) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 h-full w-full"
    />
  );
}

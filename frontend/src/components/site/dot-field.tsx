"use client";

import { useEffect, useRef } from "react";

/**
 * Animated dots on a canvas, drawn for Recall:
 * - "wave": a sea of passages; a search pulse spreads from a point and lights what it touches.
 * - "converge": many sources streaming into one answer.
 */
export function DotField({ variant, className }: { variant: "wave" | "converge"; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let width = 0;
    let height = 0;
    let frame = 0;
    let visible = true;
    let origin = 0; // where the pulse starts, -1 (left) to 1 (right)

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    };

    const dot = (x: number, y: number, r: number, light: number, alpha: number) => {
      ctx.fillStyle = `hsla(221, 100%, ${light}%, ${alpha})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    };

    const wave = (t: number) => {
      const columns = width < 640 ? 48 : 96;
      const rows = 34;
      const radius = ((t * 0.34) % 2.6) - 0.1;
      for (let row = 0; row < rows; row++) {
        const depth = row / (rows - 1); // 0 is far away, 1 is near
        const spread = 0.65 + depth * 0.9;
        const baseY = height * (0.34 + depth * depth * 0.72);
        for (let col = 0; col < columns; col++) {
          const u = (col / (columns - 1)) * 2 - 1;
          const swell = Math.sin(u * 5 + t * 0.9 + depth * 4) * 0.55 + Math.sin(u * 11 - t * 0.6 + depth * 9) * 0.3;
          const distance = Math.hypot(u - origin, (depth - 0.45) * 1.6);
          const pulse = Math.max(0, 1 - Math.abs(distance - radius) * 9);
          const x = width / 2 + u * (width / 2) * spread;
          const y = baseY - swell * (10 + depth * 34) - pulse * 16 * (0.4 + depth);
          dot(x, y, 0.5 + depth * 1.5 + pulse * 1.3, 52 + pulse * 30, 0.14 + depth * 0.5 + pulse * 0.45);
        }
      }
    };

    const converge = (t: number) => {
      const cx = width / 2;
      const cy = height * 0.86;
      const streams = width < 640 ? 18 : 34;
      const perStream = 26;
      for (let s = 0; s < streams; s++) {
        // Streams start along the sides and the top, then bend into the centre
        const k = s / (streams - 1);
        const sx = k < 0.25 ? -20 : k > 0.75 ? width + 20 : ((k - 0.25) / 0.5) * width;
        const sy = k < 0.25 ? height * (1 - k * 4) : k > 0.75 ? height * ((k - 0.75) * 4) : -20;
        const bendX = cx + (sx - cx) * 0.18;
        const bendY = cy - height * 0.55;
        for (let i = 0; i < perStream; i++) {
          const p = (i / perStream + t * 0.07 + s * 0.137) % 1;
          const q = 1 - p;
          const x = q * q * sx + 2 * q * p * bendX + p * p * cx;
          const y = q * q * sy + 2 * q * p * bendY + p * p * cy;
          dot(x, y, 0.6 + p * 1.8, 50 + p * 32, 0.1 + p * 0.75);
        }
      }
      const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, 140 + Math.sin(t * 2) * 14);
      glow.addColorStop(0, "rgba(120, 170, 255, 0.55)");
      glow.addColorStop(1, "rgba(47, 107, 255, 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, width, height);
    };

    const draw = (ms: number) => {
      ctx.clearRect(0, 0, width, height);
      (variant === "wave" ? wave : converge)(still ? 3 : ms / 1000);
    };
    const loop = (ms: number) => {
      draw(ms);
      if (visible) frame = requestAnimationFrame(loop);
    };

    resize();
    const sizes = new ResizeObserver(() => {
      resize();
      if (still) draw(0);
    });
    sizes.observe(canvas);
    // Draw only while on screen, to spare the battery
    const view = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      visible = !!entry?.isIntersecting;
      if (visible && !still) frame = requestAnimationFrame(loop);
    });
    view.observe(canvas);
    const move = (e: PointerEvent) => {
      origin = (e.clientX / window.innerWidth) * 2 - 1;
    };
    if (variant === "wave") window.addEventListener("pointermove", move, { passive: true });
    if (still) draw(0);

    return () => {
      cancelAnimationFrame(frame);
      sizes.disconnect();
      view.disconnect();
      window.removeEventListener("pointermove", move);
    };
  }, [variant]);

  return <canvas ref={ref} className={className} aria-hidden />;
}

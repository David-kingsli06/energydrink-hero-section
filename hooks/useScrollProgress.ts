"use client";

import { useEffect, useState } from "react";

/**
 * useScrollProgress hook
 * Calculates normalized scroll progress [0, 1] through a target container element
 * using an RAF lerp (linear interpolation) damping loop for fluid, organic motion
 * following Emil Design Engineering principles (smooth settle, zero abrupt stops).
 *
 * @param containerRef React ref to the scroll container or pinned section
 * @param lerpFactor smoothing coefficient (default 0.08 for physical weight feel)
 */
export function useScrollProgress(
  containerRef: React.RefObject<HTMLElement | null>,
  lerpFactor: number = 0.08
): { progress: number; rawProgress: number; prefersReducedMotion: boolean } {
  const [progress, setProgress] = useState(0);
  const [rawProgress, setRawProgress] = useState(0);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  useEffect(() => {
    // Respect user's accessibility reduced motion preference
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPrefersReducedMotion(mediaQuery.matches);

    const onMediaChange = (e: MediaQueryListEvent) => {
      setPrefersReducedMotion(e.matches);
    };

    mediaQuery.addEventListener("change", onMediaChange);
    return () => mediaQuery.removeEventListener("change", onMediaChange);
  }, []);

  useEffect(() => {
    if (prefersReducedMotion) {
      setProgress(1);
      setRawProgress(1);
      return;
    }

    let currentSmoothed = 0;
    let targetProgress = 0;
    let animationFrameId = 0;
    let lastTime = 0;

    const calculateScroll = () => {
      const el = containerRef.current;
      if (!el) return;

      const rect = el.getBoundingClientRect();
      const scrollHeight = el.scrollHeight || el.offsetHeight;
      const windowHeight = window.innerHeight;
      const totalScrollableDistance = scrollHeight - windowHeight;

      if (totalScrollableDistance <= 0) {
        targetProgress = 0;
        return;
      }

      // Distance from top of element to top of viewport
      const scrolled = -rect.top;
      const unclipped = scrolled / totalScrollableDistance;
      targetProgress = Math.max(0, Math.min(1, unclipped));
      setRawProgress(targetProgress);
    };

    // `lerpFactor` is the share of the gap closed per 60 Hz frame, scaled by the
    // real frame time so slow and fast displays ease at the same speed.
    // The loop stops once it has caught up.
    const updateLoop = (time: number) => {
      const elapsed = Math.min(0.1, lastTime ? (time - lastTime) / 1000 : 1 / 60);
      lastTime = time;
      const ease = 1 - Math.pow(1 - lerpFactor, elapsed * 60);
      currentSmoothed += (targetProgress - currentSmoothed) * ease;
      const settled = Math.abs(targetProgress - currentSmoothed) <= 0.0005;
      if (settled) currentSmoothed = targetProgress;
      setProgress(Number(currentSmoothed.toFixed(4)));
      animationFrameId = settled ? 0 : requestAnimationFrame(updateLoop);
      if (settled) lastTime = 0;
    };

    const onScroll = () => {
      calculateScroll();
      if (!animationFrameId) animationFrameId = requestAnimationFrame(updateLoop);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    // Start where the page already is, without animating from the top.
    calculateScroll();
    currentSmoothed = targetProgress;
    setProgress(targetProgress);

    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(animationFrameId);
    };
  }, [containerRef, lerpFactor, prefersReducedMotion]);

  return { progress, rawProgress, prefersReducedMotion };
}

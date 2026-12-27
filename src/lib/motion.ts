import React, { useEffect, useRef, useState } from 'react';

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

function readPrefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

/**
 * Tracks the user's `prefers-reduced-motion: reduce` media query.
 * Safe in SSR and jsdom environments where `window.matchMedia` may be absent.
 */
export function usePrefersReducedMotion(): boolean {
  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(
    readPrefersReducedMotion
  );

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }

    const mediaQuery = window.matchMedia(REDUCED_MOTION_QUERY);
    setPrefersReducedMotion(mediaQuery.matches);

    const handleChange = (event: MediaQueryListEvent) => {
      setPrefersReducedMotion(event.matches);
    };

    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', handleChange);
      return () => {
        mediaQuery.removeEventListener('change', handleChange);
      };
    }

    // Legacy Safari / older MediaQueryList fallback
    if (typeof mediaQuery.addListener === 'function') {
      mediaQuery.addListener(handleChange);
      return () => {
        mediaQuery.removeListener(handleChange);
      };
    }
  }, []);

  return prefersReducedMotion;
}

/**
 * Smooth 60fps ease-out cubic number count-up powered by requestAnimationFrame.
 * Returns `target` immediately when reduced motion is preferred or `target === 0`.
 */
export function useCountUp(
  target: number,
  durationMs = 600,
  triggerKey?: string | number
): number {
  const prefersReducedMotion = usePrefersReducedMotion();
  const shouldSkipAnimation =
    prefersReducedMotion ||
    target === 0 ||
    durationMs <= 0 ||
    !Number.isFinite(target) ||
    typeof window === 'undefined' ||
    typeof window.requestAnimationFrame !== 'function';

  const [displayValue, setDisplayValue] = useState<number>(() =>
    shouldSkipAnimation ? target : 0
  );

  const prevTriggerKeyRef = useRef<string | number | undefined>(triggerKey);
  const currentValueRef = useRef<number>(shouldSkipAnimation ? target : 0);

  useEffect(() => {
    if (shouldSkipAnimation) {
      currentValueRef.current = target;
      setDisplayValue(target);
      prevTriggerKeyRef.current = triggerKey;
      return;
    }

    const triggerChanged = prevTriggerKeyRef.current !== triggerKey;
    prevTriggerKeyRef.current = triggerKey;

    const startValue = triggerChanged ? 0 : currentValueRef.current;
    const delta = target - startValue;

    if (delta === 0) {
      currentValueRef.current = target;
      setDisplayValue(target);
      return;
    }

    let rafId: number | null = null;
    let startTime: number | null = null;

    const step = (timestamp: number) => {
      if (startTime === null) {
        startTime = timestamp;
      }

      const elapsed = timestamp - startTime;
      const progress = Math.min(Math.max(elapsed / durationMs, 0), 1);
      // Ease-out cubic: 1 - (1 - t)^3
      const eased = 1 - Math.pow(1 - progress, 3);
      const nextValue = progress >= 1 ? target : startValue + delta * eased;

      currentValueRef.current = nextValue;
      setDisplayValue(nextValue);

      if (progress < 1) {
        rafId = window.requestAnimationFrame(step);
      } else {
        rafId = null;
      }
    };

    rafId = window.requestAnimationFrame(step);

    return () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [target, durationMs, triggerKey, shouldSkipAnimation]);

  return shouldSkipAnimation ? target : displayValue;
}

/**
 * One-shot IntersectionObserver hook that flips `isInView` to `true` once visible.
 * Defaults to `true` when IntersectionObserver is unavailable or reduced motion is preferred.
 */
export function useInView<T extends HTMLElement = HTMLDivElement>(
  options?: IntersectionObserverInit
): { ref: React.RefObject<T | null>; isInView: boolean } {
  const prefersReducedMotion = usePrefersReducedMotion();
  const isObserverUnavailable =
    typeof window === 'undefined' || typeof IntersectionObserver === 'undefined';

  const [isInView, setIsInView] = useState<boolean>(
    () => prefersReducedMotion || isObserverUnavailable
  );
  const ref = useRef<T | null>(null);

  const root = options?.root ?? null;
  const rootMargin = options?.rootMargin ?? '0px';
  const threshold = options?.threshold ?? 0.1;

  useEffect(() => {
    if (isInView) {
      return;
    }

    if (prefersReducedMotion || typeof IntersectionObserver === 'undefined') {
      setIsInView(true);
      return;
    }

    const element = ref.current;
    if (!element) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setIsInView(true);
          observer.disconnect();
        }
      },
      { root, rootMargin, threshold }
    );

    observer.observe(element);

    return () => {
      observer.disconnect();
    };
  }, [isInView, prefersReducedMotion, root, rootMargin, threshold]);

  return { ref, isInView: prefersReducedMotion || isObserverUnavailable ? true : isInView };
}

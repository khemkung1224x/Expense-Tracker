import React, { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { useCountUp, usePrefersReducedMotion } from '../lib/motion';

export interface SlidingPillOption<T extends string> {
  id: T;
  label: React.ReactNode;
  icon?: React.ReactNode;
  activeClassName?: string;
  testId?: string;
  ariaLabel?: string;
}

export interface SlidingPillTabsProps<T extends string> {
  options: SlidingPillOption<T>[];
  value: T;
  onChange: (value: T) => void;
  containerClassName?: string;
  pillClassName?: string;
  buttonClassName?: string;
  activeTextClassName?: string;
  inactiveTextClassName?: string;
  role?: 'tablist' | 'radiogroup' | 'group';
  ariaLabel?: string;
}

interface PillMetrics {
  x: number;
  scaleX: number;
  top: number;
  height: number;
  ready: boolean;
}

const DEFAULT_CONTAINER_CLASS =
  'relative inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700/60';
const DEFAULT_PILL_CLASS =
  'rounded-lg bg-white dark:bg-slate-900 shadow-sm border border-slate-200/60 dark:border-slate-700/60';
const DEFAULT_BUTTON_CLASS =
  'relative z-10 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors duration-150 select-none cursor-pointer';
const DEFAULT_ACTIVE_TEXT_CLASS = 'text-slate-900 dark:text-slate-100';
const DEFAULT_INACTIVE_TEXT_CLASS =
  'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200';

export function SlidingPillTabs<T extends string>({
  options,
  value,
  onChange,
  containerClassName = DEFAULT_CONTAINER_CLASS,
  pillClassName = DEFAULT_PILL_CLASS,
  buttonClassName = DEFAULT_BUTTON_CLASS,
  activeTextClassName = DEFAULT_ACTIVE_TEXT_CLASS,
  inactiveTextClassName = DEFAULT_INACTIVE_TEXT_CLASS,
  role = 'tablist',
  ariaLabel,
}: SlidingPillTabsProps<T>): React.ReactElement {
  const prefersReducedMotion = usePrefersReducedMotion();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const buttonRefs = useRef<Map<T, HTMLButtonElement>>(new Map());
  const hasMeasuredRef = useRef(false);

  const [metrics, setMetrics] = useState<PillMetrics>({
    x: 0,
    scaleX: 0,
    top: 0,
    height: 0,
    ready: false,
  });
  const [animatePill, setAnimatePill] = useState(false);

  const measure = useCallback(() => {
    const container = containerRef.current;
    const activeButton = buttonRefs.current.get(value);
    if (!container || !activeButton) {
      return;
    }

    const containerWidth = container.clientWidth;
    if (containerWidth <= 0) {
      return;
    }

    const nextX = activeButton.offsetLeft;
    const nextWidth = activeButton.offsetWidth;
    const nextTop = activeButton.offsetTop;
    const nextHeight = activeButton.offsetHeight;
    const nextScaleX = nextWidth / containerWidth;

    setMetrics((prev) => {
      if (
        prev.ready &&
        prev.x === nextX &&
        prev.scaleX === nextScaleX &&
        prev.top === nextTop &&
        prev.height === nextHeight
      ) {
        return prev;
      }
      return {
        x: nextX,
        scaleX: nextScaleX,
        top: nextTop,
        height: nextHeight,
        ready: true,
      };
    });

    if (hasMeasuredRef.current) {
      setAnimatePill(true);
    } else {
      hasMeasuredRef.current = true;
    }
  }, [value]);

  useLayoutEffect(() => {
    measure();

    const container = containerRef.current;
    if (!container) {
      return;
    }

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        measure();
      });
      resizeObserver.observe(container);
      buttonRefs.current.forEach((btn) => {
        resizeObserver?.observe(btn);
      });
    }

    window.addEventListener('resize', measure);

    return () => {
      resizeObserver?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [measure, options]);

  const activeOption = options.find((opt) => opt.id === value);
  const pillTransition =
    prefersReducedMotion || !animatePill
      ? 'none'
      : 'transform 280ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease';

  return (
    <div
      ref={containerRef}
      role={role}
      aria-label={ariaLabel}
      className={`relative ${containerClassName}`}
    >
      <span
        aria-hidden="true"
        data-testid="sliding-pill-indicator"
        className={`pointer-events-none absolute left-0 z-0 w-full ${pillClassName} ${
          activeOption?.activeClassName ?? ''
        }`}
        style={{
          top: metrics.height > 0 ? `${metrics.top}px` : undefined,
          height: metrics.height > 0 ? `${metrics.height}px` : undefined,
          transformOrigin: 'left center',
          transform: `translate3d(${metrics.x}px, 0, 0) scaleX(${metrics.scaleX})`,
          opacity: metrics.ready ? 1 : 0,
          transition: pillTransition,
          willChange: 'transform',
        }}
      />
      {options.map((option) => {
        const isActive = option.id === value;
        const itemRole =
          role === 'tablist' ? 'tab' : role === 'radiogroup' ? 'radio' : undefined;

        return (
          <button
            key={option.id}
            ref={(el) => {
              if (el) {
                buttonRefs.current.set(option.id, el);
              } else {
                buttonRefs.current.delete(option.id);
              }
            }}
            type="button"
            role={itemRole}
            aria-selected={role === 'tablist' ? isActive : undefined}
            aria-checked={role === 'radiogroup' ? isActive : undefined}
            aria-pressed={role === 'group' ? isActive : undefined}
            aria-label={option.ariaLabel}
            data-testid={option.testId}
            onClick={() => onChange(option.id)}
            className={`relative z-10 ${buttonClassName} ${
              isActive ? activeTextClassName : inactiveTextClassName
            }`}
          >
            {option.icon}
            <span>{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function AnimatedNumber({
  value,
  format,
  durationMs = 600,
  triggerKey,
  className,
}: {
  value: number;
  format?: (v: number) => string;
  durationMs?: number;
  triggerKey?: string | number;
  className?: string;
}): React.ReactElement {
  const animatedValue = useCountUp(value, durationMs, triggerKey);
  const formatted = format ? format(animatedValue) : String(Math.round(animatedValue));

  return <span className={className}>{formatted}</span>;
}

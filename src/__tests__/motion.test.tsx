import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useCountUp, useInView, usePrefersReducedMotion } from '../lib/motion';
import {
  SlidingPillTabs,
  AnimatedNumber,
  type SlidingPillOption,
} from '../components/SlidingPillTabs';

function mockMatchMedia(matches: boolean) {
  const listeners = new Set<(e: MediaQueryListEvent) => void>();
  const mql = {
    matches,
    media: '(prefers-reduced-motion: reduce)',
    onchange: null,
    addEventListener: vi.fn((_event: string, cb: (e: MediaQueryListEvent) => void) => {
      listeners.add(cb);
    }),
    removeEventListener: vi.fn((_event: string, cb: (e: MediaQueryListEvent) => void) => {
      listeners.delete(cb);
    }),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  };

  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: vi.fn().mockReturnValue(mql),
  });

  return { mql, listeners };
}

function CountUpHarness({
  target,
  durationMs = 600,
  triggerKey,
}: {
  target: number;
  durationMs?: number;
  triggerKey?: string | number;
}) {
  const value = useCountUp(target, durationMs, triggerKey);
  return <span data-testid="count-value">{Math.round(value)}</span>;
}

function InViewHarness() {
  const { ref, isInView } = useInView<HTMLDivElement>();
  return (
    <div ref={ref} data-testid="in-view-box">
      {String(isInView)}
    </div>
  );
}

function ReducedMotionHarness() {
  const reduced = usePrefersReducedMotion();
  return <span data-testid="reduced-motion">{String(reduced)}</span>;
}

describe('motion primitives', () => {
  const originalMatchMedia = window.matchMedia;
  const originalRaf = window.requestAnimationFrame;
  const originalCancelRaf = window.cancelAnimationFrame;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: originalMatchMedia,
    });
    window.requestAnimationFrame = originalRaf;
    window.cancelAnimationFrame = originalCancelRaf;
  });

  describe('usePrefersReducedMotion', () => {
    it('safely returns false when window.matchMedia is undefined', () => {
      Object.defineProperty(window, 'matchMedia', {
        writable: true,
        configurable: true,
        value: undefined,
      });

      render(<ReducedMotionHarness />);
      expect(screen.getByTestId('reduced-motion')).toHaveTextContent('false');
    });

    it('returns true when prefers-reduced-motion: reduce matches', () => {
      mockMatchMedia(true);

      render(<ReducedMotionHarness />);
      expect(screen.getByTestId('reduced-motion')).toHaveTextContent('true');
    });
  });

  describe('useCountUp', () => {
    it('returns target immediately when prefers-reduced-motion is enabled', () => {
      mockMatchMedia(true);
      const rafSpy = vi.spyOn(window, 'requestAnimationFrame');

      render(<CountUpHarness target={12500} />);

      expect(screen.getByTestId('count-value')).toHaveTextContent('12500');
      expect(rafSpy).not.toHaveBeenCalled();
    });

    it('returns 0 immediately when target is 0', () => {
      mockMatchMedia(false);
      const rafSpy = vi.spyOn(window, 'requestAnimationFrame');

      render(<CountUpHarness target={0} />);

      expect(screen.getByTestId('count-value')).toHaveTextContent('0');
      expect(rafSpy).not.toHaveBeenCalled();
    });

    it('animates smoothly via requestAnimationFrame with ease-out cubic and reaches target', () => {
      mockMatchMedia(false);

      const callbacks: FrameRequestCallback[] = [];
      let nextId = 1;
      window.requestAnimationFrame = vi.fn((cb: FrameRequestCallback) => {
        callbacks.push(cb);
        return nextId++;
      });
      window.cancelAnimationFrame = vi.fn();

      render(<CountUpHarness target={1000} durationMs={600} />);
      expect(screen.getByTestId('count-value')).toHaveTextContent('0');

      // Frame 1: t = 0ms -> progress = 0
      act(() => {
        callbacks.shift()?.(100);
      });
      expect(screen.getByTestId('count-value')).toHaveTextContent('0');

      // Frame 2: t = 300ms -> progress = 0.5 -> ease-out cubic = 1 - 0.5^3 = 0.875 -> 875
      act(() => {
        callbacks.shift()?.(400);
      });
      expect(screen.getByTestId('count-value')).toHaveTextContent('875');

      // Frame 3: t = 600ms -> progress = 1 -> 1000
      act(() => {
        callbacks.shift()?.(700);
      });
      expect(screen.getByTestId('count-value')).toHaveTextContent('1000');
    });
  });

  describe('useInView', () => {
    it('defaults to true when reduced motion is preferred', () => {
      mockMatchMedia(true);
      render(<InViewHarness />);
      expect(screen.getByTestId('in-view-box')).toHaveTextContent('true');
    });
  });

  describe('SlidingPillTabs', () => {
    const options: SlidingPillOption<'entry' | 'monthly' | 'annual'>[] = [
      { id: 'entry', label: 'Add Entry', testId: 'tab-entry' },
      { id: 'monthly', label: 'Monthly', testId: 'tab-monthly' },
      { id: 'annual', label: 'Annual', testId: 'tab-annual' },
    ];

    it('renders all options with proper tablist ARIA attributes and calls onChange', async () => {
      mockMatchMedia(false);
      const user = userEvent.setup();
      const handleChange = vi.fn();

      render(
        <SlidingPillTabs
          options={options}
          value="entry"
          onChange={handleChange}
          ariaLabel="Navigation tabs"
        />
      );

      const tablist = screen.getByRole('tablist', { name: 'Navigation tabs' });
      expect(tablist).toBeInTheDocument();

      const tabs = screen.getAllByRole('tab');
      expect(tabs).toHaveLength(3);
      expect(tabs[0]).toHaveAttribute('aria-selected', 'true');
      expect(tabs[1]).toHaveAttribute('aria-selected', 'false');
      expect(tabs[2]).toHaveAttribute('aria-selected', 'false');

      await user.click(screen.getByTestId('tab-monthly'));
      expect(handleChange).toHaveBeenCalledTimes(1);
      expect(handleChange).toHaveBeenCalledWith('monthly');
    });

    it('supports radiogroup ARIA role', async () => {
      mockMatchMedia(false);
      const user = userEvent.setup();
      const handleChange = vi.fn();

      render(
        <SlidingPillTabs
          options={[
            { id: 'expense', label: 'Expense' },
            { id: 'income', label: 'Income' },
          ]}
          value="expense"
          onChange={handleChange}
          role="radiogroup"
          ariaLabel="Transaction type"
        />
      );

      expect(screen.getByRole('radiogroup', { name: 'Transaction type' })).toBeInTheDocument();
      const radios = screen.getAllByRole('radio');
      expect(radios[0]).toHaveAttribute('aria-checked', 'true');
      expect(radios[1]).toHaveAttribute('aria-checked', 'false');

      await user.click(radios[1]);
      expect(handleChange).toHaveBeenCalledWith('income');
    });
  });

  describe('AnimatedNumber', () => {
    it('renders formatted value immediately under reduced motion', () => {
      mockMatchMedia(true);

      render(
        <AnimatedNumber
          value={4520.5}
          format={(v) => `฿${v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          className="font-bold"
        />
      );

      const el = screen.getByText('฿4,520.50');
      expect(el).toBeInTheDocument();
      expect(el).toHaveClass('font-bold');
    });

    it('renders default rounded string when no format function is provided', () => {
      mockMatchMedia(true);

      render(<AnimatedNumber value={99.6} />);
      expect(screen.getByText('100')).toBeInTheDocument();
    });
  });
});

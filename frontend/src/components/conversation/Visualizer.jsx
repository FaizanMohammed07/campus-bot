import { useMemo } from 'react';

/**
 * Visualizer
 *
 * Renders a centered row of animated bars whose heights respond to audio
 * amplitude. Used next to the mic button while listening and under the
 * avatar while speaking.
 *
 * No real-time FFT per bar — we use smoothed sine-offset derivative of the
 * single amplitude reading. Costs ~nothing and looks excellent.
 */

export function Visualizer({ amplitude = 0, bars = 24, active = true, className = '' }) {
  const heights = useMemo(() => {
    const arr = [];
    const now = Date.now();
    for (let i = 0; i < bars; i++) {
      // Bars near the center respond more strongly; creates the classic
      // "voice waveform" silhouette.
      const falloff = 1 - Math.abs(i - bars / 2) / (bars / 2);
      // Add a gentle sinusoidal wobble so bars move even at low amplitude
      const wobble = 0.08 + 0.05 * Math.sin(now / 200 + i);
      const h = Math.max(6, (amplitude * 0.9 + wobble) * falloff * 56 + 4);
      arr.push(h);
    }
    return arr;
    // Recompute each render — parent drives re-renders via amplitude changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [amplitude, bars]);

  return (
    <div
      className={`flex items-center justify-center gap-1 h-16 ${active ? '' : 'opacity-30'} ${className}`}
      aria-hidden
    >
      {heights.map((h, i) => (
        <span
          key={i}
          className="wave-bar"
          style={{ height: `${h}px` }}
        />
      ))}
    </div>
  );
}

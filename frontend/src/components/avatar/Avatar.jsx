import { motion, AnimatePresence } from 'framer-motion';
import { useEffect, useMemo, useState } from 'react';
import { cn } from '../../lib/utils.js';

const PHASE_STYLES = {
  idle: { ring: 'ring-white/10', halo: 'opacity-30', label: '' },
  listening: { ring: 'ring-accent/60', halo: 'opacity-75', label: 'Listening' },
  processing: { ring: 'ring-white/30', halo: 'opacity-55', label: 'Processing' },
  speaking: { ring: 'ring-accent', halo: 'opacity-90', label: 'Speaking' },
  error: { ring: 'ring-rose-500/60', halo: 'opacity-40', label: '' },
};

const DEFAULT_ANIMATION = {
  blinkIntervalMs: 4200,
  blinkVarianceMs: 1400,
  blinkDurationMs: 160,
  idleBreathSeconds: 4,
  speakingMotion: 0.08,
  listeningMotion: 0.05,
  haloIntensity: 0.9,
};

export function Avatar({ personality, phase = 'idle', amplitude = 0, size = 'lg' }) {
  const style = PHASE_STYLES[phase] || PHASE_STYLES.idle;
  const animation = { ...DEFAULT_ANIMATION, ...(personality?.animation || {}) };
  const [blink, setBlink] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let timeoutId = null;

    const scheduleBlink = () => {
      const variance = Math.round((Math.random() * 2 - 1) * animation.blinkVarianceMs);
      const nextMs = Math.max(1200, animation.blinkIntervalMs + variance);
      timeoutId = window.setTimeout(() => {
        if (cancelled) return;
        setBlink(true);
        window.setTimeout(() => {
          if (cancelled) return;
          setBlink(false);
          scheduleBlink();
        }, animation.blinkDurationMs);
      }, nextMs);
    };

    scheduleBlink();
    return () => {
      cancelled = true;
      if (timeoutId) window.clearTimeout(timeoutId);
    };
  }, [animation.blinkDurationMs, animation.blinkIntervalMs, animation.blinkVarianceMs, personality?.slug]);

  const portraitScale = useMemo(() => {
    if (phase === 'speaking') return 1 + Math.min(amplitude * animation.speakingMotion, animation.speakingMotion);
    if (phase === 'listening') return 1 + Math.min(amplitude * animation.listeningMotion, animation.listeningMotion);
    return 1;
  }, [phase, amplitude, animation.listeningMotion, animation.speakingMotion]);

  const dim = {
    sm: 'w-40 h-40',
    md: 'w-64 h-64',
    lg: 'w-[22rem] h-[22rem]',
    xl: 'w-[28rem] h-[28rem]',
  }[size];

  return (
    <div className={cn('relative flex items-center justify-center', dim)}>
      <motion.div
        aria-hidden
        className={cn('absolute inset-0 rounded-full blur-3xl', style.halo)}
        style={{ background: 'radial-gradient(circle, var(--accent), transparent 70%)' }}
        animate={phase === 'idle' ? { scale: [1, 1.08 * animation.haloIntensity, 1] } : { scale: 1 + amplitude * 0.3 * animation.haloIntensity }}
        transition={phase === 'idle' ? { duration: animation.idleBreathSeconds, repeat: Infinity, ease: 'easeInOut' } : { duration: 0.15 }}
      />

      {phase === 'listening' && (
        <>
          <span aria-hidden className="absolute inset-0 rounded-full border-2 animate-pulse-ring" style={{ borderColor: 'var(--accent)' }} />
          <span aria-hidden className="absolute inset-0 rounded-full border-2 animate-pulse-ring" style={{ borderColor: 'var(--accent)', animationDelay: '0.8s' }} />
        </>
      )}

      <motion.div
        className={cn(
          'relative rounded-full overflow-hidden ring-4 ring-offset-4 ring-offset-bg',
          style.ring,
          'w-[82%] h-[82%]'
        )}
        animate={{ scale: portraitScale }}
        transition={{ type: 'spring', stiffness: 350, damping: 25 }}
      >
        {personality?.avatarUrl ? (
          <img
            src={personality.avatarUrl}
            alt={personality.name}
            className="w-full h-full object-cover"
            onError={(e) => {
              e.target.style.display = 'none';
            }}
          />
        ) : (
          <AvatarFallback name={personality?.name} />
        )}

        <AnimatePresence>
          {phase === 'processing' && (
            <motion.div
              className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent"
              initial={{ x: '-100%' }}
              animate={{ x: '100%' }}
              exit={{ opacity: 0 }}
              transition={{ duration: 1.1, repeat: Infinity, ease: 'linear' }}
            />
          )}
        </AnimatePresence>

        <motion.div
          className="absolute left-0 right-0 top-0 bg-black/55"
          animate={{ height: blink ? '46%' : '0%' }}
          transition={{ duration: animation.blinkDurationMs / 1000 / 2, ease: 'easeInOut' }}
        />
        <motion.div
          className="absolute left-0 right-0 bottom-0 bg-black/55"
          animate={{ height: blink ? '46%' : '0%' }}
          transition={{ duration: animation.blinkDurationMs / 1000 / 2, ease: 'easeInOut' }}
        />
      </motion.div>

      <AnimatePresence>
        {style.label && (
          <motion.div
            key={style.label}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="absolute -bottom-10 text-sm uppercase tracking-[0.2em] text-ink-soft"
          >
            <span className="inline-flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: 'var(--accent)' }} />
              {style.label}
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function AvatarFallback({ name = '?' }) {
  const initials = name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

  return (
    <div
      className="w-full h-full flex items-center justify-center text-6xl font-display font-semibold text-white"
      style={{ background: 'linear-gradient(135deg, var(--accent), rgba(0,0,0,0.4))' }}
    >
      {initials}
    </div>
  );
}

import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { useEffect } from 'react';
import { Sparkles, Hand } from 'lucide-react';

/**
 * WelcomePage
 *
 * The kiosk's idle/attract screen. Job: draw a passerby in within 2 seconds.
 *
 * Design moves:
 *   - Full-bleed aurora gradient with slow hue drift (pure CSS)
 *   - Oversized greeting with staggered reveal
 *   - Single "Tap to begin" CTA centered, with gentle hand animation
 *   - Any tap/keypress routes to the personality selector
 *
 * This page is intentionally sparse — its entire purpose is to get out of
 * the way the moment someone engages.
 */

export function WelcomePage() {
  const navigate = useNavigate();

  const begin = () => navigate('/personalities');

  useEffect(() => {
    const onKey = () => begin();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      className="min-h-screen aurora flex flex-col items-center justify-center p-8 cursor-pointer"
      onClick={begin}
    >
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
        className="flex items-center gap-2 text-ink-soft uppercase tracking-[0.35em] text-xs mb-8"
      >
        <Sparkles className="w-3.5 h-3.5" />
        Smart Campus Assistant
      </motion.div>

      <motion.h1
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 1, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
        className="font-display text-6xl md:text-8xl font-semibold text-center max-w-5xl leading-[1.05]"
      >
        Meet the people
        <br />
        <span className="bg-gradient-to-r from-indigo-400 via-sky-400 to-pink-400 bg-clip-text text-transparent">
          behind our campus.
        </span>
      </motion.h1>

      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 1, delay: 0.6 }}
        className="text-ink-soft text-xl md:text-2xl mt-8 max-w-2xl text-center"
      >
        Ask the Chairman about our vision, the Principal about admissions, or a student about life here — in real conversation.
      </motion.p>

      <motion.button
        type="button"
        onClick={begin}
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 1 }}
        whileTap={{ scale: 0.96 }}
        className="touch-btn mt-16 px-10 py-5 rounded-full font-medium text-lg flex items-center gap-3 glass-strong hover:bg-white/10"
        style={{ boxShadow: 'var(--tw-shadow), 0 0 80px -20px var(--accent)' }}
      >
        <motion.span
          animate={{ rotate: [0, -10, 10, 0] }}
          transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
        >
          <Hand className="w-5 h-5" />
        </motion.span>
        Tap anywhere to begin
      </motion.button>

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 1, delay: 1.4 }}
        className="absolute bottom-6 text-xs text-ink-dim"
      >
        Voice-first · Touch-enabled · Available in English & हिंदी
      </motion.div>
    </div>
  );
}

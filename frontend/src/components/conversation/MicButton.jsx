import { motion, AnimatePresence } from 'framer-motion';
import { Mic, MicOff, Square, Loader2 } from 'lucide-react';
import { cn } from '../../lib/utils.js';

export function MicButton({ phase, amplitude = 0, micEnabled = true, onToggle, onCancel }) {
  const processing = phase === 'processing';
  const listening = phase === 'listening';
  const speaking = phase === 'speaking';

  const handleClick = () => {
    if (processing) return;
    if (speaking) {
      onCancel?.();
      return;
    }
    onToggle?.();
  };

  const active = micEnabled && (listening || speaking);
  const innerScale = listening ? 1 + Math.min(amplitude * 0.2, 0.2) : 1;

  return (
    <div className="relative flex items-center justify-center">
      {listening && micEnabled && (
        <>
          <span
            aria-hidden
            className="absolute inset-0 rounded-full border animate-pulse-ring"
            style={{ borderColor: 'var(--accent)' }}
          />
          <span
            aria-hidden
            className="absolute inset-0 rounded-full border animate-pulse-ring"
            style={{ borderColor: 'var(--accent)', animationDelay: '1s' }}
          />
        </>
      )}

      <motion.button
        type="button"
        onClick={handleClick}
        disabled={processing}
        whileTap={{ scale: processing ? 1 : 0.94 }}
        className={cn(
          'touch-btn relative rounded-full flex items-center justify-center',
          'w-32 h-32 transition-colors',
          'focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-accent/50',
          processing && 'cursor-not-allowed'
        )}
        style={{
          background: active ? 'var(--accent)' : 'rgba(255, 255, 255, 0.08)',
          boxShadow: active
            ? '0 0 80px -10px var(--accent), inset 0 0 0 1px rgba(255,255,255,0.2)'
            : 'inset 0 0 0 1px rgba(255,255,255,0.1)',
        }}
        aria-label={
          speaking ? 'Interrupt' :
          processing ? 'Processing' :
          micEnabled ? 'Pause microphone' :
          'Resume microphone'
        }
      >
        <motion.div
          animate={{ scale: innerScale }}
          transition={{ type: 'spring', stiffness: 400, damping: 20 }}
          className="flex items-center justify-center"
        >
          <AnimatePresence mode="wait">
            {processing ? (
              <motion.span key="spin" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <Loader2 className="w-10 h-10 animate-spin" />
              </motion.span>
            ) : speaking ? (
              <motion.span key="stop" initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}>
                <Square className="w-9 h-9" fill="currentColor" />
              </motion.span>
            ) : micEnabled ? (
              <motion.span key="mic" initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}>
                <Mic className="w-10 h-10" />
              </motion.span>
            ) : (
              <motion.span key="mic-off" initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}>
                <MicOff className="w-10 h-10" />
              </motion.span>
            )}
          </AnimatePresence>
        </motion.div>
      </motion.button>
    </div>
  );
}

import { motion, AnimatePresence } from 'framer-motion';
import { ArrowUpRight } from 'lucide-react';

/**
 * FollowUpChips
 *
 * Horizontal row of 2-3 tappable suggestions after each response. Critical
 * for voice-first kiosks — visitors often don't know what else to ask, and
 * chips push the conversation forward without requiring them to speak.
 */

export function FollowUpChips({ suggestions = [], onPick }) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-3">
      <AnimatePresence>
        {suggestions.map((text, i) => (
          <motion.button
            key={text}
            type="button"
            onClick={() => onPick?.(text)}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ delay: i * 0.08, duration: 0.3 }}
            whileTap={{ scale: 0.97 }}
            className="touch-btn glass px-5 py-3 rounded-full text-ink hover:bg-white/10 flex items-center gap-2 text-base"
          >
            <span>{text}</span>
            <ArrowUpRight className="w-4 h-4 text-ink-soft" />
          </motion.button>
        ))}
      </AnimatePresence>
    </div>
  );
}

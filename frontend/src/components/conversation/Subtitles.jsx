import { motion, AnimatePresence } from 'framer-motion';
import { useEffect, useState } from 'react';

/**
 * Subtitles
 *
 * Displays the assistant's response as large, readable subtitles under the
 * avatar — essential for a voice-first kiosk where users in noisy
 * environments can't hear everything.
 *
 * Uses a word-by-word reveal synced roughly to natural speech pace (~3.5
 * words/sec) so subtitles don't race ahead of or lag behind the voice.
 *
 * Doesn't try to sync word-perfect to TTS timing — that would require
 * forced-alignment data we don't have from ElevenLabs. "Close enough" reads
 * extremely well in practice.
 */

const WORDS_PER_SEC = 3.5;

export function Subtitles({ text, role = 'assistant', revealTypewriter = true }) {
  const [visibleWords, setVisibleWords] = useState(0);

  useEffect(() => {
    if (!text || !revealTypewriter) {
      setVisibleWords(text?.split(' ').length || 0);
      return;
    }
    setVisibleWords(0);
    const words = text.split(' ');
    const intervalMs = 1000 / WORDS_PER_SEC;
    let i = 0;
    const id = setInterval(() => {
      i++;
      setVisibleWords(i);
      if (i >= words.length) clearInterval(id);
    }, intervalMs);
    return () => clearInterval(id);
  }, [text, revealTypewriter]);

  if (!text) return null;

  const words = text.split(' ');
  const isUser = role === 'user';

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={text.slice(0, 40)}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -12 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        className="max-w-4xl mx-auto text-center"
      >
        <p
          className={`text-3xl md:text-4xl leading-snug font-display ${
            isUser ? 'text-ink-soft' : 'text-ink'
          }`}
        >
          {words.map((word, i) => (
            <motion.span
              key={i}
              className="inline-block"
              initial={revealTypewriter ? { opacity: 0, y: 6 } : false}
              animate={
                revealTypewriter
                  ? { opacity: i < visibleWords ? 1 : 0.15, y: i < visibleWords ? 0 : 6 }
                  : { opacity: 1, y: 0 }
              }
              transition={{ duration: 0.25 }}
            >
              {word}
              {i < words.length - 1 && '\u00A0'}
            </motion.span>
          ))}
        </p>
      </motion.div>
    </AnimatePresence>
  );
}

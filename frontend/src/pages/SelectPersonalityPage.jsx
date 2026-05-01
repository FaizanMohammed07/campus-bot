import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { ChevronLeft, Loader2 } from 'lucide-react';
import { personalityApi } from '../services/api.js';
import { applyAccent } from '../lib/utils.js';

/**
 * SelectPersonalityPage
 *
 * Grid of persona cards. Each card is a large, tappable tile showing avatar,
 * name, title, and a one-line teaser. Hovering/focusing a card temporarily
 * paints the background accent color so visitors get a preview of the
 * upcoming conversation's visual identity.
 */

export function SelectPersonalityPage() {
  const navigate = useNavigate();
  const [list, setList] = useState(null);
  const [error, setError] = useState(null);
  const [hovered, setHovered] = useState(null);

  useEffect(() => {
    personalityApi
      .list()
      .then((data) => setList(data))
      .catch((err) => setError(err.message || 'Could not load personalities'));
  }, []);

  useEffect(() => {
    // Preview the hovered persona's accent color on the whole screen.
    if (hovered?.accentColor) applyAccent(hovered.accentColor);
    else applyAccent('#6366f1');
  }, [hovered]);

  return (
    <div className="min-h-screen aurora flex flex-col p-8 md:p-12">
      {/* Back button */}
      <button
        type="button"
        onClick={() => navigate('/')}
        className="touch-btn self-start glass px-4 py-3 rounded-full flex items-center gap-2 text-ink-soft hover:text-ink"
      >
        <ChevronLeft className="w-5 h-5" />
        <span className="text-sm">Back</span>
      </button>

      <div className="flex-1 flex flex-col items-center justify-center py-12">
        <motion.h2
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7 }}
          className="font-display text-5xl md:text-6xl font-semibold text-center mb-4"
        >
          Who would you like to meet?
        </motion.h2>
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.7, delay: 0.2 }}
          className="text-ink-soft text-lg mb-14 text-center max-w-xl"
        >
          Each person answers within their own expertise.
        </motion.p>

        {/* Loading */}
        {!list && !error && (
          <div className="flex items-center gap-3 text-ink-soft">
            <Loader2 className="w-5 h-5 animate-spin" />
            <span>Loading…</span>
          </div>
        )}

        {error && (
          <div className="glass rounded-2xl p-6 text-center max-w-md">
            <p className="text-ink">{error}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 text-sm underline text-ink-soft"
            >
              Try again
            </button>
          </div>
        )}

        {list && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 w-full max-w-6xl">
            {list.map((p, i) => (
              <PersonalityCard
                key={p.slug}
                personality={p}
                index={i}
                onHover={() => setHovered(p)}
                onBlur={() => setHovered(null)}
                onPick={() => {
                  applyAccent(p.accentColor);
                  navigate(`/talk/${p.slug}`);
                }}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function PersonalityCard({ personality, onPick, onHover, onBlur, index }) {
  const initials = personality.name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

  return (
    <motion.button
      type="button"
      onClick={onPick}
      onMouseEnter={onHover}
      onMouseLeave={onBlur}
      onFocus={onHover}
      onBlur={onBlur}
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: index * 0.08, ease: [0.22, 1, 0.36, 1] }}
      whileHover={{ y: -6 }}
      whileTap={{ scale: 0.97 }}
      className="touch-btn group relative glass rounded-3xl p-6 text-left overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30"
      style={{ boxShadow: `0 0 0 1px rgba(255,255,255,0.04), 0 20px 60px -20px ${personality.accentColor}40` }}
    >
      {/* Accent gradient wash that intensifies on hover */}
      <div
        aria-hidden
        className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none"
        style={{
          background: `radial-gradient(circle at 30% 0%, ${personality.accentColor}40, transparent 70%)`,
        }}
      />

      <div className="relative flex flex-col items-start gap-5">
        {/* Avatar */}
        <div
          className="w-24 h-24 rounded-full overflow-hidden ring-2 ring-white/10"
          style={{ boxShadow: `0 0 40px -10px ${personality.accentColor}` }}
        >
          {personality.avatarUrl ? (
            <img
              src={personality.avatarUrl}
              alt={personality.name}
              className="w-full h-full object-cover"
              onError={(e) => (e.currentTarget.style.display = 'none')}
            />
          ) : (
            <div
              className="w-full h-full flex items-center justify-center text-3xl font-display font-semibold text-white"
              style={{ background: `linear-gradient(135deg, ${personality.accentColor}, rgba(0,0,0,0.4))` }}
            >
              {initials}
            </div>
          )}
        </div>

        <div>
          <div className="text-xs uppercase tracking-widest text-ink-soft mb-1.5">
            {personality.title}
          </div>
          <div className="font-display text-2xl font-semibold text-ink">
            {personality.name}
          </div>
          {personality.department && (
            <div className="text-sm text-ink-soft mt-1">{personality.department}</div>
          )}
        </div>

        <p className="text-sm text-ink-soft line-clamp-3 min-h-[3.6em]">
          {personality.bio}
        </p>

        <div
          className="mt-2 inline-flex items-center gap-2 text-sm font-medium"
          style={{ color: personality.accentColor }}
        >
          Start conversation
          <span className="transition-transform group-hover:translate-x-1">→</span>
        </div>
      </div>
    </motion.button>
  );
}

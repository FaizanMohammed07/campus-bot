import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MessageCircle, X, Clock } from 'lucide-react';
import { adminApi } from '../../services/api.js';
import { formatTime } from '../../lib/utils.js';

export function AdminConversationsPage() {
  const [list, setList] = useState(null);
  const [selected, setSelected] = useState(null);
  const [full, setFull] = useState(null);

  useEffect(() => {
    adminApi.recentConversations().then(setList).catch(() => setList([]));
  }, []);

  useEffect(() => {
    if (!selected) {
      setFull(null);
      return;
    }
    adminApi.getConversation(selected._id).then(setFull);
  }, [selected]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold">Conversations</h1>
        <p className="text-ink-soft">Recent visitor sessions. Tap to see the full transcript.</p>
      </div>

      {!list ? (
        <div className="text-ink-soft">Loading…</div>
      ) : list.length === 0 ? (
        <div className="text-ink-dim text-sm">No conversations yet.</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {list.map((c) => (
            <button
              type="button"
              key={c._id}
              onClick={() => setSelected(c)}
              className="touch-btn glass rounded-xl p-4 text-left hover:bg-white/5 flex items-start gap-3"
            >
              <div className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center">
                <MessageCircle className="w-4 h-4 text-ink-soft" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-medium truncate">
                  {c.personalityId?.name || 'Unknown'}{' '}
                  <span className="text-ink-soft">· {c.personalityId?.title}</span>
                </div>
                <div className="text-xs text-ink-soft mt-0.5 flex items-center gap-2">
                  <Clock className="w-3 h-3" />
                  {new Date(c.createdAt).toLocaleString()}
                  <span>· {c.metadata?.turnCount || 0} turns</span>
                </div>
              </div>
            </button>
          ))}
        </div>
      )}

      <AnimatePresence>
        {selected && (
          <TranscriptDrawer
            conversation={full}
            loading={!full}
            onClose={() => setSelected(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function TranscriptDrawer({ conversation, loading, onClose }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex justify-end"
      onClick={onClose}
    >
      <motion.div
        initial={{ x: '100%' }}
        animate={{ x: 0 }}
        exit={{ x: '100%' }}
        transition={{ type: 'spring', damping: 28, stiffness: 280 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl bg-bg-elevated h-full overflow-auto nice-scroll"
      >
        <div className="sticky top-0 glass-strong border-b border-white/5 px-6 py-4 flex items-center justify-between">
          <div>
            <div className="font-display text-lg font-semibold">
              {conversation?.personalityId?.name || 'Conversation'}
            </div>
            {conversation && (
              <div className="text-xs text-ink-soft">
                {new Date(conversation.createdAt).toLocaleString()} ·{' '}
                {conversation.metadata?.turnCount || 0} turns
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-ink-soft hover:text-ink"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {loading ? (
            <div className="text-ink-soft">Loading transcript…</div>
          ) : conversation?.summary ? (
            <div className="glass rounded-xl p-4">
              <div className="text-xs uppercase tracking-widest text-ink-soft mb-1">Summary</div>
              <p className="text-sm">{conversation.summary}</p>
            </div>
          ) : null}

          {conversation?.messages?.map((m) => (
            <div
              key={m._id}
              className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`rounded-2xl px-4 py-3 max-w-[85%] ${
                  m.role === 'user'
                    ? 'bg-white/10 text-ink'
                    : 'glass text-ink'
                }`}
              >
                <div className="text-xs uppercase tracking-wider text-ink-soft mb-1 flex items-center gap-2">
                  {m.role === 'user' ? 'Visitor' : conversation.personalityId?.title || 'Persona'}
                  <span className="text-ink-dim">· {formatTime(m.createdAt)}</span>
                  {m.latencyMs && (
                    <span className="text-ink-dim">· {(m.latencyMs / 1000).toFixed(1)}s</span>
                  )}
                </div>
                <div className="text-sm leading-relaxed whitespace-pre-wrap">{m.content}</div>
              </div>
            </div>
          ))}
        </div>
      </motion.div>
    </motion.div>
  );
}

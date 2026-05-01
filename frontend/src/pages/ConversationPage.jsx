import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronLeft, X, Loader2, Wifi, WifiOff, AlertTriangle, Send } from 'lucide-react';
import { Avatar } from '../components/avatar/Avatar.jsx';
import { MicButton } from '../components/conversation/MicButton.jsx';
import { Subtitles } from '../components/conversation/Subtitles.jsx';
import { FollowUpChips } from '../components/conversation/FollowUpChips.jsx';
import { StructuredCard } from '../components/conversation/StructuredCard.jsx';
import { Visualizer } from '../components/conversation/Visualizer.jsx';
import { useConversationStore } from '../store/conversationStore.js';
import { personalityApi } from '../services/api.js';

export function ConversationPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const [draftText, setDraftText] = useState('');

  const {
    phase,
    amplitude,
    personality,
    messages,
    interimTranscript,
    followUps,
    structured,
    error,
    connected,
    lastLatencyMs,
    micEnabled,
    voiceSupported,
    startSession,
    endSession,
    cancelTurn,
    sendText,
    toggleMicEnabled,
    dismissError,
  } = useConversationStore();

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const p = await personalityApi.get(slug);
        if (!mounted) return;
        const ok = await startSession(p, {
          kioskId: import.meta.env.VITE_KIOSK_ID || 'kiosk-01',
          language: import.meta.env.VITE_DEFAULT_LANGUAGE || 'en',
        });
        if (!ok && mounted) navigate('/personalities');
      } catch {
        if (mounted) navigate('/personalities');
      }
    })();

    return () => {
      mounted = false;
      endSession();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  useEffect(() => {
    const lastMsg = messages[messages.length - 1];
    if (!lastMsg || phase !== 'idle') return;
    const timer = setTimeout(() => {
      endSession();
      navigate('/');
    }, 90_000);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages.length, phase]);

  const lastAssistantMessage = useMemo(
    () => [...messages].reverse().find((m) => m.role === 'assistant'),
    [messages]
  );
  const lastUserMessage = useMemo(
    () => [...messages].reverse().find((m) => m.role === 'user'),
    [messages]
  );

  const subtitleText =
    phase === 'listening' && interimTranscript
      ? interimTranscript
      : phase === 'processing' && lastUserMessage
      ? lastUserMessage.text
      : lastAssistantMessage?.text;

  const subtitleRole = phase === 'listening' || phase === 'processing' ? 'user' : 'assistant';

  if (!personality) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-ink-soft" />
      </div>
    );
  }

  const submitTextFallback = (event) => {
    event.preventDefault();
    const text = draftText.trim();
    if (!text) return;
    setDraftText('');
    sendText(text);
  };

  return (
    <div className="min-h-screen aurora flex flex-col relative overflow-hidden">
      <header className="flex items-center justify-between p-6">
        <button
          type="button"
          onClick={() => {
            endSession();
            navigate('/personalities');
          }}
          className="touch-btn glass px-4 py-3 rounded-full flex items-center gap-2 text-ink-soft hover:text-ink"
        >
          <ChevronLeft className="w-5 h-5" />
          <span className="text-sm">Switch person</span>
        </button>

        <div className="flex items-center gap-3">
          <div className="text-right hidden md:block">
            <div className="text-xs uppercase tracking-widest text-ink-soft">Talking to</div>
            <div className="font-medium">
              {personality.name} · <span className="text-ink-soft">{personality.title}</span>
            </div>
          </div>

          <ConnectionPill connected={connected} />

          <button
            type="button"
            onClick={() => {
              endSession();
              navigate('/');
            }}
            className="touch-btn glass w-12 h-12 rounded-full flex items-center justify-center text-ink-soft hover:text-ink"
            aria-label="End session"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </header>

      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="absolute top-24 left-1/2 -translate-x-1/2 z-50 glass-strong rounded-full px-5 py-3 flex items-center gap-3 text-sm"
          >
            <AlertTriangle className="w-4 h-4 text-amber-400" />
            <span className="text-ink">{error.message}</span>
            <button type="button" onClick={dismissError} className="text-ink-soft hover:text-ink ml-2">
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <main className="flex-1 flex flex-col items-center justify-center gap-10 px-6 pb-8">
        <Avatar personality={personality} phase={phase} amplitude={amplitude} size="lg" />

        <div className="w-full min-h-[8rem] flex items-center justify-center px-4">
          {subtitleText && (
            <Subtitles
              text={subtitleText}
              role={subtitleRole}
              revealTypewriter={subtitleRole === 'assistant'}
            />
          )}
        </div>

        <AnimatePresence>
          {structured && phase !== 'processing' && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              className="w-full"
            >
              <StructuredCard data={structured} />
            </motion.div>
          )}
        </AnimatePresence>

        {followUps.length > 0 && phase === 'idle' && (
          <FollowUpChips suggestions={followUps} onPick={(text) => sendText(text)} />
        )}
      </main>

      <footer className="flex flex-col items-center gap-4 pb-10 px-6">
        <Visualizer amplitude={amplitude} active={phase === 'listening' || phase === 'speaking'} />
        <MicButton
          phase={phase}
          amplitude={amplitude}
          micEnabled={micEnabled}
          onToggle={toggleMicEnabled}
          onCancel={cancelTurn}
        />

        <div className="text-xs text-ink-dim mt-2 min-h-4 text-center">
          {phase === 'idle' && micEnabled && 'Always listening. Start speaking naturally.'}
          {phase === 'idle' && !micEnabled && 'Microphone paused. Use text below or re-enable the mic.'}
          {phase === 'listening' && (interimTranscript ? 'Capturing speech in real time…' : 'Listening…')}
          {phase === 'processing' && 'Processing your request…'}
          {phase === 'speaking' && 'Assistant speaking. Tap to interrupt.'}
          {lastLatencyMs && phase === 'idle' && (
            <span className="ml-2 text-ink-dim/60">· {(lastLatencyMs / 1000).toFixed(1)}s</span>
          )}
        </div>

        <form
          onSubmit={submitTextFallback}
          className="w-full max-w-xl glass rounded-full px-3 py-2 flex items-center gap-2"
        >
          <input
            type="text"
            value={draftText}
            onChange={(event) => setDraftText(event.target.value)}
            placeholder={
              voiceSupported
                ? 'Type a question if voice is noisy right now…'
                : 'Voice unavailable. Type your question…'
            }
            className="flex-1 bg-transparent outline-none text-ink placeholder:text-ink-dim px-3"
          />
          <button
            type="submit"
            className="touch-btn w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center"
            aria-label="Send text question"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </footer>
    </div>
  );
}

function ConnectionPill({ connected }) {
  return (
    <div
      className={`glass rounded-full px-3 py-2 flex items-center gap-2 text-xs ${
        connected ? 'text-emerald-400' : 'text-rose-400'
      }`}
    >
      {connected ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
      <span>{connected ? 'Online' : 'Reconnecting…'}</span>
    </div>
  );
}

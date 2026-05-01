import { create } from 'zustand';
import { socketClient } from '../services/socket.js';
import { StreamingAudioPlayer } from '../services/audioPlayer.js';
import { BrowserSpeechPlayer } from '../services/browserSpeech.js';
import { ContinuousVoiceInput } from '../services/continuousVoiceInput.js';
import { AssemblyAIStreamingClient } from '../services/assemblyaiStreamingClient.js';
import { applyAccent } from '../lib/utils.js';

let audioPlayer = null;
let browserSpeechPlayer = null;
let voiceInput = null;
let streamingClient = null;
let socketSubscriptions = [];
let pendingSpeechTimeout = null;
let resumeListeningTimeout = null;
let pendingStreamingFinalize = false;
let pendingStreamingChunks = [];

const clearPendingSpeechTimeout = () => {
  if (pendingSpeechTimeout) {
    window.clearTimeout(pendingSpeechTimeout);
    pendingSpeechTimeout = null;
  }
};

const clearResumeListeningTimeout = () => {
  if (resumeListeningTimeout) {
    window.clearTimeout(resumeListeningTimeout);
    resumeListeningTimeout = null;
  }
};

const unsubscribeAll = () => {
  socketSubscriptions.forEach((fn) => fn?.());
  socketSubscriptions = [];
};

export const useConversationStore = create((set, get) => ({
  sessionId: null,
  personality: null,
  phase: 'idle',
  amplitude: 0,
  connected: false,
  micEnabled: true,
  voiceSupported: ContinuousVoiceInput.isSupported(),

  messages: [],
  interimTranscript: '',
  followUps: [],
  structured: null,
  error: null,
  lastLatencyMs: null,

  async connect() {
    if (socketClient.isConnected()) {
      set({ connected: true });
      return;
    }
    try {
      await socketClient.connect();
      set({ connected: true });
      get()._attachSocketHandlers();
    } catch (err) {
      set({ error: { code: 'CONNECT_FAILED', message: err.message }, connected: false });
    }
  },

  _attachSocketHandlers() {
    unsubscribeAll();
    socketSubscriptions = [
      socketClient.on('state', ({ state: phase }) => {
        if (phase === 'processing' || phase === 'speaking') {
          get()._pauseVoiceLoop();
        }
        if (phase === 'idle') {
          get()._resumeVoiceLoop(180);
        }
        set({ phase });
      }),
      socketClient.on('response:text', (payload) => {
        set((s) => ({
          messages: [
            ...s.messages,
            {
              id: `a-${Date.now()}`,
              role: 'assistant',
              text: payload.text,
              createdAt: new Date().toISOString(),
              structured: payload.structured,
              source: payload.source,
            },
          ],
          followUps: payload.followUps || [],
          structured: payload.structured || null,
          lastLatencyMs: payload.latencyMs,
        }));

        clearPendingSpeechTimeout();
        pendingSpeechTimeout = window.setTimeout(() => {
          pendingSpeechTimeout = null;
          get()._speakWithBrowserFallback(payload.text);
        }, 900);
      }),
      socketClient.on('audio:start', () => {
        clearPendingSpeechTimeout();
        browserSpeechPlayer?.stop();
        get()._pauseVoiceLoop();

        audioPlayer?.stop();
        audioPlayer = new StreamingAudioPlayer({
          onAmplitude: (amp) => set({ amplitude: amp }),
          onEnd: () => {
            set({ amplitude: 0 });
            get()._resumeVoiceLoop(220);
          },
        });
        audioPlayer.start();
      }),
      socketClient.on('audio:chunk', (chunk) => {
        audioPlayer?.pushChunk(chunk);
      }),
      socketClient.on('audio:end', () => {
        audioPlayer?.finish();
      }),
      socketClient.on('error', (err) => {
        clearPendingSpeechTimeout();
        get()._stopStreamingClient();
        browserSpeechPlayer?.stop();
        set({ error: err, phase: 'idle', amplitude: 0, interimTranscript: '' });
        get()._resumeVoiceLoop(800);
        window.setTimeout(() => {
          const cur = get().error;
          if (cur === err) set({ error: null });
        }, 5000);
      }),
      socketClient.on('disconnect', () => set({ connected: false })),
      socketClient.on('connect', () => set({ connected: true })),
    ];
  },

  async startSession(personality, { kioskId = '', language = 'en' } = {}) {
    await get().connect();
    applyAccent(personality.accentColor);

    const ack = await socketClient.emitAck('session:start', {
      personalitySlug: personality.slug,
      language,
      kioskId,
    });
    if (!ack?.ok) {
      set({ error: { code: 'SESSION_FAILED', message: ack?.error || 'Could not start session' } });
      return false;
    }

    set({
      sessionId: ack.sessionId,
      personality,
      phase: 'idle',
      messages: [
        {
          id: `greet-${Date.now()}`,
          role: 'assistant',
          text: personality.greeting,
          createdAt: new Date().toISOString(),
        },
      ],
      followUps: [],
      structured: null,
      interimTranscript: '',
      error: null,
    });

    await get()._ensureVoiceLoop();
    get()._speakWithBrowserFallback(personality.greeting, { force: true });
    return true;
  },

  async endSession() {
    clearPendingSpeechTimeout();
    clearResumeListeningTimeout();
    get()._pauseVoiceLoop();
    get()._stopStreamingClient();

    audioPlayer?.stop();
    browserSpeechPlayer?.stop();
    audioPlayer = null;
    browserSpeechPlayer = null;

    await voiceInput?.stop?.();
    voiceInput = null;

    if (get().sessionId) {
      await socketClient.emitAck('session:end', {});
    }

    set({
      sessionId: null,
      personality: null,
      messages: [],
      phase: 'idle',
      followUps: [],
      structured: null,
      interimTranscript: '',
      amplitude: 0,
      error: null,
    });
  },

  sendText(text) {
    if (!text?.trim()) return;
    clearPendingSpeechTimeout();
    get()._pauseVoiceLoop();
    get()._stopStreamingClient();
    set((s) => ({
      messages: [
        ...s.messages,
        { id: `u-${Date.now()}`, role: 'user', text, createdAt: new Date().toISOString() },
      ],
      interimTranscript: '',
      phase: 'processing',
    }));
    socketClient.emit('text:turn', { text });
  },

  cancelTurn() {
    clearPendingSpeechTimeout();
    socketClient.emit('turn:cancel');
    audioPlayer?.stop();
    browserSpeechPlayer?.stop();
    get()._stopStreamingClient();
    set({ phase: 'idle', amplitude: 0, interimTranscript: '' });
    get()._resumeVoiceLoop(300);
  },

  toggleMicEnabled() {
    const next = !get().micEnabled;
    set({ micEnabled: next, interimTranscript: '', amplitude: 0 });
    if (!next) {
      get()._pauseVoiceLoop();
      get()._stopStreamingClient();
      browserSpeechPlayer?.stop();
      set({ phase: 'idle' });
      return;
    }
    get()._resumeVoiceLoop(180);
  },

  dismissError: () => set({ error: null }),

  async _ensureVoiceLoop() {
    if (voiceInput || !ContinuousVoiceInput.isSupported()) {
      if (!ContinuousVoiceInput.isSupported()) set({ voiceSupported: false });
      return;
    }

    try {
      voiceInput = new ContinuousVoiceInput({
        sampleRate: 16000,
        endSilenceMs: 1050,
        maxUtteranceMs: 12000,
        onAmplitude: (amp) => {
          const phase = get().phase;
          if (phase === 'listening' || phase === 'speaking') {
            set({ amplitude: amp });
          }
        },
        onSpeechStart: async ({ prerollChunks }) => {
          if (!get().sessionId || !get().micEnabled) return;
          if (get().phase === 'processing' || get().phase === 'speaking') return;

          clearPendingSpeechTimeout();
          pendingStreamingFinalize = false;
          pendingStreamingChunks = [];
          browserSpeechPlayer?.stop();
          get()._stopStreamingClient();
          set({ phase: 'listening', interimTranscript: '', error: null });

          const ack = await socketClient.emitAck('stt:token', {
            expiresInSeconds: 60,
            maxSessionDurationSeconds: 300,
          });
          if (!ack?.ok || !ack?.data) {
            set({
              error: { code: 'STT_CONNECT_FAILED', message: ack?.error || 'Could not start speech recognition' },
              phase: 'idle',
            });
            get()._resumeVoiceLoop(1200);
            return;
          }

          const client = new AssemblyAIStreamingClient({
            onPartialTranscript: ({ text, endOfTurn }) => {
              set({ interimTranscript: text, phase: endOfTurn ? 'processing' : 'listening' });
            },
            onFinalTranscript: (text) => {
              if (streamingClient === client) streamingClient = null;
              const transcript = (text || '').trim();
              if (!transcript) {
                set({ phase: 'idle', interimTranscript: '', amplitude: 0 });
                get()._resumeVoiceLoop(250);
                return;
              }

              set((s) => ({
                messages: [
                  ...s.messages,
                  {
                    id: `u-${Date.now()}`,
                    role: 'user',
                    text: transcript,
                    createdAt: new Date().toISOString(),
                  },
                ],
                interimTranscript: '',
                phase: 'processing',
                amplitude: 0,
              }));

              get()._pauseVoiceLoop();
              socketClient.emit('text:turn', { text: transcript });
            },
            onError: (err) => {
              if (streamingClient === client) streamingClient = null;
              set({
                error: { code: 'STT_STREAM_FAILED', message: err.message || 'Speech recognition stream failed' },
                phase: 'idle',
                interimTranscript: '',
                amplitude: 0,
              });
              get()._resumeVoiceLoop(1200);
            },
            onClose: () => {
              if (streamingClient === client) streamingClient = null;
            },
          });

          streamingClient = client;
          try {
            await client.connect(ack.data);
            prerollChunks.forEach((chunk) => client.sendAudio(chunk));
            pendingStreamingChunks.forEach((chunk) => client.sendAudio(chunk));
            pendingStreamingChunks = [];
            if (pendingStreamingFinalize) {
              client.requestFinalize();
            }
          } catch (err) {
            if (streamingClient === client) streamingClient = null;
            set({
              error: { code: 'STT_STREAM_FAILED', message: err.message || 'Speech recognition stream failed' },
              phase: 'idle',
              interimTranscript: '',
            });
            get()._resumeVoiceLoop(1200);
          }
        },
        onAudioFrame: (chunk) => {
          if (streamingClient) {
            streamingClient.sendAudio(chunk);
            return;
          }
          if (get().phase === 'listening') {
            pendingStreamingChunks.push(chunk);
            if (pendingStreamingChunks.length > 12) pendingStreamingChunks.shift();
          }
        },
        onSpeechEnd: () => {
          pendingStreamingFinalize = true;
          streamingClient?.requestFinalize();
        },
      });

      await voiceInput.start();
      set({ voiceSupported: true });
      get()._resumeVoiceLoop(450);
    } catch (err) {
      set({
        voiceSupported: false,
        error: { code: 'MIC_DENIED', message: err.message || 'Microphone permission denied' },
      });
    }
  },

  _pauseVoiceLoop() {
    clearResumeListeningTimeout();
    voiceInput?.pauseDetection({ hard: true });
  },

  _resumeVoiceLoop(delayMs = 0) {
    clearResumeListeningTimeout();
    if (!voiceInput || !get().micEnabled || !get().sessionId) return;
    resumeListeningTimeout = window.setTimeout(() => {
      if (get().phase === 'idle') {
        voiceInput.resumeDetection();
      }
    }, delayMs);
  },

  _stopStreamingClient() {
    pendingStreamingFinalize = false;
    pendingStreamingChunks = [];
    if (streamingClient) {
      streamingClient.close();
      streamingClient = null;
    }
  },

  _speakWithBrowserFallback(text, { force = false } = {}) {
    if (!text?.trim() || !BrowserSpeechPlayer.isSupported()) return false;
    if (!force && audioPlayer) return false;

    get()._pauseVoiceLoop();

    if (!browserSpeechPlayer) {
      browserSpeechPlayer = new BrowserSpeechPlayer({
        onStart: () => set({ phase: 'speaking' }),
        onEnd: () => {
          set({ phase: 'idle', amplitude: 0 });
          get()._resumeVoiceLoop(250);
        },
        onError: () => {
          set({ phase: 'idle', amplitude: 0 });
          get()._resumeVoiceLoop(250);
        },
        onAmplitude: (amp) => set({ amplitude: amp }),
      });
    }

    const personality = get().personality;
    const rawLang =
      personality?.voice?.languageCode ||
      personality?.languages?.[0] ||
      import.meta.env.VITE_DEFAULT_LANGUAGE ||
      'en';
    const lang = rawLang.includes('-') ? rawLang : `${rawLang}-IN`;

    return browserSpeechPlayer.speak(text, { lang });
  },
}));

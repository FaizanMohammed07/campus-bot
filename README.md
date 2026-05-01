# Smart Campus AI Assistant

Production-grade AI-powered interactive digital assistant for smart campus kiosks. Users interact via voice or touch and converse with digital personalities (Chairman, Principal, HOD, Student Guide, etc.) that answer questions about the college — courses, admissions, facilities, events — with cloned voices, live avatars, and sub-2-second response latency.

## What's in the box

- **Kiosk frontend** — React 18 + Vite + Tailwind + Framer Motion. Full-screen, voice-first UI with animated avatar, streaming subtitles, structured-data cards (tables, stats, step lists), follow-up chips, connection indicator, and 90-second idle auto-reset.
- **Node backend** — Express + Socket.IO. Modular service layer: AI orchestrator, knowledge retrieval (RAG), personality engine, voice pipeline (Whisper STT + ElevenLabs TTS with streaming), conversation service with rolling summarization.
- **Admin panel** — JWT-authenticated dashboard with analytics, personality CRUD, knowledge-base editor, conversation transcript browser.
- **Reliability** — primary→fallback→offline LLM chain, Redis with in-memory fallback, typed errors, rate limits, health checks, graceful shutdown.
- **Deployment** — docker-compose with nginx reverse proxy, multi-stage Dockerfiles, non-root containers, healthchecks.

## Architecture

```
┌────────────────┐    WebSocket + REST   ┌──────────────────┐    ┌──────────────┐
│  Kiosk (React) │ ───────────────────►  │ Node + Socket.IO │ ─► │  OpenRouter  │
│   nginx SPA    │ ◄───────────────────  │     Express      │    │   Whisper    │
└────────────────┘  streaming mp3 audio  └────────┬─────────┘    │ ElevenLabs   │
                                                  │              └──────────────┘
                                         ┌────────┴────────┐
                                         │ MongoDB + Redis │
                                         └─────────────────┘
```

### Backend layering

```
Route  →  Controller  →  Service  →  Model
                      ↘  aiOrchestrator  →  llmProvider  (primary → fallback → offline)
                      ↘  sttService      →  Whisper
                      ↘  ttsService      →  ElevenLabs (streaming)
                      ↘  knowledgeService  (text-index RAG)
                      ↘  personalityService  (cached + prompt builder)
```

Every external dependency sits behind a service interface. Redis has an in-memory fallback. The LLM has primary → fallback → static offline. The kiosk **never shows a hard failure** — degraded is always an option.

### Socket.IO protocol

```
client → server:   session:start, voice:start, voice:chunk, voice:end,
                   text:turn, turn:cancel, session:end
server → client:   session:ready, state (idle|listening|thinking|speaking),
                   transcript, response:text, audio:start/chunk/end, error
```

The server is authoritative for `state` — the UI mirrors it, so avatar, mic button, and subtitles stay perfectly in sync.

## Getting started

```bash
# 1. Backend
cd backend
cp .env.example .env           # fill in OPENROUTER_API_KEY, ASSEMBLYAI_API_KEY or OPENAI_API_KEY, ELEVENLABS_API_KEY, JWT_SECRET
npm install
npm run seed                   # seeds 4 personalities + 12 knowledge entries + default admin
npm run dev                    # http://localhost:4000

# 2. Frontend (new terminal)
cd ../frontend
cp .env.example .env
npm install
npm run dev                    # http://localhost:5173
```

Default admin credentials after seeding: `admin@college.edu` / `admin123` — **change these immediately.** Admin panel is at `/admin`.

## Environment

### Backend (`backend/.env`)

| Key | Purpose |
|---|---|
| `PORT` | HTTP port (default 4000) |
| `MONGO_URI` | MongoDB connection string |
| `REDIS_URL` | Redis URL (optional — in-memory fallback if omitted) |
| `JWT_SECRET` | Admin JWT signing secret (≥16 chars) |
| `OPENROUTER_API_KEY` | OpenRouter key for LLM calls |
| `OPENROUTER_MODEL` | Primary model, e.g. `anthropic/claude-3.5-sonnet` |
| `OPENROUTER_FALLBACK_MODEL` | Fallback model, e.g. `openai/gpt-4o-mini` |
| `STT_PROVIDER` | `auto`, `assemblyai`, or `openai` |
| `ASSEMBLYAI_API_KEY` | Preferred STT provider for kiosk speech recognition |
| `OPENAI_API_KEY` | Optional OpenAI Whisper fallback for STT |
| `ELEVENLABS_API_KEY` | For TTS / voice cloning |
| `ELEVENLABS_MODEL` | TTS model (default `eleven_turbo_v2_5` — fastest) |
| `RATE_LIMIT_PER_MIN` | Per-IP cap (default 60) |
| `MAX_CONVERSATION_TURNS` | Window before rolling-summary kicks in (default 20) |
| `SESSION_TTL_SECONDS` | Redis session TTL (default 1800) |
| `CORS_ORIGIN` | Allowed frontend origin |

### Frontend (`frontend/.env`)

| Key | Purpose |
|---|---|
| `VITE_API_URL` | Backend base URL |
| `VITE_WS_URL` | WebSocket URL |
| `VITE_KIOSK_ID` | Unique ID baked into analytics |
| `VITE_DEFAULT_LANGUAGE` | Default session language |

## Deployment

### Docker (recommended)

```bash
cp .env.example .env           # root-level env for compose
docker compose up -d --build
# then, one-time:
docker compose exec backend npm run seed
```

`docker-compose.yml` provisions Mongo, Redis, backend, and the nginx-served frontend. The frontend container is the single public entry point — it proxies `/api` and `/socket.io` to the backend, so there's no CORS concern in production.

Put a TLS terminator (Caddy / nginx / Cloudflare) in front of port 8080. The kiosk runs over WSS/HTTPS — microphone access requires a secure origin.

### Kiosk mode

```
chromium --kiosk --app=https://kiosk.college.edu \
         --autoplay-policy=no-user-gesture-required \
         --use-fake-ui-for-media-stream=false \
         --disable-pinch --overscroll-history-navigation=0
```

### Production checklist

- [ ] Rotate `JWT_SECRET` to a long random value
- [ ] Change default admin password (`admin@college.edu` / `admin123`)
- [ ] Configure ElevenLabs voice IDs per personality in the admin panel (blank voice = text-only mode for that persona)
- [ ] Put backend behind a TLS proxy with edge rate limiting
- [ ] Enable MongoDB auth + network isolation (compose binds Mongo to `127.0.0.1` by default)
- [ ] Set `NODE_ENV=production`
- [ ] Monitor `/api/health` from your uptime platform — reports Mongo + Redis + provider readiness
- [ ] Review `knowledgeScopes` on each personality — controls what each persona will answer
- [ ] Tune per-personality `voice.stability` / `similarityBoost` / `style` (admin panel sliders)

## Project layout

```
smart-campus/
├── backend/
│   ├── Dockerfile
│   └── src/
│       ├── server.js                    # HTTP + Socket.IO bootstrap, graceful shutdown
│       ├── app.js                       # Express factory (helmet, cors, compression, routes)
│       ├── config/
│       │   ├── index.js                 # Zod-validated env loader
│       │   └── database.js              # Mongo + Redis (with in-memory fallback)
│       ├── models/                      # Personality, KnowledgeEntry, Conversation, Admin
│       ├── services/
│       │   ├── ai/
│       │   │   ├── orchestrator.service.js   # The brain — RAG + persona + LLM + sanitization
│       │   │   ├── llm.provider.js           # OpenRouter with primary→fallback→offline
│       │   │   └── safety.js                 # Prompt-injection defense + TTS-safe output
│       │   ├── voice/
│       │   │   ├── stt.service.js            # Whisper via OpenAI (multipart)
│       │   │   └── tts.service.js            # ElevenLabs streaming
│       │   ├── knowledge/knowledge.service.js     # Text-index RAG, scope-gated
│       │   ├── personality/personality.service.js # Persona cache + prompt builder
│       │   └── conversation/conversation.service.js # Session lifecycle + rolling summary
│       ├── controllers/                 # personality, conversation, knowledge, auth, analytics
│       ├── routes/                      # Thin route definitions, zod validation per endpoint
│       ├── middlewares/                 # auth (JWT), rate limits (3 tiers), validate, error
│       ├── sockets/gateway.js           # Real-time voice + conversation protocol
│       ├── utils/                       # logger, errors, http helpers
│       └── seeders/seed.js              # 4 personalities + 12 KB entries + default admin
├── frontend/
│   ├── Dockerfile
│   ├── nginx.conf                       # SPA + API proxy + WebSocket upgrade
│   └── src/
│       ├── App.jsx                      # Router
│       ├── main.jsx
│       ├── index.css                    # Tailwind + CSS vars for per-persona theming
│       ├── pages/
│       │   ├── WelcomePage.jsx          # Idle/attract screen
│       │   ├── SelectPersonalityPage.jsx # Persona grid with accent-color preview
│       │   ├── ConversationPage.jsx     # Main kiosk surface
│       │   └── admin/                   # Login, Dashboard, Personalities, Knowledge, Conversations
│       ├── components/
│       │   ├── avatar/Avatar.jsx        # Halo + pulse rings + portrait + shimmer + label
│       │   └── conversation/
│       │       ├── MicButton.jsx        # Oversized, state-aware, amplitude-reactive
│       │       ├── Subtitles.jsx        # Word-by-word reveal synced to speech pace
│       │       ├── FollowUpChips.jsx    # Tappable suggestions after each response
│       │       ├── StructuredCard.jsx   # Renders tables/lists/stats from KB payloads
│       │       └── Visualizer.jsx       # Animated bars driven by amplitude
│       ├── services/
│       │   ├── api.js                   # Axios client + typed API modules
│       │   ├── socket.js                # Socket.IO client wrapper
│       │   ├── voiceRecorder.js         # MediaRecorder → chunks + live amplitude
│       │   └── audioPlayer.js           # MSE streaming mp3 playback + amplitude analysis
│       ├── store/
│       │   ├── conversationStore.js     # Zustand — session/phase/messages state machine
│       │   └── adminStore.js            # Admin auth state
│       └── lib/utils.js                 # cn(), applyAccent(), formatTime()
├── docker-compose.yml
└── README.md
```

## Key design choices

**Server-authoritative UI state.** The kiosk never guesses whether it's listening, thinking, or speaking — the backend emits `state` events and the UI mirrors them. No drift, no race conditions.

**Streaming TTS.** ElevenLabs audio is piped byte-by-byte through the socket into MediaSource Extensions on the client. Persona starts speaking ~300ms after the LLM finishes, not after full mp3 synthesis. On browsers without MSE, we gracefully fall back to Blob-based playback.

**Persona-shaped prompts.** The system prompt is built in one place (`personalityService.buildSystemPrompt`) with tone guide, scope restrictions, injection defenses, and TTS-friendly brevity rules. Changing persona voice is a prompt change, not a code change.

**Rolling summarization.** Long conversations are summarized into 2–3 sentences once they exceed the turn window, so context stays coherent across 30+ turn sessions without blowing LLM context.

**Fail-safe retrieval.** Knowledge search uses Mongo's text index. If no entries match, fall back to priority-ranked scope entries rather than returning nothing. Persona grounding on *something* beats grounding on *nothing*.

**Text-index RAG, not vectors.** For ~500 curated FAQs, a text index retrieves in <20ms and is trivially auditable. Swap `knowledgeService.retrieve()` for an embedding implementation later if recall becomes the bottleneck — the interface stays identical.

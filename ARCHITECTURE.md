# CEFR Speaking Proficiency Exam - System Architecture

> Version 2.0 | Last updated: 2026-04-14

---

## Table of Contents

1. [Overview](#1-overview)
2. [Tech Stack Decisions](#2-tech-stack-decisions)
3. [Folder Structure](#3-folder-structure)
4. [Data Flow & Session Lifecycle](#4-data-flow--session-lifecycle)
5. [State Machine](#5-state-machine)
6. [API Contracts](#6-api-contracts)
7. [WebSocket Protocol](#7-websocket-protocol)
8. [CEFR Scoring Rubric](#8-cefr-scoring-rubric)
9. [Claude API Prompts](#9-claude-api-prompts)
10. [Frontend Component Architecture](#10-frontend-component-architecture)
11. [Backend Module Architecture](#11-backend-module-architecture)
12. [Avatar System](#12-avatar-system)
13. [Audio Pipeline](#13-audio-pipeline)
14. [Environment Variables](#14-environment-variables)
15. [Deployment](#15-deployment)
16. [Security](#16-security)
17. [Testing Strategy](#17-testing-strategy)
18. [ADRs](#18-architectural-decision-records)

---

## 1. Overview

A Progressive Web App that conducts CEFR-level speaking proficiency exams in Romanian, Polish, and Italian. A realistic talking avatar asks questions, the user responds via microphone, and the system evaluates spoken answers against CEFR criteria using Claude as the AI examiner.

### High-Level Architecture

```
┌──────────────────────────────────────────────────────────┐
│                     FRONTEND (React PWA)                 │
│  ┌─────────┐ ┌──────────┐ ┌──────────┐ ┌─────────────┐  │
│  │ Avatar  │ │ Audio    │ │ Exam     │ │ Results     │  │
│  │ Face    │ │ Recorder │ │ Provider │ │ Dashboard   │  │
│  └────┬────┘ └────┬─────┘ └────┬─────┘ └──────┬──────┘  │
│       │           │            │               │         │
│       └───────────┼────────────┼───────────────┘         │
│                   │  WebSocket + REST                    │
└───────────────────┼──────────────────────────────────────┘
                    │  HTTPS / WSS
┌───────────────────┼──────────────────────────────────────┐
│                BACKEND (FastAPI)                          │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌────────────┐  │
│  │ Session  │ │ Exam     │ │ Scoring  │ │ Audio      │  │
│  │ Manager  │ │ Engine   │ │ Engine   │ │ Pipeline   │  │
│  └────┬─────┘ └────┬─────┘ └────┬─────┘ └─────┬──────┘  │
│       │            │            │              │         │
│  ┌────┴────┐  ┌────┴────┐ ┌────┴────┐  ┌──────┴──────┐  │
│  │ SQLite  │  │ Claude  │ │ Rubric  │  │ Whisper API │  │
│  │ Store   │  │ API     │ │ System  │  │ ElevenLabs  │  │
│  └─────────┘  └─────────┘ └─────────┘  └─────────────┘  │
└──────────────────────────────────────────────────────────┘
```

### Supported Languages

| Code | Language  | CEFR Levels |
|------|-----------|-------------|
| `ro` | Romanian | A1 - C2     |
| `pl` | Polish   | A1 - C2     |
| `it` | Italian  | A1 - C2     |

---

## 2. Tech Stack Decisions

### Frontend
| Technology | Purpose | Rationale |
|------------|---------|-----------|
| React 18 | UI framework | Component model, ecosystem, PWA support |
| TypeScript | Type safety | Compile-time error detection for complex state |
| Vite | Build tool | Fast HMR, optimized production builds |
| TailwindCSS | Styling | Utility-first, no CSS file management overhead |
| Framer Motion | Animations | Declarative animation API for avatar/score transitions |
| Zustand | State management | Lightweight, no boilerplate, works with state machines |
| Vitest | Unit testing | Vite-native, fast, Jest-compatible API |
| Playwright | E2E testing | Cross-browser, reliable, good for audio mocking |

### Backend
| Technology | Purpose | Rationale |
|------------|---------|-----------|
| FastAPI | Web framework | Async-native, WebSocket support, auto OpenAPI docs |
| Python 3.11+ | Runtime | asyncio performance improvements, ExceptionGroup |
| Pydantic v2 | Validation | Model validation for all API contracts |
| httpx | HTTP client | Async client for Claude, Whisper, ElevenLabs APIs |
| python-multipart | File uploads | Audio file upload handling |
| SQLite + aiosqlite | Storage | Zero-config persistence, sufficient for single-instance |
| websockets | WS transport | FastAPI built-in WebSocket support |
| pytest + pytest-asyncio | Testing | Async test support |

### External APIs
| API | Primary Use | Fallback |
|-----|-------------|----------|
| Claude API (Anthropic) | Question generation + CEFR evaluation | None (core) |
| OpenAI Whisper API | Speech-to-text | None (core) |
| ElevenLabs API | Text-to-speech | Web Speech API (browser) |
| HeyGen LiveAvatar API | Realistic talking avatar | Animated SVG avatar |

---

## 3. Folder Structure

```
cefr-speaking-exam/
├── ARCHITECTURE.md
├── .env.example
├── docker/
│   └── docker-compose.yml
│
├── frontend/
│   ├── package.json
│   ├── tsconfig.json
│   ├── vite.config.ts
│   ├── index.html
│   ├── public/
│   │   ├── manifest.json
│   │   ├── sw.js
│   │   └── icons/
│   └── src/
│       ├── main.tsx
│       ├── App.tsx
│       ├── vite-env.d.ts
│       ├── components/
│       │   ├── avatar/
│       │   │   ├── AvatarFace.tsx          # HeyGen / SVG switch
│       │   │   ├── HeyGenAvatar.tsx        # HeyGen LiveAvatar integration
│       │   │   ├── SvgAvatar.tsx           # Animated SVG fallback
│       │   │   └── AvatarMouthSync.tsx     # Lip-sync animation driver
│       │   ├── audio/
│       │   │   ├── AudioRecorder.tsx       # MediaRecorder wrapper
│       │   │   ├── WaveformVisualizer.tsx  # Canvas waveform
│       │   │   └── AudioPermission.tsx     # Mic permission gate
│       │   ├── exam/
│       │   │   ├── ExamShell.tsx           # Main exam layout
│       │   │   ├── LanguageSelect.tsx      # Language picker
│       │   │   ├── LevelSelect.tsx         # CEFR level picker / auto-detect
│       │   │   ├── QuestionDisplay.tsx     # Current question text
│       │   │   ├── TranscriptionOverlay.tsx# Real-time STT display
│       │   │   ├── FeedbackPanel.tsx       # Per-round feedback
│       │   │   └── ExamTimer.tsx           # Round timer
│       │   ├── results/
│       │   │   ├── ResultsDashboard.tsx    # Final score view
│       │   │   ├── CEFRGauge.tsx           # Animated gauge (A1-C2)
│       │   │   ├── RadarChart.tsx          # Skill radar chart
│       │   │   ├── MetricBreakdown.tsx     # Per-metric detail cards
│       │   │   └── HistoryList.tsx         # Past exam results
│       │   └── shared/
│       │       ├── Button.tsx
│       │       ├── Card.tsx
│       │       ├── LoadingSpinner.tsx
│       │       ├── ErrorBoundary.tsx
│       │       └── Layout.tsx
│       ├── stores/
│       │   ├── examStore.ts               # Zustand exam state machine
│       │   ├── audioStore.ts              # Audio recording state
│       │   └── settingsStore.ts           # User preferences
│       ├── hooks/
│       │   ├── useExamSession.ts          # REST session management
│       │   ├── useWebSocket.ts            # WS connection management
│       │   ├── useAudioRecorder.ts        # MediaRecorder hook
│       │   ├── useSpeechSynthesis.ts      # TTS with ElevenLabs/fallback
│       │   └── useAvatar.ts              # Avatar lifecycle hook
│       ├── services/
│       │   ├── api.ts                     # HTTP client (fetch wrapper)
│       │   ├── wsClient.ts               # WebSocket client
│       │   └── audioEncoder.ts            # Audio encoding utilities
│       ├── types/
│       │   ├── exam.ts                    # Exam-related types
│       │   ├── cefr.ts                    # CEFR scoring types
│       │   ├── api.ts                     # API request/response types
│       │   └── ws.ts                      # WebSocket message types
│       ├── utils/
│       │   ├── cefrLevel.ts               # Score-to-level mapping
│       │   └── formatters.ts              # Display formatting
│       └── styles/
│           └── globals.css                # Tailwind base + custom
│
├── backend/
│   ├── requirements.txt
│   ├── Dockerfile
│   ├── main.py                            # FastAPI app entry point
│   ├── config.py                          # Settings from env vars
│   ├── models/
│   │   ├── __init__.py
│   │   ├── session.py                     # ExamSession Pydantic model
│   │   ├── question.py                    # Question models
│   │   ├── answer.py                      # Answer + transcription models
│   │   ├── scoring.py                     # CEFR scoring models
│   │   └── enums.py                       # Language, Level, ExamState enums
│   ├── routers/
│   │   ├── __init__.py
│   │   ├── session.py                     # /api/session/* endpoints
│   │   ├── tts.py                         # /api/tts/* endpoints
│   │   └── ws.py                          # WebSocket endpoint
│   ├── services/
│   │   ├── __init__.py
│   │   ├── exam_engine.py                 # Exam orchestration logic
│   │   ├── claude_service.py              # Claude API integration
│   │   ├── whisper_service.py             # Whisper STT integration
│   │   ├── tts_service.py                 # ElevenLabs TTS integration
│   │   ├── scoring_engine.py              # CEFR scoring logic
│   │   └── avatar_service.py             # HeyGen API integration
│   ├── prompts/
│   │   ├── __init__.py
│   │   ├── question_generation.py         # Question generation prompts
│   │   ├── answer_evaluation.py           # Answer evaluation prompts
│   │   └── adaptive_difficulty.py         # Difficulty adjustment prompts
│   ├── store/
│   │   ├── __init__.py
│   │   ├── database.py                    # SQLite connection + migrations
│   │   └── session_store.py               # Session CRUD operations
│   └── tests/
│       ├── conftest.py
│       ├── test_session_router.py
│       ├── test_exam_engine.py
│       ├── test_scoring_engine.py
│       └── test_claude_service.py
│
└── docs/
    └── (generated OpenAPI docs via FastAPI)
```

---

## 4. Data Flow & Session Lifecycle

### Exam Session Lifecycle

```
1. USER selects language (ro/pl/it)
2. USER selects target level OR chooses auto-detect
3. BACKEND creates session, generates first question via Claude
4. FRONTEND displays question, avatar speaks it via TTS
5. USER responds via microphone
6. FRONTEND streams audio to backend via WebSocket
7. BACKEND transcribes audio via Whisper API
8. BACKEND evaluates answer via Claude API (with rubric)
9. BACKEND returns per-round score + feedback
10. FRONTEND shows feedback, avatar speaks brief comment
11. REPEAT steps 3-10 for 5 rounds
12. BACKEND computes final CEFR score across all rounds
13. FRONTEND displays ResultsDashboard with full breakdown
```

### Sequence Diagram: Single Round

```
Frontend           Backend            Claude API        Whisper API     ElevenLabs
   │                  │                   │                 │               │
   │──POST /start────>│                   │                 │               │
   │                  │──generate Q──────>│                 │               │
   │                  │<──question────────│                 │               │
   │<──session+Q──────│                   │                 │               │
   │                  │                   │                 │               │
   │──POST /tts/speak>│                   │                 │               │
   │                  │──synthesize──────────────────────────────────────>  │
   │<──audio blob─────│                   │                 │               │
   │                  │                   │                 │               │
   │  [avatar speaks, user listens]       │                 │               │
   │                  │                   │                 │               │
   │──WS: audio_chunk>│                   │                 │               │
   │──WS: audio_chunk>│                   │                 │               │
   │──WS: audio_done─>│                   │                 │               │
   │                  │──transcribe──────────────────────> │               │
   │                  │<──text─────────────────────────────│               │
   │<─WS: transcript──│                   │                 │               │
   │                  │──evaluate────────>│                 │               │
   │                  │<──scores──────────│                 │               │
   │<─WS: feedback────│                   │                 │               │
   │                  │                   │                 │               │
```

---

## 5. State Machine

```
                    ┌──────────────────┐
                    │       IDLE       │
                    └────────┬─────────┘
                             │ user opens app
                    ┌────────▼─────────┐
                    │ LANGUAGE_SELECT   │
                    └────────┬─────────┘
                             │ language chosen
                    ┌────────▼─────────┐
                    │  LEVEL_SELECT    │  (or AUTO_DETECT)
                    └────────┬─────────┘
                             │ level chosen / POST /start
                    ┌────────▼─────────┐
                    │   EXAM_READY     │  ← question received from backend
                    └────────┬─────────┘
                             │ avatar finishes speaking question
              ┌──────────────▼──────────────┐
              │         LISTENING            │ ← user mic active
              └──────────────┬──────────────┘
                             │ user stops / timeout (90s)
              ┌──────────────▼──────────────┐
              │        PROCESSING           │ ← STT + Claude evaluation
              └──────────────┬──────────────┘
                             │ scores received
              ┌──────────────▼──────────────┐
              │         FEEDBACK            │ ← show per-round feedback
              └──────────────┬──────────────┘
                             │
                    ┌────────▼─────────┐
                    │  round < 5 ?     │
                    └──┬───────────┬───┘
                  yes  │           │  no
              ┌────────▼────┐ ┌────▼───────────┐
              │ EXAM_READY  │ │   COMPLETED    │
              │ (next Q)    │ └────┬───────────┘
              └─────────────┘      │
                          ┌────────▼─────────┐
                          │     RESULTS      │
                          └──────────────────┘
```

### Zustand Store Shape

```typescript
interface ExamState {
  // Machine state
  phase: 'IDLE' | 'LANGUAGE_SELECT' | 'LEVEL_SELECT' | 'EXAM_READY'
       | 'LISTENING' | 'PROCESSING' | 'FEEDBACK' | 'COMPLETED' | 'RESULTS';

  // Session data
  sessionId: string | null;
  language: 'ro' | 'pl' | 'it' | null;
  targetLevel: CEFRLevel | 'auto' | null;

  // Round tracking
  currentRound: number;          // 1-5
  totalRounds: number;           // 5
  currentQuestion: Question | null;
  roundResults: RoundResult[];

  // Final
  finalResult: ExamResult | null;

  // Actions
  selectLanguage: (lang: Language) => void;
  selectLevel: (level: CEFRLevel | 'auto') => void;
  startExam: () => Promise<void>;
  submitAnswer: (audioBlob: Blob) => Promise<void>;
  nextRound: () => void;
  reset: () => void;
}
```

---

## 6. API Contracts

Base URL: `https://<backend-host>/api`

### 6.1 POST /api/session/start

Start a new exam session.

**Request:**
```json
{
  "language": "ro",
  "target_level": "B1",
  "auto_detect": false
}
```

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `language` | `"ro" \| "pl" \| "it"` | yes | Target language |
| `target_level` | `"A1" \| "A2" \| "B1" \| "B2" \| "C1" \| "C2"` | no | If omitted, auto-detect mode |
| `auto_detect` | `boolean` | no | Default `false`. If `true`, ignores `target_level` |

**Response: 201 Created**
```json
{
  "success": true,
  "data": {
    "session_id": "ses_a1b2c3d4e5f6",
    "language": "ro",
    "target_level": "B1",
    "auto_detect": false,
    "total_rounds": 5,
    "current_round": 1,
    "question": {
      "id": "q_001",
      "round": 1,
      "text": "Povestește-mi despre o zi obișnuită din viața ta.",
      "text_en": "Tell me about a typical day in your life.",
      "topic": "daily_routine",
      "expected_level": "B1",
      "time_limit_seconds": 90
    },
    "created_at": "2026-04-14T10:30:00Z"
  }
}
```

**Error: 422 Validation Error**
```json
{
  "success": false,
  "error": "Invalid language code. Must be one of: ro, pl, it"
}
```

---

### 6.2 POST /api/session/{session_id}/answer

Submit an audio answer for the current round.

**Request:** `multipart/form-data`

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `audio` | `file (audio/webm, audio/wav, audio/mp4)` | yes | Recorded audio blob |
| `round` | `integer` | yes | Current round number (1-5) |
| `duration_ms` | `integer` | no | Recording duration in milliseconds |

**Response: 200 OK**
```json
{
  "success": true,
  "data": {
    "session_id": "ses_a1b2c3d4e5f6",
    "round": 1,
    "transcription": {
      "text": "Dimineața mă trezesc la ora șapte. Apoi iau micul dejun...",
      "language_detected": "ro",
      "confidence": 0.94
    },
    "scores": {
      "grammar_accuracy": 18,
      "vocabulary_range": 16,
      "fluency": 15,
      "pronunciation": 11,
      "coherence_cohesion": 7,
      "total": 67,
      "cefr_level": "B2"
    },
    "feedback": {
      "summary": "Bună utilizare a timpurilor verbale. Vocabularul este adecvat pentru nivelul B1-B2.",
      "summary_en": "Good use of verb tenses. Vocabulary is appropriate for B1-B2 level.",
      "strengths": [
        "Correct use of present tense conjugation",
        "Good topic-relevant vocabulary"
      ],
      "improvements": [
        "Try using more complex sentence connectors",
        "Practice the conditional tense for hypothetical situations"
      ]
    },
    "next_question": {
      "id": "q_002",
      "round": 2,
      "text": "Ce ai face dacă ai câștiga la loterie?",
      "text_en": "What would you do if you won the lottery?",
      "topic": "hypothetical",
      "expected_level": "B2",
      "time_limit_seconds": 90
    }
  }
}
```

**Error: 404 Not Found**
```json
{
  "success": false,
  "error": "Session not found or expired"
}
```

**Error: 409 Conflict**
```json
{
  "success": false,
  "error": "Round 1 already submitted. Current round is 2."
}
```

---

### 6.3 GET /api/session/{session_id}/status

Get current exam state.

**Response: 200 OK**
```json
{
  "success": true,
  "data": {
    "session_id": "ses_a1b2c3d4e5f6",
    "state": "FEEDBACK",
    "language": "ro",
    "target_level": "B1",
    "current_round": 3,
    "total_rounds": 5,
    "rounds_completed": [
      { "round": 1, "total_score": 67, "cefr_level": "B2" },
      { "round": 2, "total_score": 58, "cefr_level": "B2" }
    ],
    "created_at": "2026-04-14T10:30:00Z",
    "updated_at": "2026-04-14T10:35:22Z"
  }
}
```

---

### 6.4 GET /api/session/{session_id}/results

Get final CEFR results (only available after all 5 rounds).

**Response: 200 OK**
```json
{
  "success": true,
  "data": {
    "session_id": "ses_a1b2c3d4e5f6",
    "language": "ro",
    "target_level": "B1",
    "final_score": {
      "grammar_accuracy": { "score": 17.4, "max": 25, "percent": 69.6 },
      "vocabulary_range": { "score": 16.8, "max": 25, "percent": 67.2 },
      "fluency": { "score": 14.6, "max": 25, "percent": 58.4 },
      "pronunciation": { "score": 10.8, "max": 15, "percent": 72.0 },
      "coherence_cohesion": { "score": 7.2, "max": 10, "percent": 72.0 },
      "total": 66.8,
      "cefr_level": "B2",
      "cefr_sublevel": "B2.1"
    },
    "per_round": [
      {
        "round": 1,
        "question_topic": "daily_routine",
        "scores": { "grammar_accuracy": 18, "vocabulary_range": 16, "fluency": 15, "pronunciation": 11, "coherence_cohesion": 7, "total": 67 },
        "cefr_level": "B2"
      },
      {
        "round": 2,
        "question_topic": "hypothetical",
        "scores": { "grammar_accuracy": 15, "vocabulary_range": 17, "fluency": 13, "pronunciation": 10, "coherence_cohesion": 7, "total": 62 },
        "cefr_level": "B2"
      },
      {
        "round": 3,
        "question_topic": "opinion",
        "scores": { "grammar_accuracy": 19, "vocabulary_range": 18, "fluency": 16, "pronunciation": 12, "coherence_cohesion": 8, "total": 73 },
        "cefr_level": "B2"
      },
      {
        "round": 4,
        "question_topic": "narrative",
        "scores": { "grammar_accuracy": 17, "vocabulary_range": 16, "fluency": 14, "pronunciation": 10, "coherence_cohesion": 7, "total": 64 },
        "cefr_level": "B2"
      },
      {
        "round": 5,
        "question_topic": "abstract",
        "scores": { "grammar_accuracy": 18, "vocabulary_range": 17, "fluency": 15, "pronunciation": 11, "coherence_cohesion": 7, "total": 68 },
        "cefr_level": "B2"
      }
    ],
    "adaptive_difficulty_log": [
      { "round": 1, "level": "B1" },
      { "round": 2, "level": "B2" },
      { "round": 3, "level": "B2" },
      { "round": 4, "level": "B2" },
      { "round": 5, "level": "B2" }
    ],
    "examiner_summary": {
      "text": "The candidate demonstrates solid B2-level proficiency in Romanian...",
      "recommended_level": "B2",
      "next_steps": [
        "Focus on complex grammatical structures (subjunctive, conditional perfect)",
        "Expand academic and professional vocabulary",
        "Practice extended monologues on abstract topics"
      ]
    },
    "completed_at": "2026-04-14T10:42:15Z"
  }
}
```

**Error: 400 Bad Request**
```json
{
  "success": false,
  "error": "Exam not yet completed. 2 of 5 rounds finished."
}
```

---

### 6.5 POST /api/tts/speak

Generate speech audio from text.

**Request:**
```json
{
  "text": "Povestește-mi despre o zi obișnuită din viața ta.",
  "language": "ro",
  "voice_id": "examiner_ro_female",
  "speed": 1.0
}
```

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `text` | `string` | yes | Text to speak |
| `language` | `"ro" \| "pl" \| "it"` | yes | Language for pronunciation |
| `voice_id` | `string` | no | ElevenLabs voice ID. Defaults per language |
| `speed` | `float` | no | Speech speed multiplier (0.5-2.0). Default 1.0 |

**Response: 200 OK**
```
Content-Type: audio/mpeg
Content-Length: 48256
X-Duration-Ms: 3200
X-Provider: elevenlabs

[binary audio data]
```

**Error: 503 Service Unavailable**
```json
{
  "success": false,
  "error": "ElevenLabs API unavailable. Use client-side Web Speech API as fallback.",
  "fallback": "web_speech_api"
}
```

---

### 6.6 GET /api/health

Health check endpoint.

**Response: 200 OK**
```json
{
  "status": "healthy",
  "version": "1.0.0",
  "services": {
    "claude": "ok",
    "whisper": "ok",
    "elevenlabs": "ok",
    "heygen": "ok",
    "database": "ok"
  }
}
```

---

## 7. WebSocket Protocol

### Connection

```
WSS://<backend-host>/ws/exam/{session_id}
```

### Message Format

All messages are JSON with a `type` field.

#### Client -> Server Messages

**audio_chunk** - Streaming audio data
```json
{
  "type": "audio_chunk",
  "round": 1,
  "chunk": "<base64-encoded audio bytes>",
  "sequence": 0,
  "timestamp_ms": 1234
}
```

**audio_done** - Signal recording complete
```json
{
  "type": "audio_done",
  "round": 1,
  "total_chunks": 42,
  "duration_ms": 15200
}
```

**ping** - Keep-alive
```json
{
  "type": "ping"
}
```

#### Server -> Client Messages

**question** - New question for current round
```json
{
  "type": "question",
  "round": 2,
  "question": {
    "id": "q_002",
    "text": "Ce ai face dacă ai câștiga la loterie?",
    "text_en": "What would you do if you won the lottery?",
    "topic": "hypothetical",
    "expected_level": "B2",
    "time_limit_seconds": 90
  }
}
```

**transcription_partial** - Real-time partial transcription
```json
{
  "type": "transcription_partial",
  "round": 1,
  "text": "Dimineața mă trezesc la...",
  "is_final": false
}
```

**transcription_final** - Final transcription
```json
{
  "type": "transcription_final",
  "round": 1,
  "text": "Dimineața mă trezesc la ora șapte. Apoi iau micul dejun și plec la serviciu.",
  "confidence": 0.94,
  "is_final": true
}
```

**round_result** - Per-round evaluation
```json
{
  "type": "round_result",
  "round": 1,
  "scores": {
    "grammar_accuracy": 18,
    "vocabulary_range": 16,
    "fluency": 15,
    "pronunciation": 11,
    "coherence_cohesion": 7,
    "total": 67,
    "cefr_level": "B2"
  },
  "feedback": {
    "summary": "Good use of verb tenses...",
    "strengths": ["..."],
    "improvements": ["..."]
  }
}
```

**exam_complete** - All rounds finished
```json
{
  "type": "exam_complete",
  "session_id": "ses_a1b2c3d4e5f6",
  "final_cefr_level": "B2",
  "total_score": 66.8
}
```

**error** - Error message
```json
{
  "type": "error",
  "code": "TRANSCRIPTION_FAILED",
  "message": "Could not transcribe audio. Please try again.",
  "recoverable": true
}
```

**pong** - Keep-alive response
```json
{
  "type": "pong"
}
```

---

## 8. CEFR Scoring Rubric

### Metric Definitions

#### Grammar Accuracy (0-25)

| Score Range | CEFR | Description |
|-------------|------|-------------|
| 0-4 | A1 | Only memorized phrases. Frequent errors even in basic structures. |
| 5-8 | A2 | Simple sentence patterns. Systematic errors with verb conjugation. |
| 9-13 | B1 | Reasonable accuracy in familiar contexts. Errors with complex tenses. |
| 14-18 | B2 | Good control of grammar. Occasional errors with complex structures. |
| 19-22 | C1 | Consistent accuracy. Minor errors only in low-frequency structures. |
| 23-25 | C2 | Near-native accuracy. Errors are rare and non-systematic. |

#### Vocabulary Range (0-25)

| Score Range | CEFR | Description |
|-------------|------|-------------|
| 0-4 | A1 | Basic words only. Very limited repertoire (<200 active words). |
| 5-8 | A2 | Everyday vocabulary. Frequent circumlocution for missing words. |
| 9-13 | B1 | Sufficient vocabulary for routine topics. Some gaps in specialized areas. |
| 14-18 | B2 | Good range including some idiomatic expressions. Rare circumlocution. |
| 19-22 | C1 | Broad range with precise word choice. Command of idiomatic language. |
| 23-25 | C2 | Very broad with nuanced meaning. Near-native collocation use. |

#### Fluency (0-25)

| Score Range | CEFR | Description |
|-------------|------|-------------|
| 0-4 | A1 | Very slow with long pauses. Speech is word-by-word. |
| 5-8 | A2 | Frequent hesitation. Short utterances with visible planning. |
| 9-13 | B1 | Noticeable pauses for planning. Can maintain speech on familiar topics. |
| 14-18 | B2 | Fairly even tempo. Occasional hesitation during complex ideas. |
| 19-22 | C1 | Fluent and spontaneous. Rare hesitation, only for difficult concepts. |
| 23-25 | C2 | Effortless and natural flow. Discourse is smooth at all times. |

#### Pronunciation (0-15)

| Score Range | CEFR | Description |
|-------------|------|-------------|
| 0-3 | A1 | Strongly accented. Many phonemes incorrect. Often unintelligible. |
| 4-5 | A2 | Clear accent. Some phoneme errors but generally understandable. |
| 6-8 | B1 | Generally clear. Some L1 interference in specific sounds. |
| 9-11 | B2 | Good pronunciation. Appropriate stress and intonation patterns. |
| 12-13 | C1 | Clear and natural. Only minor accent traces. Good prosody. |
| 14-15 | C2 | Near-native pronunciation. Natural intonation and rhythm. |

#### Coherence & Cohesion (0-10)

| Score Range | CEFR | Description |
|-------------|------|-------------|
| 0-1 | A1 | Isolated words or phrases. No discourse structure. |
| 2-3 | A2 | Simple connectors (and, but). Basic sequencing. |
| 4-5 | B1 | Linear organization. Uses common discourse markers. |
| 6-7 | B2 | Clear logical structure. Varied connectors. Good topic development. |
| 8-9 | C1 | Well-organized extended discourse. Sophisticated cohesive devices. |
| 10 | C2 | Effortless organization. Complex argumentation with clear structure. |

### Score-to-Level Mapping

| Total Score | CEFR Level | Sub-level |
|-------------|------------|-----------|
| 0-8 | A1 | A1.1 |
| 9-16 | A1 | A1.2 |
| 17-25 | A2 | A2.1 |
| 26-35 | A2 | A2.2 |
| 36-45 | B1 | B1.1 |
| 46-55 | B1 | B1.2 |
| 56-65 | B2 | B2.1 |
| 66-75 | B2 | B2.2 |
| 76-82 | C1 | C1.1 |
| 83-90 | C1 | C1.2 |
| 91-95 | C2 | C2.1 |
| 96-100 | C2 | C2.2 |

### Final Score Computation

The final session score is the **weighted average** across all 5 rounds:

```
Round weights: [0.15, 0.18, 0.20, 0.22, 0.25]
```

Later rounds weigh more because:
1. The candidate warms up and settles in
2. Later questions are adaptively harder, so performance is more representative
3. Reduces impact of initial nervousness

For each metric, the final score = sum(round_score[i] * weight[i]) for i in 0..4.

---

## 9. Claude API Prompts

### 9.1 Question Generation Prompt

```python
QUESTION_GENERATION_SYSTEM = """You are a certified CEFR speaking exam assessor.
Generate ONE spoken exam question for the candidate.

CONSTRAINTS:
- Language: {language_name} ({language_code})
- Target CEFR level: {target_level}
- Topic category: {topic}
- Round: {round} of 5
- Previous topics used: {previous_topics}

QUESTION REQUIREMENTS BY LEVEL:
- A1: Simple personal questions (name, age, family, daily routine). Present tense only.
- A2: Familiar situations (shopping, directions, hobbies). Simple past allowed.
- B1: Everyday topics requiring opinion or description. Past, present, future tenses.
- B2: Abstract topics, hypotheticals, comparisons. Complex grammar expected.
- C1: Professional/academic topics. Argumentation, nuance, speculation.
- C2: Specialized/philosophical topics. Require sophisticated discourse.

OUTPUT FORMAT (JSON):
{
  "text": "<question in target language>",
  "text_en": "<English translation>",
  "topic": "<topic_slug>",
  "expected_structures": ["<grammar structures the answer should demonstrate>"],
  "follow_up_hint": "<optional follow-up if answer is too short>"
}

Generate ONLY the JSON. No commentary."""
```

### 9.2 Answer Evaluation Prompt

```python
ANSWER_EVALUATION_SYSTEM = """You are a certified CEFR speaking exam assessor evaluating
a candidate's spoken response.

EXAM CONTEXT:
- Language: {language_name} ({language_code})
- Target level: {target_level}
- Round: {round} of 5
- Question asked: {question_text}
- Candidate's transcribed response: {transcription}
- Audio duration: {duration_seconds}s
- Whisper confidence: {whisper_confidence}

SCORING RUBRIC:
Score each dimension independently on its own scale.

1. Grammar Accuracy (0-25):
   - Sentence structure correctness
   - Verb conjugation accuracy (especially irregular verbs)
   - Tense usage appropriateness
   - Agreement (gender, number, case for {language_name})
   - Penalize: systematic errors, L1 interference patterns

2. Vocabulary Range (0-25):
   - Lexical diversity (type-token ratio)
   - Topic-appropriate word choice
   - Idiomatic expressions and collocations
   - Circumlocution vs. precise word use
   - Penalize: repetition, off-register words

3. Fluency (0-25):
   - Estimate speech rate from transcription length vs. duration
   - Count filler words / false starts / self-corrections in transcription
   - Assess utterance length (longer = more fluent)
   - Reward: natural discourse flow
   - Penalize: extremely short responses, excessive self-correction

4. Pronunciation (0-15):
   - NOTE: Evaluate based on Whisper's confidence and any detected errors.
   - If confidence > 0.90, assume good pronunciation (score 9+).
   - If confidence < 0.70, assume pronunciation issues (score < 7).
   - Check for L1-typical pronunciation errors for {language_name} learners.

5. Coherence & Cohesion (0-10):
   - Logical flow of ideas
   - Use of discourse markers (dar, deci, apoi / ale, więc, potem / ma, quindi, poi)
   - Topic development and relevance
   - Penalize: off-topic, contradictory statements

OUTPUT FORMAT (JSON):
{
  "scores": {
    "grammar_accuracy": <int 0-25>,
    "vocabulary_range": <int 0-25>,
    "fluency": <int 0-25>,
    "pronunciation": <int 0-15>,
    "coherence_cohesion": <int 0-10>,
    "total": <int 0-100>,
    "cefr_level": "<A1|A2|B1|B2|C1|C2>"
  },
  "feedback": {
    "summary": "<2-3 sentence summary in target language>",
    "summary_en": "<English translation of summary>",
    "strengths": ["<strength 1>", "<strength 2>"],
    "improvements": ["<improvement 1>", "<improvement 2>"]
  },
  "detected_errors": [
    {
      "type": "grammar|vocabulary|pronunciation",
      "original": "<what candidate said>",
      "correction": "<correct form>",
      "explanation_en": "<brief explanation>"
    }
  ]
}

Score STRICTLY. Do not inflate scores. A native speaker with perfect delivery = 100.
Most learners score 40-75. Be calibrated."""
```

### 9.3 Adaptive Difficulty Prompt

```python
ADAPTIVE_DIFFICULTY_SYSTEM = """Based on the candidate's performance in previous rounds,
determine the appropriate difficulty level for the next question.

PREVIOUS ROUND SCORES:
{previous_scores_json}

RULES:
- If avg score maps to level ABOVE target → increase question difficulty by 1 sublevel
- If avg score maps to level BELOW target → decrease question difficulty by 1 sublevel
- If avg score maps to target level → maintain current difficulty
- Never go below A1 or above C2
- Maximum adjustment per round: 1 sublevel (e.g., B1 → B2, not B1 → C1)

TOPIC SELECTION:
- Round 1: daily_routine / personal_info (warm-up)
- Round 2: hypothetical / opinion (test conditional/subjunctive)
- Round 3: narrative / experience (test past tenses)
- Round 4: abstract / professional (test complex structures)
- Round 5: debate / nuanced_argument (test discourse skills)

Avoid repeating topics from previous rounds.

OUTPUT FORMAT (JSON):
{
  "recommended_level": "<A1|A2|B1|B2|C1|C2>",
  "recommended_topic": "<topic_slug>",
  "reasoning": "<1 sentence explanation>"
}"""
```

### 9.4 Final Summary Prompt

```python
FINAL_SUMMARY_SYSTEM = """Generate a comprehensive CEFR exam summary for the candidate.

ALL ROUND SCORES:
{all_scores_json}

FINAL WEIGHTED SCORE: {final_score}
FINAL LEVEL: {final_level}

Generate:
1. A professional examiner summary (3-5 sentences) in English
2. 3 specific next steps for improvement
3. The recommended CEFR level certification

OUTPUT FORMAT (JSON):
{
  "summary": "<examiner summary>",
  "recommended_level": "<CEFR level>",
  "next_steps": ["<step 1>", "<step 2>", "<step 3>"]
}"""
```

---

## 10. Frontend Component Architecture

### Component Tree

```
App
├── ErrorBoundary
├── Layout
│   ├── Header (language switcher, session info)
│   └── Main
│       ├── [IDLE / LANGUAGE_SELECT]
│       │   └── LanguageSelect
│       ├── [LEVEL_SELECT]
│       │   └── LevelSelect
│       ├── [EXAM_READY / LISTENING / PROCESSING / FEEDBACK]
│       │   └── ExamShell
│       │       ├── AvatarFace
│       │       │   ├── HeyGenAvatar (if supported)
│       │       │   └── SvgAvatar (fallback)
│       │       ├── QuestionDisplay
│       │       ├── TranscriptionOverlay
│       │       ├── AudioRecorder
│       │       │   └── WaveformVisualizer
│       │       ├── ExamTimer
│       │       └── FeedbackPanel
│       └── [COMPLETED / RESULTS]
│           └── ResultsDashboard
│               ├── CEFRGauge
│               ├── RadarChart
│               ├── MetricBreakdown
│               └── HistoryList
```

### Key Component Contracts

#### AvatarFace

```typescript
interface AvatarFaceProps {
  speaking: boolean;           // Whether avatar is currently speaking
  audioUrl: string | null;     // Audio to lip-sync with
  emotion: 'neutral' | 'encouraging' | 'thinking';
  language: Language;
  onSpeakingEnd: () => void;   // Callback when speech finishes
}
```

The component internally decides between HeyGen and SVG:
- Check `navigator.onLine` and HeyGen API availability
- If HeyGen session available, render `<HeyGenAvatar>`
- Otherwise, render `<SvgAvatar>` with CSS lip-sync animation

#### AudioRecorder

```typescript
interface AudioRecorderProps {
  enabled: boolean;            // Whether recording is allowed
  maxDuration: number;         // Max recording time in seconds
  onAudioChunk: (chunk: Blob) => void;  // Called every 250ms
  onRecordingComplete: (blob: Blob, durationMs: number) => void;
  onError: (error: Error) => void;
}
```

Internally uses `MediaRecorder` API with `audio/webm;codecs=opus` format. Falls back to `audio/wav` if webm is unsupported.

#### CEFRGauge

```typescript
interface CEFRGaugeProps {
  level: CEFRLevel;
  score: number;              // 0-100
  animate: boolean;           // Whether to animate on mount
  size: 'sm' | 'md' | 'lg';
}
```

Renders a semi-circular gauge with animated fill using Framer Motion. Color gradient from red (A1) through yellow (B1-B2) to green (C2).

#### RadarChart

```typescript
interface RadarChartProps {
  metrics: {
    grammar: number;          // 0-100 (normalized)
    vocabulary: number;
    fluency: number;
    pronunciation: number;
    coherence: number;
  };
  showLabels: boolean;
  animated: boolean;
}
```

SVG-based radar chart with 5 axes. Uses Framer Motion for path animation.

---

## 11. Backend Module Architecture

### Service Layer

```
main.py (FastAPI app)
  ├── routers/session.py     → calls ExamEngine
  ├── routers/tts.py         → calls TTSService
  └── routers/ws.py          → calls ExamEngine + real-time orchestration
        │
        ▼
services/exam_engine.py (orchestrator)
  ├── claude_service.py      → Anthropic SDK
  ├── whisper_service.py     → OpenAI SDK (Whisper)
  ├── scoring_engine.py      → Score computation + CEFR mapping
  ├── tts_service.py         → ElevenLabs SDK
  └── avatar_service.py      → HeyGen SDK
        │
        ▼
store/session_store.py       → SQLite via aiosqlite
```

### ExamEngine Responsibilities

```python
class ExamEngine:
    async def start_session(self, language: str, target_level: str | None) -> ExamSession:
        """Create session, generate first question via Claude."""

    async def process_answer(self, session_id: str, audio: bytes, round: int) -> RoundResult:
        """Transcribe → Evaluate → Score → Generate next question."""
        # 1. whisper_service.transcribe(audio, language)
        # 2. claude_service.evaluate_answer(transcription, question, rubric)
        # 3. scoring_engine.compute_round_score(evaluation)
        # 4. claude_service.generate_next_question(adaptive_context)
        # 5. session_store.save_round_result(...)

    async def finalize_session(self, session_id: str) -> ExamResult:
        """Compute final weighted scores, generate summary."""
        # 1. scoring_engine.compute_final_score(all_rounds)
        # 2. claude_service.generate_summary(all_rounds, final_score)
        # 3. session_store.save_final_result(...)
```

### Database Schema (SQLite)

```sql
CREATE TABLE sessions (
    id TEXT PRIMARY KEY,
    language TEXT NOT NULL,
    target_level TEXT,
    auto_detect BOOLEAN DEFAULT FALSE,
    state TEXT NOT NULL DEFAULT 'CREATED',
    current_round INTEGER DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP
);

CREATE TABLE rounds (
    id TEXT PRIMARY KEY,
    session_id TEXT NOT NULL REFERENCES sessions(id),
    round_number INTEGER NOT NULL,
    question_id TEXT NOT NULL,
    question_text TEXT NOT NULL,
    question_text_en TEXT,
    question_topic TEXT NOT NULL,
    expected_level TEXT NOT NULL,
    transcription TEXT,
    whisper_confidence REAL,
    audio_duration_ms INTEGER,
    grammar_accuracy INTEGER,
    vocabulary_range INTEGER,
    fluency INTEGER,
    pronunciation INTEGER,
    coherence_cohesion INTEGER,
    total_score INTEGER,
    cefr_level TEXT,
    feedback_json TEXT,
    errors_json TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(session_id, round_number)
);

CREATE TABLE results (
    session_id TEXT PRIMARY KEY REFERENCES sessions(id),
    final_grammar REAL,
    final_vocabulary REAL,
    final_fluency REAL,
    final_pronunciation REAL,
    final_coherence REAL,
    final_total REAL,
    final_cefr_level TEXT,
    final_cefr_sublevel TEXT,
    summary_json TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

---

## 12. Avatar System

### HeyGen LiveAvatar (Primary)

```
Frontend                        HeyGen API
   │                               │
   │──Create session──────────────>│
   │<──session_id + ICE config─────│
   │                               │
   │──WebRTC connect──────────────>│
   │<──Video stream────────────────│
   │                               │
   │──Send audio (TTS output)─────>│  (avatar lip-syncs to audio)
   │<──Animated video stream───────│
   │                               │
   │──Close session───────────────>│
```

**Integration via `useAvatar` hook:**
```typescript
function useAvatar(language: Language) {
  const [provider, setProvider] = useState<'heygen' | 'svg'>('svg');
  const [heygenSession, setHeygenSession] = useState(null);

  useEffect(() => {
    // Try to initialize HeyGen
    // If fails (network, quota, API error) → fallback to SVG
  }, []);

  return { provider, speak, stopSpeaking, isReady };
}
```

### Animated SVG Fallback

When HeyGen is unavailable, render an SVG face with:
- **Idle**: Subtle breathing animation (scale 1.0 -> 1.02, 3s cycle)
- **Speaking**: Mouth shape oscillation synced to audio amplitude
- **Thinking**: Eyebrow raise animation + pulsing dots
- **Encouraging**: Smile morph + slight nod

SVG morphing uses Framer Motion `animate` with path interpolation.

---

## 13. Audio Pipeline

### Recording (Frontend)

```
Microphone → MediaRecorder (webm/opus, 250ms timeslice)
  → onDataAvailable → WebSocket audio_chunk
  → onStop → combine chunks → final Blob
```

**Audio constraints:**
```typescript
const constraints: MediaStreamConstraints = {
  audio: {
    channelCount: 1,
    sampleRate: 16000,
    echoCancellation: true,
    noiseSuppression: true,
    autoGainControl: true,
  }
};
```

### Transcription (Backend)

```python
async def transcribe(self, audio_bytes: bytes, language: str) -> Transcription:
    response = await self.openai_client.audio.transcriptions.create(
        model="whisper-1",
        file=("audio.webm", audio_bytes, "audio/webm"),
        language=language_map[language],  # ro, pl, it
        response_format="verbose_json",
        timestamp_granularities=["segment"]
    )
    return Transcription(
        text=response.text,
        confidence=avg(seg.no_speech_prob for seg in response.segments),
        segments=response.segments
    )
```

### TTS (Backend)

```python
async def synthesize(self, text: str, language: str, voice_id: str | None) -> bytes:
    voice = voice_id or self.default_voices[language]
    try:
        response = await self.elevenlabs_client.text_to_speech.convert(
            voice_id=voice,
            text=text,
            model_id="eleven_multilingual_v2",
            output_format="mp3_44100_128"
        )
        return response  # audio bytes
    except ElevenLabsError:
        raise TTSFallbackError("Use Web Speech API on client")
```

**Default voices per language:**

| Language | Voice | ElevenLabs Voice ID |
|----------|-------|---------------------|
| Romanian | Female examiner | Configured via env var |
| Polish | Female examiner | Configured via env var |
| Italian | Female examiner | Configured via env var |

---

## 14. Environment Variables

### Backend (.env)

```bash
# Core
APP_ENV=production
APP_PORT=8000
APP_HOST=0.0.0.0
CORS_ORIGINS=https://cefr-exam.netlify.app

# Claude API
ANTHROPIC_API_KEY=sk-ant-...
CLAUDE_MODEL=claude-sonnet-4-20250514

# OpenAI Whisper
OPENAI_API_KEY=sk-...

# ElevenLabs
ELEVENLABS_API_KEY=el_...
ELEVENLABS_VOICE_RO=<voice-id-romanian>
ELEVENLABS_VOICE_PL=<voice-id-polish>
ELEVENLABS_VOICE_IT=<voice-id-italian>

# HeyGen
HEYGEN_API_KEY=hg_...
HEYGEN_AVATAR_ID=<avatar-id>

# Database
DATABASE_URL=sqlite+aiosqlite:///./data/cefr_exam.db

# Rate Limiting
RATE_LIMIT_PER_MINUTE=30
SESSION_EXPIRY_MINUTES=60
MAX_CONCURRENT_SESSIONS=50
```

### Frontend (.env)

```bash
VITE_API_BASE_URL=https://api.cefr-exam.example.com
VITE_WS_BASE_URL=wss://api.cefr-exam.example.com
VITE_HEYGEN_API_KEY=hg_...
VITE_APP_NAME=CEFR Speaking Exam
VITE_SENTRY_DSN=
```

---

## 15. Deployment

### Frontend (Netlify)

```
Build command: npm run build
Publish directory: dist
Node version: 20
```

`netlify.toml`:
```toml
[build]
  command = "npm run build"
  publish = "dist"

[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200
```

### Backend (Railway / Fly.io)

**Dockerfile:**
```dockerfile
FROM python:3.11-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
RUN mkdir -p data
EXPOSE 8000
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
```

**fly.toml (Fly.io):**
```toml
app = "cefr-speaking-exam-api"
primary_region = "fra"

[build]
  dockerfile = "Dockerfile"

[http_service]
  internal_port = 8000
  force_https = true

[env]
  APP_ENV = "production"

[[vm]]
  size = "shared-cpu-1x"
  memory = "512mb"
```

### Docker Compose (local development)

See `docker/docker-compose.yml`.

---

## 16. Security

### Authentication

For MVP, sessions are anonymous (no user accounts). Session IDs are UUIDv4 and serve as bearer tokens.

**Future:** Add optional email-based accounts for result history.

### API Security

| Measure | Implementation |
|---------|---------------|
| CORS | Restrict to frontend domain |
| Rate limiting | 30 req/min per IP (configurable) |
| Input validation | Pydantic models on all endpoints |
| File upload limits | Max 10MB audio file, validated MIME type |
| Session expiry | 60 minutes, then soft-delete |
| WebSocket auth | Session ID validated on connect |
| HTTPS | Enforced at deployment (Netlify/Fly.io) |
| Secret management | Environment variables, never in code |

### Audio Security

- Audio files are NOT stored permanently. Processed in memory, discarded after transcription.
- Transcriptions are stored only within the session record.
- No PII is collected beyond transcribed speech content.

---

## 17. Testing Strategy

### Backend (pytest)

| Category | What | Tools |
|----------|------|-------|
| Unit | Scoring engine, CEFR mapping, prompt building | pytest |
| Integration | Claude/Whisper/ElevenLabs with mocked HTTP | pytest + respx |
| API | Endpoint request/response contracts | pytest + httpx (TestClient) |
| WebSocket | WS message flow | pytest + websockets |

### Frontend (Vitest + Playwright)

| Category | What | Tools |
|----------|------|-------|
| Unit | Store logic, score calculations, formatters | Vitest |
| Component | Individual component rendering + interaction | Vitest + Testing Library |
| Integration | Full exam flow with mocked backend | Vitest |
| E2E | Complete user journey | Playwright |

### Key Test Scenarios

1. **Happy path**: Language select -> 5 rounds -> results displayed
2. **TTS fallback**: ElevenLabs failure -> Web Speech API kicks in
3. **Avatar fallback**: HeyGen failure -> SVG avatar displayed
4. **Network interruption**: WebSocket reconnect during exam
5. **Timeout**: User doesn't respond within 90s -> round ends
6. **Scoring accuracy**: Known transcription -> expected CEFR score
7. **Adaptive difficulty**: Low scores -> easier questions generated

---

## 18. Architectural Decision Records

### ADR-001: SQLite over PostgreSQL

**Context:** Need persistent storage for exam sessions and results.

**Decision:** Use SQLite with aiosqlite.

**Rationale:**
- Zero configuration, embedded in the application
- Single-file database, easy to backup and deploy
- Sufficient for expected load (< 100 concurrent sessions)
- No separate database service to manage

**Trade-off:** Cannot horizontally scale the backend to multiple instances without switching to PostgreSQL. Acceptable for MVP.

---

### ADR-002: WebSocket for Real-Time Audio + REST for CRUD

**Context:** Need real-time audio streaming during exam and standard CRUD for session management.

**Decision:** Hybrid approach - WebSocket for in-exam communication, REST for everything else.

**Rationale:**
- WebSocket provides low-latency bidirectional streaming for audio chunks and real-time transcription
- REST is simpler and more cacheable for session start/results/history
- Avoids forcing all communication through WebSocket (harder to debug, cache, proxy)

---

### ADR-003: Zustand over Redux/Context

**Context:** Need state management for exam state machine.

**Decision:** Zustand.

**Rationale:**
- Minimal boilerplate compared to Redux
- No Provider wrapper needed (unlike Context)
- Built-in support for state machines via middleware
- Excellent TypeScript support
- Small bundle size (~1KB)

---

### ADR-004: ElevenLabs with Web Speech API Fallback

**Context:** Need text-to-speech for avatar to speak questions.

**Decision:** ElevenLabs as primary, Web Speech API as browser-native fallback.

**Rationale:**
- ElevenLabs provides high-quality multilingual voices (Romanian, Polish, Italian)
- Web Speech API is free but voice quality varies by browser/OS
- Fallback ensures the app works even without API key or during outages

**Rejected:** Google Cloud TTS -- adds another API key dependency for similar quality.

---

### ADR-005: Audio Processing Server-Side Only

**Context:** Could run Whisper locally in browser via WASM or send to server.

**Decision:** Server-side only via OpenAI Whisper API.

**Rationale:**
- Browser WASM Whisper is slow (10-30s for 15s audio on average hardware)
- API provides consistent latency (~2s) regardless of client device
- Reduces frontend bundle size significantly
- Better accuracy with the full Whisper model

**Trade-off:** Requires internet connectivity. Acceptable for an exam scenario.

---

### ADR-006: Weighted Round Scoring

**Context:** How to combine 5 round scores into a final CEFR level.

**Decision:** Weighted average with increasing weights [0.15, 0.18, 0.20, 0.22, 0.25].

**Rationale:**
- Candidates warm up; Round 1 performance is often below true ability
- Later rounds use adaptively harder questions; performance there is more diagnostic
- Prevents a nervous start from unfairly lowering the final score
- The weights sum to 1.0, keeping interpretation simple

**Rejected:** Simple average -- gives too much weight to warm-up round. Max-of-N -- ignores consistency.

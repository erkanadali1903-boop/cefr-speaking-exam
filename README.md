# CEFR Speaking Proficiency Exam

An AI-powered Progressive Web App that conducts CEFR-level speaking proficiency exams in **Romanian**, **Polish**, and **Italian**. A talking avatar asks questions, the user responds via microphone, and the system evaluates spoken answers against official CEFR criteria using Claude as the AI examiner.

<!-- ![Screenshot placeholder](docs/screenshots/exam-flow.png) -->

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18, TypeScript, Zustand, Tailwind CSS, Framer Motion |
| Backend | Python 3.11+, FastAPI, Pydantic v2 |
| AI Examiner | Claude (Anthropic) for question generation, evaluation, scoring |
| Speech-to-Text | OpenAI Whisper API |
| Text-to-Speech | ElevenLabs (with Web Speech API fallback) |
| Avatar | HeyGen LiveAvatar (with animated SVG fallback) |
| Database | SQLite (aiosqlite) |
| Communication | REST API + WebSocket for real-time audio streaming |
| PWA | Vite PWA plugin with offline support |

## How It Works

1. **Language Selection** -- Choose Romanian, Polish, or Italian
2. **Level Selection** -- Pick a target CEFR level (A1-C2) or let the system auto-detect
3. **5-Round Exam** -- The avatar asks progressively harder questions across different topics
4. **Real-time Feedback** -- Each round is transcribed, evaluated, and scored
5. **Adaptive Difficulty** -- Questions adjust based on performance
6. **Final Results** -- Detailed CEFR assessment with per-metric breakdown and examiner summary

## Prerequisites

- **Node.js 18+** and npm
- **Python 3.11+** and pip
- **API Keys** (see Environment Variables below):
  - Anthropic API key (required)
  - OpenAI API key (required, for Whisper STT)
  - ElevenLabs API key (optional, falls back to browser TTS)
  - HeyGen API key (optional, falls back to SVG avatar)

## Quick Start (Local Development)

### 1. Clone and setup

```bash
git clone https://github.com/YOUR_USERNAME/cefr-speaking-exam.git
cd cefr-speaking-exam
./scripts/setup.sh
```

### 2. Configure environment

```bash
# Edit .env with your API keys
# At minimum, set ANTHROPIC_API_KEY and OPENAI_API_KEY
```

### 3. Start development servers

```bash
./scripts/dev.sh
```

This starts:
- **Backend** at http://localhost:8000 (with auto-reload)
- **Frontend** at http://localhost:5173 (with HMR)
- **API Docs** at http://localhost:8000/docs (Swagger UI)

### Manual startup (alternative)

```bash
# Terminal 1: Backend
cd backend
python -m venv .venv
source .venv/bin/activate  # or .venv\Scripts\activate on Windows
pip install -r requirements.txt
uvicorn main:app --reload --port 8000

# Terminal 2: Frontend
cd frontend
npm install
npm run dev
```

## Docker Development

```bash
# Copy and edit environment file
cp .env.example .env
# Edit .env with your API keys

# Start everything
cd docker
docker compose up --build
```

Frontend: http://localhost:5173
Backend: http://localhost:8000
API Docs: http://localhost:8000/docs

## Deployment

### Frontend (Netlify)

1. Connect your repository to Netlify
2. Build command: `npm run build`
3. Publish directory: `dist`
4. Set environment variables in Netlify dashboard:
   - `VITE_API_URL` = your backend URL (e.g., `https://api.yourapp.com`)
   - `VITE_WS_URL` = your backend WebSocket URL (e.g., `wss://api.yourapp.com`)
5. Update `frontend/netlify.toml` redirect URLs

### Backend (Railway / Fly.io)

#### Railway

1. Connect the `backend/` directory
2. Set environment variables (all from `.env.example`)
3. Railway auto-detects the Dockerfile

#### Fly.io

```bash
cd backend
fly launch
fly secrets set ANTHROPIC_API_KEY=sk-ant-... OPENAI_API_KEY=sk-...
fly deploy
```

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `ANTHROPIC_API_KEY` | Yes | Claude API key for question generation and evaluation |
| `OPENAI_API_KEY` | Yes | OpenAI key for Whisper speech-to-text |
| `ELEVENLABS_API_KEY` | No | ElevenLabs key for high-quality TTS (falls back to Web Speech API) |
| `HEYGEN_API_KEY` | No | HeyGen key for realistic avatar (falls back to SVG animation) |
| `DATABASE_URL` | No | SQLite connection string (default: local file) |
| `CORS_ORIGINS` | No | Allowed origins (default: `http://localhost:5173`) |
| `CLAUDE_MODEL` | No | Claude model to use (default: `claude-sonnet-4-20250514`) |
| `VITE_API_URL` | No | Backend API URL for frontend (default: `http://localhost:8000`) |
| `VITE_WS_URL` | No | Backend WebSocket URL for frontend (default: `ws://localhost:8000`) |

See `.env.example` for the complete list with descriptions.

## CEFR Scoring

Each round is evaluated on 5 metrics (0-20 points each):

| Metric | What It Measures |
|--------|-----------------|
| **Grammar Accuracy** | Correct use of tenses, agreements, syntax |
| **Vocabulary Range** | Variety and appropriateness of word choices |
| **Fluency** | Natural speech flow, pace, hesitation patterns |
| **Pronunciation** | Clarity, stress, intonation |
| **Coherence & Cohesion** | Logical structure, use of connectors |

Total score (0-100) maps to CEFR levels:

| Score Range | CEFR Level |
|-------------|-----------|
| 0-16 | A1 (Beginner) |
| 17-33 | A2 (Elementary) |
| 34-50 | B1 (Intermediate) |
| 51-67 | B2 (Upper Intermediate) |
| 68-83 | C1 (Advanced) |
| 84-100 | C2 (Proficiency) |

## API Documentation

FastAPI provides auto-generated interactive documentation:

- **Swagger UI**: http://localhost:8000/docs
- **ReDoc**: http://localhost:8000/redoc

Key endpoints:

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/session/start` | Create exam session, get first question |
| POST | `/api/session/{id}/answer` | Submit audio answer for a round |
| GET | `/api/session/{id}/status` | Get current exam state |
| GET | `/api/session/{id}/results` | Get final CEFR results |
| POST | `/api/tts/speak` | Generate speech audio |
| WS | `/ws/exam/{id}` | Real-time exam WebSocket |
| GET | `/api/health` | Health check with service status |

## Architecture

See [ARCHITECTURE.md](ARCHITECTURE.md) for detailed system design, including:
- Data flow and session lifecycle
- State machine diagram
- WebSocket protocol specification
- Claude prompt engineering strategy
- Component architecture
- Scoring rubric details

## Testing

```bash
# Backend unit tests
cd backend
pytest

# Backend with coverage
pytest --cov=. --cov-report=html

# Frontend unit tests
cd frontend
npm test

# Frontend with coverage
npm run test:coverage

# E2E tests (requires running dev servers)
npm run test:e2e
```

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes following conventional commits (`feat:`, `fix:`, `docs:`, etc.)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## License

MIT License. See [LICENSE](LICENSE) for details.

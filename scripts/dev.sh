#!/usr/bin/env bash
set -euo pipefail

# CEFR Speaking Exam - Local Development Launcher
# Starts both backend and frontend in parallel.

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}  CEFR Speaking Exam - Dev Server       ${NC}"
echo -e "${GREEN}========================================${NC}"

# Check .env
if [ ! -f "$PROJECT_ROOT/.env" ] && [ ! -f "$PROJECT_ROOT/backend/.env" ]; then
    echo -e "${YELLOW}WARNING: No .env file found.${NC}"
    echo -e "Run ${GREEN}./scripts/setup.sh${NC} first, or copy .env.example to .env"
    echo ""
fi

# Check Python
if ! command -v python3 &> /dev/null; then
    echo -e "${RED}ERROR: python3 not found. Install Python 3.11+${NC}"
    exit 1
fi

# Check Node
if ! command -v node &> /dev/null; then
    echo -e "${RED}ERROR: node not found. Install Node.js 18+${NC}"
    exit 1
fi

# Trap to kill background processes on exit
cleanup() {
    echo ""
    echo -e "${YELLOW}Shutting down...${NC}"
    kill 0 2>/dev/null || true
    exit 0
}
trap cleanup SIGINT SIGTERM EXIT

# Start backend
echo -e "${GREEN}Starting backend (FastAPI)...${NC}"
cd "$PROJECT_ROOT/backend"
if [ -d ".venv" ]; then
    source .venv/bin/activate 2>/dev/null || source .venv/Scripts/activate 2>/dev/null || true
fi
python3 -m uvicorn main:app --reload --host 0.0.0.0 --port 8000 &
BACKEND_PID=$!

# Start frontend
echo -e "${GREEN}Starting frontend (Vite)...${NC}"
cd "$PROJECT_ROOT/frontend"
npm run dev &
FRONTEND_PID=$!

echo ""
echo -e "${GREEN}========================================${NC}"
echo -e "  Backend:  http://localhost:8000"
echo -e "  API Docs: http://localhost:8000/docs"
echo -e "  Frontend: http://localhost:5173"
echo -e "${GREEN}========================================${NC}"
echo ""
echo -e "Press ${YELLOW}Ctrl+C${NC} to stop both servers."

# Wait for either to exit
wait

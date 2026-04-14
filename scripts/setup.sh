#!/usr/bin/env bash
set -euo pipefail

# CEFR Speaking Exam - One-Time Setup
# Installs all dependencies and prepares the environment.

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
NC='\033[0m'

echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}  CEFR Speaking Exam - Setup            ${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""

# 1. Check prerequisites
echo -e "${CYAN}[1/5] Checking prerequisites...${NC}"

MISSING=0

if ! command -v python3 &> /dev/null; then
    echo -e "${RED}  x python3 not found (need 3.11+)${NC}"
    MISSING=1
else
    PY_VER=$(python3 --version 2>&1 | awk '{print $2}')
    echo -e "${GREEN}  + python3 $PY_VER${NC}"
fi

if ! command -v node &> /dev/null; then
    echo -e "${RED}  x node not found (need 18+)${NC}"
    MISSING=1
else
    NODE_VER=$(node --version)
    echo -e "${GREEN}  + node $NODE_VER${NC}"
fi

if ! command -v npm &> /dev/null; then
    echo -e "${RED}  x npm not found${NC}"
    MISSING=1
else
    NPM_VER=$(npm --version)
    echo -e "${GREEN}  + npm $NPM_VER${NC}"
fi

if [ $MISSING -eq 1 ]; then
    echo -e "${RED}Please install missing prerequisites and re-run.${NC}"
    exit 1
fi

echo ""

# 2. Environment file
echo -e "${CYAN}[2/5] Setting up environment...${NC}"

if [ -f "$PROJECT_ROOT/.env" ]; then
    echo -e "${YELLOW}  .env already exists, skipping.${NC}"
else
    cp "$PROJECT_ROOT/.env.example" "$PROJECT_ROOT/.env"
    echo -e "${GREEN}  Created .env from .env.example${NC}"
    echo -e "${YELLOW}  IMPORTANT: Edit .env and add your API keys:${NC}"
    echo -e "    - ANTHROPIC_API_KEY (required)"
    echo -e "    - OPENAI_API_KEY (required)"
    echo -e "    - ELEVENLABS_API_KEY (optional, falls back to Web Speech API)"
    echo -e "    - HEYGEN_API_KEY (optional, falls back to SVG avatar)"
fi

# Also copy to backend if separate .env is needed
if [ ! -f "$PROJECT_ROOT/backend/.env" ]; then
    ln -sf "$PROJECT_ROOT/.env" "$PROJECT_ROOT/backend/.env" 2>/dev/null || \
        cp "$PROJECT_ROOT/.env" "$PROJECT_ROOT/backend/.env"
fi

echo ""

# 3. Backend dependencies
echo -e "${CYAN}[3/5] Installing backend dependencies...${NC}"

cd "$PROJECT_ROOT/backend"

if [ ! -d ".venv" ]; then
    python3 -m venv .venv
    echo -e "${GREEN}  Created Python virtual environment${NC}"
fi

# Activate venv
source .venv/bin/activate 2>/dev/null || source .venv/Scripts/activate 2>/dev/null || true

pip install --quiet --upgrade pip
pip install --quiet -r requirements.txt
echo -e "${GREEN}  Backend dependencies installed${NC}"

echo ""

# 4. Frontend dependencies
echo -e "${CYAN}[4/5] Installing frontend dependencies...${NC}"

cd "$PROJECT_ROOT/frontend"
npm ci --silent 2>/dev/null || npm install --silent
echo -e "${GREEN}  Frontend dependencies installed${NC}"

# Install Playwright browsers for E2E testing
echo -e "${CYAN}  Installing Playwright browsers...${NC}"
npx playwright install chromium --with-deps 2>/dev/null || \
    npx playwright install chromium || \
    echo -e "${YELLOW}  Playwright browser install skipped (run 'npx playwright install' manually)${NC}"

echo ""

# 5. Database init
echo -e "${CYAN}[5/5] Initializing database...${NC}"

mkdir -p "$PROJECT_ROOT/backend/data"
echo -e "${GREEN}  Database directory ready (SQLite auto-creates on first run)${NC}"

echo ""
echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}  Setup complete!${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""
echo -e "Next steps:"
echo -e "  1. Edit ${CYAN}.env${NC} with your API keys"
echo -e "  2. Run ${CYAN}./scripts/dev.sh${NC} to start development"
echo -e "  3. Open ${CYAN}http://localhost:5173${NC} in your browser"
echo ""

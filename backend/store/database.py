from __future__ import annotations

import logging
from pathlib import Path

import aiosqlite

logger = logging.getLogger(__name__)

_SCHEMA_SQL = """
CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    language TEXT NOT NULL,
    target_level TEXT,
    auto_detect BOOLEAN DEFAULT 0,
    state TEXT DEFAULT 'CREATED',
    current_round INTEGER DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP
);

CREATE TABLE IF NOT EXISTS rounds (
    id TEXT PRIMARY KEY,
    session_id TEXT NOT NULL REFERENCES sessions(id),
    round_number INTEGER NOT NULL,
    question_id TEXT,
    question_text TEXT,
    question_text_en TEXT,
    question_topic TEXT,
    expected_level TEXT,
    transcription TEXT,
    transcription_confidence REAL,
    grammar_score INTEGER,
    vocabulary_score INTEGER,
    fluency_score INTEGER,
    pronunciation_score INTEGER,
    coherence_score INTEGER,
    total_score INTEGER,
    cefr_level TEXT,
    feedback_json TEXT,
    detected_errors_json TEXT,
    audio_duration_ms INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(session_id, round_number)
);

CREATE INDEX IF NOT EXISTS idx_rounds_session ON rounds(session_id);
"""


class Database:
    def __init__(self, db_path: str = "./exam_data.db") -> None:
        # Strip the SQLAlchemy prefix if present
        clean_path = db_path
        for prefix in ("sqlite+aiosqlite:///", "sqlite:///"):
            if clean_path.startswith(prefix):
                clean_path = clean_path[len(prefix):]
                break
        self._db_path = clean_path
        self._connection: aiosqlite.Connection | None = None

    async def connect(self) -> None:
        logger.info("Connecting to SQLite at %s", self._db_path)
        Path(self._db_path).parent.mkdir(parents=True, exist_ok=True)
        self._connection = await aiosqlite.connect(self._db_path)
        self._connection.row_factory = aiosqlite.Row
        await self._connection.executescript(_SCHEMA_SQL)
        await self._connection.commit()
        logger.info("Database initialized successfully")

    async def disconnect(self) -> None:
        if self._connection:
            await self._connection.close()
            self._connection = None
            logger.info("Database connection closed")

    @property
    def conn(self) -> aiosqlite.Connection:
        if self._connection is None:
            raise RuntimeError("Database not connected. Call connect() first.")
        return self._connection

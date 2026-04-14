from __future__ import annotations

from pydantic import field_validator
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    # API Keys
    anthropic_api_key: str = ""
    openai_api_key: str = ""
    elevenlabs_api_key: str = ""
    heygen_api_key: str = ""

    # App config
    app_version: str = "1.0.0"
    cors_origins: str = "http://localhost:5173"
    max_rounds: int = 5
    round_time_limit: int = 90
    database_url: str = "sqlite+aiosqlite:///./exam_data.db"

    # Claude
    claude_model: str = "claude-sonnet-4-20250514"

    # Whisper
    whisper_model: str = "whisper-1"

    # ElevenLabs
    elevenlabs_model: str = "eleven_multilingual_v2"

    @property
    def cors_origins_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    model_config = {"env_file": ".env", "env_file_encoding": "utf-8", "extra": "ignore"}


settings = Settings()

from __future__ import annotations

from pathlib import Path
from typing import Literal

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=Path(__file__).parent.parent.parent / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # Application
    environment: Literal["development", "staging", "production"] = "development"
    log_level: str = "INFO"

    # Database
    database_url: str = "sqlite:///./data/features.db"
    raw_zone_db: str = "sqlite:///./data/raw_zone.db"

    # Google Drive / Sheets
    google_drive_credentials_path: str | None = None
    google_sheets_id: str | None = None

    # External APIs
    fred_api_key: str | None = None
    gdelt_base_url: str = "https://gdelt-open-data.s3.amazonaws.com"

    # Prefect
    prefect_api_url: str = "http://localhost:4200/api"

    # Local LLM
    ollama_base_url: str = "http://localhost:11434"

    # API
    api_host: str = "0.0.0.0"
    api_port: int = 8000
    cors_origins: list[str] = Field(default_factory=lambda: ["http://localhost:3000"])

    @property
    def is_dev(self) -> bool:
        return self.environment == "development"


settings = Settings()
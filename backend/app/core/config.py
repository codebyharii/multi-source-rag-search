"""Application settings loaded from environment variables via pydantic-settings."""

from __future__ import annotations

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Centralized configuration for the Multi-Source RAG backend."""

    model_config = SettingsConfigDict(
        env_file=(".env", "../.env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # Application
    app_env: str = "development"
    app_name: str = "multi-source-rag-search"
    app_version: str = "0.1.0"
    log_level: str = "INFO"

    # Database
    database_url: str = "postgresql+asyncpg://raguser:ragpass@localhost:5432/ragdb"

    # Redis
    redis_url: str = "redis://localhost:6379/0"

    # Auth & JWT
    jwt_secret: str = "dev-insecure-secret-change-me-in-production-64chars"
    encryption_key: str = ""  # 32-byte URL-safe base64 Fernet key in production
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 15
    refresh_token_expire_days: int = 7
    cookie_secure: bool = False  # Set True in production over HTTPS

    # Google OAuth 2.0
    google_client_id: str = ""
    google_client_secret: str = ""
    google_redirect_uri: str = "http://localhost:8000/api/v1/auth/google/callback"
    frontend_url: str = "http://localhost:3000"

    # Resend (Transactional Email)
    resend_api_key: str = ""
    resend_from_email: str = "onboarding@resend.dev"

    # Ingestion & Storage
    upload_dir: str = "./uploads"
    max_upload_bytes: int = 25 * 1024 * 1024  # 25 MB
    # inprocess: ingest inside the API process (dev, single node).
    # arq: enqueue on Redis for a separate `arq` worker (needs a shared vector store).
    ingestion_backend: str = "inprocess"
    chunk_size_chars: int = 2000  # ~500-800 tokens depending on text
    chunk_overlap_chars: int = 250
    embedding_model: str = "all-MiniLM-L6-v2"

    # Vector Store
    vector_store: str = "chroma"
    chroma_host: str = "localhost"
    chroma_port: int = 8001
    chroma_persist_dir: str = "./chroma_db"

    # LLM Provider (auto | anthropic | groq | gemini | openrouter | ollama)
    llm_provider: str = "auto"
    anthropic_api_key: str = ""
    anthropic_model: str = "claude-3-5-sonnet-latest"
    groq_api_key: str = ""
    groq_model: str = "openai/gpt-oss-120b"
    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.5-flash-lite"
    openrouter_api_key: str = ""
    openrouter_model: str = "openrouter/free"
    ollama_base_url: str = "http://localhost:11434"
    ollama_model: str = "gemma4:e4b"
    # Questions per account (0 = no limit), counted over this many hours (0 = forever)
    question_limit: int = 5
    question_limit_window_hours: int = 24
    unlimited_emails: str = ""  # comma-separated accounts with no limit

    retrieval_top_k: int = 5
    retrieval_candidate_k: int = 20
    enable_hybrid_search: bool = True
    enable_rerank: bool = True
    rerank_provider: str = "cross_encoder"  # cross_encoder | cohere | noop
    rerank_model: str = "BAAI/bge-reranker-base"
    cohere_api_key: str = ""

    # CORS
    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000"

    @property
    def cors_origins_list(self) -> list[str]:
        """Parse comma-separated CORS origins into a clean list."""
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    """Return a cached Settings instance so env parsing happens once."""
    return Settings()

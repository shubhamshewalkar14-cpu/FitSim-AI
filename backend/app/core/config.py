import ipaddress
from functools import lru_cache
from typing import List, Tuple
from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


def normalize_database_url(url: str) -> str:
    """Normalize standard postgres:// or postgresql:// URLs to use psycopg v3."""
    if url.startswith("postgres://"):
        return "postgresql+psycopg://" + url.removeprefix("postgres://")
    if url.startswith("postgresql://"):
        return "postgresql+psycopg://" + url.removeprefix("postgresql://")
    return url


class Settings(BaseSettings):
    app_name: str = "FitSim AI API"
    api_v1_prefix: str = "/api/v1"
    app_env: str = "development"
    database_url: str = "sqlite:///./fitsim_dev.db"
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000,http://127.0.0.1:3000"
    supabase_url: str = ""
    supabase_jwt_secret: str = ""
    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.5-flash"
    rate_limit_per_minute: int = 60
    trusted_proxy_cidrs: str = ""
    allow_dev_fallback_auth: bool = False

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    @field_validator("database_url", mode="before")
    @classmethod
    def _normalize_db_url(cls, value: str) -> str:
        return normalize_database_url(value) if isinstance(value, str) else value

    @field_validator("trusted_proxy_cidrs")
    @classmethod
    def _validate_trusted_proxy_cidrs(cls, value: str) -> str:
        for entry in value.split(","):
            cidr = entry.strip()
            if cidr:
                ipaddress.ip_network(cidr, strict=False)
        return value

    @property
    def trusted_proxy_networks(self) -> Tuple[ipaddress._BaseNetwork, ...]:
        return tuple(
            ipaddress.ip_network(entry.strip(), strict=False)
            for entry in self.trusted_proxy_cidrs.split(",")
            if entry.strip()
        )

    @property
    def cors_origin_list(self) -> List[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()

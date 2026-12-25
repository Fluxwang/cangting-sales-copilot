from pathlib import Path

from pydantic import PositiveFloat, PositiveInt, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=ROOT / 'backend' / '.env', extra='ignore')

    database_path: Path = ROOT / 'backend' / 'lanxi.sqlite3'
    frontend_dir: Path = ROOT / 'frontend' / 'dist'
    secure_cookie: bool = False
    openrouter_api_key: SecretStr | None = None
    openrouter_model: str = 'openai/gpt-6.2-sol'
    openrouter_timeout: PositiveFloat = 25
    max_content_length: PositiveInt = 2000
    visitor_calls_per_minute: PositiveInt = 10
    site_calls_per_day: PositiveInt = 300

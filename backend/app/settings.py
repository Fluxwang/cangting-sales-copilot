from pathlib import Path

from pydantic import AliasChoices, Field, PositiveFloat, PositiveInt, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=ROOT / '.env', extra='ignore', env_ignore_empty=True, populate_by_name=True,
    )

    database_path: Path = ROOT / 'backend' / 'lanxi.sqlite3'
    frontend_dir: Path = ROOT / 'frontend' / 'dist'
    secure_cookie: bool = False
    # 任意 OpenAI 兼容的 Chat Completions 接口；旧的 OPENROUTER_* 变量名仍可用
    llm_base_url: str = 'https://openrouter.ai/api/v1'
    llm_api_key: SecretStr | None = Field(None, validation_alias=AliasChoices('LLM_API_KEY', 'OPENROUTER_API_KEY'))
    llm_model: str = Field('openai/gpt-6.1-sol', validation_alias=AliasChoices('LLM_MODEL', 'OPENROUTER_MODEL'))
    llm_timeout: PositiveFloat = Field(25, validation_alias=AliasChoices('LLM_TIMEOUT', 'OPENROUTER_TIMEOUT'))
    # 飞书机器人（可选），见 app/feishu.py
    feishu_app_id: str = ''
    feishu_app_secret: SecretStr | None = None
    max_content_length: PositiveInt = 2000
    visitor_calls_per_minute: PositiveInt = 10
    site_calls_per_day: PositiveInt = 300

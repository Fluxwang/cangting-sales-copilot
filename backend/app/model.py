import json
from typing import Any, Protocol, TypeVar

import httpx
from fastapi import HTTPException
from pydantic import BaseModel

from .settings import Settings
from .store import Store

OUTPUT = TypeVar('OUTPUT', bound=BaseModel)


class ModelClient(Protocol):
    def complete(self, task: str, system: str, data: dict[str, Any], schema: dict[str, Any]) -> object: ...


class ModelUnavailable(Exception):
    pass


class OpenRouter:
    def __init__(self, api_key: str, model: str, timeout: float):
        self.api_key = api_key
        self.model = model
        self.timeout = timeout

    def complete(self, task: str, system: str, data: dict[str, Any], schema: dict[str, Any]) -> object:
        try:
            response = httpx.post(
                'https://openrouter.ai/api/v1/chat/completions',
                headers={'Authorization': f'Bearer {self.api_key}'},
                timeout=self.timeout,
                json={
                    'model': self.model,
                    'messages': [
                        {'role': 'system', 'content': system},
                        {'role': 'user', 'content': json.dumps(data, ensure_ascii=False)},
                    ],
                    'provider': {'require_parameters': True},
                    'response_format': {
                        'type': 'json_schema', 'json_schema': {'name': task, 'strict': True, 'schema': schema},
                    },
                    'max_tokens': 4000,
                },
            )
            response.raise_for_status()
            choice = response.json()['choices'][0]
            if choice['finish_reason'] != 'stop':
                raise ModelUnavailable('模型回复未完整结束')
            return json.loads(choice['message']['content'])
        except (httpx.HTTPError, ValueError, KeyError, IndexError, TypeError) as error:
            raise ModelUnavailable('暂时无法获得模型回复') from error


class ModelCalls:
    def __init__(self, store: Store, settings: Settings, client: ModelClient | None):
        self.store = store
        self.settings = settings
        key = settings.openrouter_api_key.get_secret_value() if settings.openrouter_api_key else ''
        self.client = client if client is not None else (
            OpenRouter(key, settings.openrouter_model, settings.openrouter_timeout) if key else None
        )

    def complete(self, visitor_id: str, task: str, system: str, data: dict[str, Any], output: type[OUTPUT]) -> OUTPUT:
        if self.client is None:
            raise HTTPException(503, 'AI 模型尚未配置')
        self.store.reserve_call(visitor_id, self.settings.visitor_calls_per_minute, self.settings.site_calls_per_day)
        try:
            return output.model_validate(self.client.complete(task, system, data, output.model_json_schema()))
        except (ModelUnavailable, TimeoutError, httpx.HTTPError) as error:
            raise HTTPException(503, 'AI 模型暂时无法完成请求，请稍后再试') from error

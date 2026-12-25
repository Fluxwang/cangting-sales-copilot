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


class ChatCompletions:
    """OpenAI 兼容接口。服务商需要支持 json_schema 结构化输出。"""

    def __init__(self, base_url: str, api_key: str, model: str, timeout: float):
        self.url = f"{base_url.rstrip('/')}/chat/completions"
        # OpenRouter 有自己的路由参数和长度参数，其他服务商按 OpenAI 的写法发
        self.options: dict[str, Any] = (
            {'provider': {'require_parameters': True}, 'max_tokens': 4000}
            if httpx.URL(base_url).host == 'openrouter.ai' else {'max_completion_tokens': 4000}
        )
        self.api_key = api_key
        self.model = model
        self.timeout = timeout

    def complete(self, task: str, system: str, data: dict[str, Any], schema: dict[str, Any]) -> object:
        try:
            response = httpx.post(
                self.url,
                headers={'Authorization': f'Bearer {self.api_key}'},
                timeout=self.timeout,
                json={
                    'model': self.model,
                    'messages': [
                        {'role': 'system', 'content': system},
                        {'role': 'user', 'content': json.dumps(data, ensure_ascii=False)},
                    ],
                    'response_format': {
                        'type': 'json_schema', 'json_schema': {'name': task, 'strict': True, 'schema': schema},
                    },
                    **self.options,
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
        key = settings.llm_api_key.get_secret_value() if settings.llm_api_key else ''
        self.client = client if client is not None else (
            ChatCompletions(settings.llm_base_url, key, settings.llm_model, settings.llm_timeout) if key else None
        )

    def complete(self, visitor_id: str, task: str, system: str, data: dict[str, Any], output: type[OUTPUT]) -> OUTPUT:
        if self.client is None:
            raise HTTPException(503, 'AI 模型尚未配置')
        self.store.reserve_call(visitor_id, self.settings.visitor_calls_per_minute, self.settings.site_calls_per_day)
        try:
            return output.model_validate(self.client.complete(task, system, data, output.model_json_schema()))
        except (ModelUnavailable, TimeoutError, httpx.HTTPError) as error:
            raise HTTPException(503, 'AI 模型暂时无法完成请求，请稍后再试') from error

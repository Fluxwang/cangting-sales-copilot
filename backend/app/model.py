import json
from typing import Any, Protocol, TypeVar

import httpx
from fastapi import HTTPException
from pydantic import BaseModel, ValidationError

from .settings import Settings
from .store import Store

OUTPUT = TypeVar('OUTPUT', bound=BaseModel)


class ModelClient(Protocol):
    # image 是 data URL，只有问题附图时才传
    def complete(self, task: str, system: str, data: dict[str, Any], schema: dict[str, Any],
                 image: str | None = None) -> object: ...


class ModelUnavailable(Exception):
    pass


class InvalidOutput(ModelUnavailable):
    """模型答完了，但内容不符合 JSON 结构要求。"""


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

    def complete(self, task: str, system: str, data: dict[str, Any], schema: dict[str, Any],
                 image: str | None = None) -> object:
        return self.request(system, data, {
            'type': 'json_schema', 'json_schema': {'name': task, 'strict': True, 'schema': schema},
        }, image)

    def request(self, system: str, data: dict[str, Any], response_format: dict[str, Any],
                image: str | None = None) -> object:
        text = json.dumps(data, ensure_ascii=False)
        content: Any = text if image is None else [
            {'type': 'text', 'text': text}, {'type': 'image_url', 'image_url': {'url': image}},
        ]
        try:
            response = httpx.post(
                self.url,
                headers={'Authorization': f'Bearer {self.api_key}'},
                timeout=self.timeout,
                json={
                    'model': self.model,
                    'messages': [
                        {'role': 'system', 'content': system},
                        {'role': 'user', 'content': content},
                    ],
                    'response_format': response_format,
                    **self.options,
                },
            )
            response.raise_for_status()
            choice = response.json()['choices'][0]
            if choice['finish_reason'] != 'stop':
                raise ModelUnavailable('模型回复未完整结束')
            answer = choice['message']['content']
        except (httpx.HTTPError, ValueError, KeyError, IndexError, TypeError) as error:
            raise ModelUnavailable('暂时无法获得模型回复') from error
        try:
            return json.loads(answer)
        except (ValueError, TypeError) as error:
            raise InvalidOutput('模型回复不是有效的 JSON') from error


class DeepSeek(ChatCompletions):
    """DeepSeek 官方接口只保证输出 JSON，字段要求写进提示词。"""

    def __init__(self, base_url: str, api_key: str, model: str, timeout: float):
        super().__init__(base_url, api_key, model, timeout)
        # 关闭思考会漏拦“22 号我们机器就过来”这类改述，所以保留低强度思考；思考也占用输出长度
        self.options = {'reasoning_effort': 'low', 'max_tokens': 8000}

    def complete(self, task: str, system: str, data: dict[str, Any], schema: dict[str, Any],
                 image: str | None = None) -> object:
        system = (f'{system}\n\n只输出一个 JSON 对象，不要输出其他文字，必须符合这个 JSON Schema：\n'
                  f'{json.dumps(schema, ensure_ascii=False)}')
        return self.request(system, data, {'type': 'json_object'}, image)


def build_client(settings: Settings) -> ModelClient | None:
    if settings.llm_provider == 'deepseek':
        kind, url, key, model = (
            DeepSeek, settings.deepseek_base_url, settings.deepseek_api_key, settings.deepseek_model)
    else:
        kind, url, key, model = ChatCompletions, settings.llm_base_url, settings.llm_api_key, settings.llm_model
    secret = key.get_secret_value() if key else ''
    return kind(url, secret, model, settings.llm_timeout) if secret else None


class ModelCalls:
    def __init__(self, store: Store, settings: Settings, client: ModelClient | None):
        self.store = store
        self.settings = settings
        self.client = client if client is not None else build_client(settings)

    def complete(self, visitor_id: str, task: str, system: str, data: dict[str, Any], output: type[OUTPUT],
                 image: str | None = None) -> OUTPUT:
        if self.client is None:
            raise HTTPException(503, 'AI 模型尚未配置')
        schema = output.model_json_schema()
        extra = {'image': image} if image else {}
        deepseek = isinstance(self.client, DeepSeek)
        retry_format = deepseek
        while True:
            self.store.reserve_call(visitor_id, self.settings.visitor_calls_per_minute, self.settings.site_calls_per_day)
            try:
                return output.model_validate(self.client.complete(task, system, data, schema, **extra))
            except (InvalidOutput, ValidationError) as error:
                if retry_format:
                    retry_format = False
                    continue
                if isinstance(error, ValidationError) and not deepseek:
                    raise
                raise HTTPException(503, 'AI 模型输出格式有误，请重试') from error
            except (ModelUnavailable, TimeoutError, httpx.HTTPError) as error:
                raise HTTPException(503, 'AI 模型暂时无法完成请求，请稍后再试') from error

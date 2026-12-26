import json

import httpx
import pytest

from app import model
from app.model import ChatCompletions, DeepSeek, ModelUnavailable, build_client
from app.settings import Settings

SCHEMA = {'type': 'object', 'properties': {'text': {'type': 'string'}}, 'required': ['text']}


def fake_post(monkeypatch, *contents):
    sent, replies = [], list(contents)

    def post(url, **kwargs):
        sent.append((url, kwargs['json']))
        body = {'choices': [{'finish_reason': 'stop', 'message': {'content': replies.pop(0)}}]}
        return httpx.Response(200, json=body, request=httpx.Request('POST', url))

    monkeypatch.setattr(model.httpx, 'post', post)
    return sent


def test_provider_switches_with_one_setting():
    keys = dict(llm_api_key='a', deepseek_api_key='b', _env_file=None)
    gpt = build_client(Settings(llm_provider='gpt', **keys))
    deepseek = build_client(Settings(llm_provider='deepseek', **keys))
    assert type(gpt) is ChatCompletions and gpt.api_key == 'a'
    assert type(deepseek) is DeepSeek and deepseek.api_key == 'b'
    assert build_client(Settings(llm_provider='deepseek', llm_api_key='a', deepseek_api_key=None, _env_file=None)) is None


@pytest.mark.parametrize('bad', ['{"text": "少了引号', '{"other": 1}', '[]'])
def test_deepseek_retries_bad_output_once(monkeypatch, bad):
    client = DeepSeek('https://api.deepseek.com', 'k', 'deepseek-flash', 1)
    sent = fake_post(monkeypatch, bad, '{"text": "好"}')
    assert client.complete('t', '规则', {}, SCHEMA) == {'text': '好'}
    url, body = sent[0]
    assert url == 'https://api.deepseek.com/chat/completions'
    assert body['response_format'] == {'type': 'json_object'}
    assert json.dumps(SCHEMA) in body['messages'][0]['content']

    sent = fake_post(monkeypatch, bad, bad)
    with pytest.raises(ModelUnavailable):
        client.complete('t', '规则', {}, SCHEMA)
    assert len(sent) == 2


def test_gpt_keeps_strict_schema(monkeypatch):
    sent = fake_post(monkeypatch, '{"text": "好"}')
    ChatCompletions('https://example.com/v1', 'k', 'gpt', 1).complete('t', '规则', {}, SCHEMA)
    assert sent[0][1]['response_format']['json_schema']['strict'] is True

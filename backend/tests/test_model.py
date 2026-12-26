import httpx
import pytest

from app import model
from app.model import ChatCompletions, DeepSeek, build_client
from app.settings import Settings
from test_ai import DRAFT, MESSAGES, client
from test_images import PNG_URL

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


@pytest.mark.parametrize('bad', [
    '{"answer": "少了引号', '{"answer": "没识别结果", "sourceIds": []}', '[]',
    '{"answer": "类型错误", "sourceIds": [], "imageText": null}',
])
def test_deepseek_retries_bad_output_once(tmp_path, monkeypatch, bad):
    deepseek = DeepSeek('https://api.deepseek.com', 'k', 'deepseek-flash', 1)
    good = '{"answer": "看到了。[图片]", "sourceIds": [], "imageText": "字"}'
    with client(tmp_path, deepseek) as app:
        sent = fake_post(monkeypatch, bad, good)
        assert app.post(MESSAGES, json={'text': '看图', 'image': PNG_URL}).status_code == 200
        assert len(sent) == 2

        failed = fake_post(monkeypatch, bad, bad)
        assert app.post(MESSAGES, json={'text': '再看一下', 'image': PNG_URL}).status_code == 503
        assert len(failed) == 2

    url, body = sent[0]
    assert url == 'https://api.deepseek.com/chat/completions'
    assert body['response_format'] == {'type': 'json_object'}
    assert 'imageText' in body['messages'][0]['content']
    assert sent[1][1]['messages'][1]['content'][1]['image_url']['url'] == PNG_URL


@pytest.mark.parametrize('limit', ['site_calls_per_day', 'visitor_calls_per_minute'])
def test_deepseek_cannot_issue_retry_over_quota(tmp_path, monkeypatch, limit):
    deepseek = DeepSeek('https://api.deepseek.com', 'k', 'deepseek-flash', 1)
    sent = fake_post(monkeypatch, '[]')
    with client(tmp_path, deepseek, **{limit: 1}) as app:
        assert app.post(MESSAGES, json={'text': '问一句'}).status_code == 429
    assert len(sent) == 1


def test_deepseek_draft_retries_field_type_and_counts_both_attempts(tmp_path, monkeypatch):
    deepseek = DeepSeek('https://api.deepseek.com', 'k', 'deepseek-flash', 1)
    sent = fake_post(monkeypatch, '{"text": null}', '{"text": "贺工您好。"}', '{"issues": []}')
    with client(tmp_path, deepseek, site_calls_per_day=3) as app:
        draft = app.post(DRAFT, json={'route': 'to_hexu', 'purpose': '向贺工问好'})
        assert draft.json()['text'] == '贺工您好。'
        assert draft.json()['check']['status'] == 'complete'
        assert app.post(MESSAGES, json={'text': '问一句'}).status_code == 429
    assert len(sent) == 3


def test_gpt_keeps_strict_schema(monkeypatch):
    sent = fake_post(monkeypatch, '{"text": "好"}')
    ChatCompletions('https://example.com/v1', 'k', 'gpt', 1).complete('t', '规则', {}, SCHEMA)
    assert sent[0][1]['response_format']['json_schema']['strict'] is True

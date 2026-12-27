import base64
from io import BytesIO
import sqlite3

from PIL import Image
import pytest

from app import images
from app.feishu import handle_message, parse_message
from app.images import MAX_IMAGE_BYTES
from test_ai import MESSAGES, THREAD, FakeModel, client
from test_feishu import make_bot


def picture(image_format):
    buffer = BytesIO()
    Image.new('RGB', (16, 16), 'blue').save(buffer, image_format)
    return buffer.getvalue()


PNG = picture('PNG')
PNG_URL = 'data:image/png;base64,' + base64.b64encode(PNG).decode()


class ImageModel(FakeModel):
    def __init__(self, *results):
        super().__init__(*results)
        self.calls = []

    def complete(self, task, system, data, schema, image=None):
        self.calls.append((system, data, schema, image))
        return super().complete(task, system, data, schema)


def test_image_answer_is_kept_and_can_be_followed_up(tmp_path):
    model = ImageModel(
        {'answer': '袁工在问机器价格。[图片]', 'sourceIds': [], 'imageText': '袁工：机器多少钱？'},
        {'answer': '他问的是机器价格。[图片]', 'sourceIds': []},
        {'answer': '没有手机号。', 'sourceIds': []},
    )
    with client(tmp_path, model) as app:
        asking, reply = app.post(MESSAGES, json={'text': ' ', 'image': PNG_URL}).json()['messages']
        assert asking['text']
        assert reply['text'] == '袁工在问机器价格。[图片]'
        assert reply['usesImage'] is True and reply['sources'] == []
        assert model.calls[0][3] == PNG_URL
        assert 'imageText' in model.calls[0][2]['required']

        picture = app.get(f"/api/assistant/images/{asking['imageId']}")
        assert picture.content == PNG and picture.headers['content-type'] == 'image/png'

        follow_up = app.post(MESSAGES, json={'text': '他问的什么？'}).json()['messages'][1]
        assert follow_up['text'] == '他问的是机器价格。[图片]' and follow_up['usesImage'] is True
        assert model.calls[1][3] is None
        assert model.calls[1][1]['history'][1]['imageText'] == '袁工：机器多少钱？'
        # 既没有原话也没引用图片，仍按没有依据处理
        assert app.post(MESSAGES, json={'text': '手机号？'}).json()['messages'][1]['text'] == '资料中没有找到依据'


def test_images_are_private_and_deleted_with_the_thread(tmp_path):
    answer = {'answer': '看到了。[图片]', 'sourceIds': [], 'imageText': '字'}
    with client(tmp_path, ImageModel(answer, answer)) as app:
        for remove in (lambda: app.delete(THREAD), lambda: app.post('/api/demo/reset')):
            url = '/api/assistant/images/' + app.post(
                MESSAGES, json={'text': '看图', 'image': PNG_URL}).json()['messages'][0]['imageId']
            owner = dict(app.cookies)
            app.cookies.clear()
            assert app.get(url).status_code == 404
            app.cookies.clear()
            app.cookies.update(owner)
            assert app.get(url).status_code == 200
            remove()
            assert app.get(url).status_code == 404


def test_bad_images_are_rejected_before_calling_the_model(tmp_path):
    def url(data):
        return 'data:image/png;base64,' + base64.b64encode(data).decode()

    model = ImageModel()
    with client(tmp_path, model) as app:
        for image, status in [
            ('https://example.com/a.png', 422), ('data:image/png;base64,@@', 422), (url(b'<svg></svg>'), 422),
            ('data:image/png;base64,中文', 422), (url(PNG[:8]), 422), (url(PNG + b'0' * MAX_IMAGE_BYTES), 413),
        ]:
            assert app.post(MESSAGES, json={'text': '看图', 'image': image}).status_code == status
        assert app.post(MESSAGES, json={'text': ' '}).status_code == 422
        assert app.get(THREAD).json()['messages'] == []
        assert model.calls == []


@pytest.mark.parametrize('image_format', ['JPEG', 'PNG', 'WEBP'])
def test_truncated_picture_is_rejected_but_complete_picture_is_accepted(tmp_path, image_format):
    data = picture(image_format)
    model = ImageModel({'answer': '看到了。[图片]', 'sourceIds': [], 'imageText': '字'})
    with client(tmp_path, model, visitor_calls_per_minute=1) as app:
        for raw, status in [(data[:-1], 422), (data, 200)]:
            url = 'data:image/png;base64,' + base64.b64encode(raw).decode()
            assert app.post(MESSAGES, json={'text': '看图', 'image': url}).status_code == status
    assert len(model.calls) == 1
    assert model.calls[0][3].startswith(f'data:image/{image_format.lower()};base64,')


def test_image_pixel_limit_is_checked_before_calling_model(tmp_path, monkeypatch):
    monkeypatch.setattr(images, 'MAX_IMAGE_PIXELS', 255)
    model = ImageModel()
    with client(tmp_path, model) as app:
        assert app.post(MESSAGES, json={'text': '看图', 'image': PNG_URL}).status_code == 413
    assert model.calls == []


@pytest.mark.parametrize('reset', [False, True])
def test_deleting_thread_scrubs_image_bytes_from_database_and_wal(tmp_path, monkeypatch, reset):
    path = tmp_path / 'demo.sqlite3'
    wal = path.with_suffix('.sqlite3-wal')
    connect = sqlite3.connect

    def insecure_default(*args, **kwargs):
        db = connect(*args, **kwargs)
        db.execute('PRAGMA secure_delete = OFF')
        return db

    monkeypatch.setattr(sqlite3, 'connect', insecure_default)
    answer = {'answer': '看到了。[图片]', 'sourceIds': [], 'imageText': '字'}
    with client(tmp_path, ImageModel(answer, answer)) as app:
        reader = connect(path)
        try:
            assert app.post(MESSAGES, json={'text': '看图', 'image': PNG_URL}).status_code == 200
            reader.execute('PRAGMA wal_checkpoint(TRUNCATE)').fetchone()
            assert PNG in path.read_bytes()
            assert app.post(MESSAGES, json={'text': '再看一张图', 'image': PNG_URL}).status_code == 200
            assert PNG in wal.read_bytes()

            result = app.post('/api/demo/reset') if reset else app.delete(THREAD)
            assert result.status_code == 200
            assert PNG not in path.read_bytes()
            assert wal.stat().st_size == 0
        finally:
            reader.close()


def test_feishu_reads_image_and_mixed_messages(tmp_path):
    assert parse_message('image', '{"image_key": "img_1"}') == ('', 'img_1')
    assert parse_message('text', '{"text": "@_user_1 红线"}') == ('红线', None)
    post = '{"title": "", "content": [[{"tag": "img", "image_key": "img_2"}], [{"tag": "text", "text": "怎么回？"}]]}'
    assert parse_message('post', post) == ('怎么回？', 'img_2')
    assert parse_message('audio', '{"file_key": "f"}') == ('', None)

    model = ImageModel({'answer': '袁工在问价格。[图片]', 'sourceIds': [], 'imageText': '多少钱'})
    bot = make_bot(tmp_path, model)
    assert bot.reply('ou_demo', 'oc_private', '', PNG).plain() == '袁工在问价格。[图片]'
    assert model.calls[0][3] == PNG_URL
    assert '只支持' in bot.reply('ou_demo', 'oc_private', '', b'GIF89a').plain()


def test_feishu_post_with_clear_title_keeps_history_and_processes_image(tmp_path):
    answer = {'answer': '看到了。[图片]', 'sourceIds': [], 'imageText': '字'}
    model = ImageModel(answer, answer)
    bot = make_bot(tmp_path, model)
    bot.reply('ou_demo', 'oc_private', '先看这张图', PNG)
    result = handle_message(
        bot, 'om_test', 'ou_demo', 'oc_private', 'post',
        '{"title": "清空对话", "content": [[{"tag": "img", "image_key": "img_2"}]]}',
        lambda _message_id, _image_key: PNG,
    )
    assert result.text == '看到了。[图片]'
    history = bot.store.thread('feishu:ou_demo:oc_private')[1]
    assert len(history) == 4
    assert bot.store.image('feishu:ou_demo:oc_private', history[0]['imageId']).data == PNG


def test_feishu_history_is_scoped_to_sender_and_chat(tmp_path):
    image_answer = {'answer': '私聊截图。[图片]', 'sourceIds': [], 'imageText': '私聊截图内容'}
    answer = {'answer': '资料。', 'sourceIds': []}
    model = ImageModel(image_answer, answer, answer, answer, answer)
    bot = make_bot(tmp_path, model)
    # 旧版按发送者混存的历史也不能带进新版会话。
    bot.store.ensure_visitor('feishu:ou_demo')
    bot.store.save_thread('feishu:ou_demo', 0, [{'imageText': '旧版混合历史'}])
    bot.reply('ou_demo', 'oc_private', '', PNG)
    bot.reply('ou_demo', 'oc_group_1', '上一张图？')
    bot.reply('ou_demo', 'oc_group_2', '上一张图？')
    bot.reply('ou_other', 'oc_group_1', '上一张图？')
    bot.reply('ou_demo', 'oc_private', '上一张图？')

    assert [call[1]['history'] for call in model.calls[:4]] == [[], [], [], []]
    assert model.calls[4][1]['history'][-1]['imageText'] == '私聊截图内容'
    assert bot.reply('ou_demo', 'oc_group_1', '清空对话').text == '对话已清空'
    assert len(bot.store.thread('feishu:ou_demo:oc_private')[1]) == 4


def test_png_with_trailing_data_is_accepted():
    assert images.read_image(PNG + b'extra').mime == 'image/png'


def test_clearing_succeeds_while_another_connection_is_reading(tmp_path, monkeypatch):
    connect = sqlite3.connect
    monkeypatch.setattr(sqlite3, 'connect', lambda path: connect(path, timeout=0.05))
    answer = {'answer': '看到了。[图片]', 'sourceIds': [], 'imageText': '字'}
    with client(tmp_path, ImageModel(answer)) as app:
        app.post(MESSAGES, json={'text': '看图', 'image': PNG_URL})
        reader = connect(tmp_path / 'demo.sqlite3', isolation_level=None)
        try:
            reader.execute('BEGIN')
            reader.execute('SELECT COUNT(*) FROM images').fetchone()
            assert app.delete(THREAD).status_code == 200
        finally:
            reader.close()
        assert app.get(THREAD).json()['messages'] == []

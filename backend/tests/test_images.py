import base64

from app.feishu import parse_message
from app.images import MAX_IMAGE_BYTES
from test_ai import MESSAGES, THREAD, FakeModel, client
from test_feishu import make_bot

PNG = b'\x89PNG\r\n\x1a\n' + b'0' * 16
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

    with client(tmp_path, ImageModel()) as app:
        for image, status in [
            ('https://example.com/a.png', 422), ('data:image/png;base64,@@', 422), (url(b'<svg></svg>'), 422),
            (url(PNG + b'0' * MAX_IMAGE_BYTES), 413),
        ]:
            assert app.post(MESSAGES, json={'text': '看图', 'image': image}).status_code == status
        assert app.post(MESSAGES, json={'text': ' '}).status_code == 422
        assert app.get(THREAD).json()['messages'] == []


def test_feishu_reads_image_and_mixed_messages(tmp_path):
    assert parse_message('image', '{"image_key": "img_1"}') == ('', 'img_1')
    assert parse_message('text', '{"text": "@_user_1 红线"}') == ('红线', None)
    post = '{"title": "", "content": [[{"tag": "img", "image_key": "img_2"}], [{"tag": "text", "text": "怎么回？"}]]}'
    assert parse_message('post', post) == ('怎么回？', 'img_2')
    assert parse_message('audio', '{"file_key": "f"}') == ('', None)

    model = ImageModel({'answer': '袁工在问价格。[图片]', 'sourceIds': [], 'imageText': '多少钱'})
    bot = make_bot(tmp_path, model)
    assert bot.reply('ou_demo', '', PNG).plain() == '袁工在问价格。[图片]'
    assert model.calls[0][3] == PNG_URL
    assert '只支持' in bot.reply('ou_demo', '', b'GIF89a').plain()

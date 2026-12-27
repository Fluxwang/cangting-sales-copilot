"""飞书机器人（演示）：长连接收消息，复用网页的问答、起草和发送前把关。

启动：在 backend/ 下运行 uv run --group feishu python -m app.feishu
"""
from concurrent.futures import ThreadPoolExecutor
import json
import logging
import re
from typing import Callable, NamedTuple

from fastapi import HTTPException

from .assistant import DraftRequest
from .images import read_image
from .main import create_app
from .review import CheckRequest
from .settings import Settings

log = logging.getLogger(__name__)

CLEAR = '清空对话'
USAGE = '''把关和起草要写明去向，三选一：经贺旭（贺旭转给袁工）、给袁工、给贺旭。
把关 经贺旭：要发的正文
起草 给贺旭：这次要沟通什么'''
HELP = f'''直接发文字提问，例如“和袁工沟通有哪些红线？”“还有哪些待办？”。
也可以发一张图片，例如微信截图，再接着提问。
{USAGE}
发“{CLEAR}”重新开始。目前不支持文件和语音。'''
COMMAND = re.compile(r'(把关|起草)(?=$|\s|[:：]|经贺旭|给袁工|给贺旭)(.*)', re.DOTALL)
ARGUMENTS = re.compile(r'\s*(经贺旭|给袁工|给贺旭)\s*[:：](.*)', re.DOTALL)
ROUTE_WORDS = {
    '经贺旭': ('via_hexu', '经贺旭转给袁工'),
    '给袁工': ('direct_yuan', '直接发给袁工'),
    '给贺旭': ('to_hexu', '发给贺旭本人'),
}
LEVELS = {'block': '拦截', 'reminder': '提醒', 'confirm': '待人工确认'}
BASES = {'red_line': '红线', 'commitment': '林可的承诺', 'inference': '推断', 'keyword': '关键词'}
ID = r'(?:wx|memo|card|product|rec\d+)-[\w-]+'
CITATION = re.compile(rf'[\[【]\s*{ID}(?:\s*[,，、;；]\s*{ID})*\s*[\]】]')


class Reply(NamedTuple):
    text: str
    quotes: list[str] = []

    def plain(self) -> str:
        return '\n'.join([self.text, '', '原话依据', *self.quotes]) if self.quotes else self.text

    def card(self) -> dict:
        """卡片 JSON 2.0：正文直接显示，原话收在折叠面板里，默认收起。"""
        return {'schema': '2.0', 'body': {'elements': [
            plain_text(self.text),
            {
                'tag': 'collapsible_panel',
                'expanded': False,
                'header': {
                    'title': {'tag': 'plain_text', 'content': f'原话依据（{len(self.quotes)} 条）'},
                    'icon': {'tag': 'standard_icon', 'token': 'down-small-ccm_outlined', 'size': '16px 16px'},
                    'icon_position': 'follow_text',
                    'icon_expanded_angle': -180,
                },
                'elements': [plain_text(quote) for quote in self.quotes],
            },
        ]}}


def plain_text(content: str) -> dict:
    return {'tag': 'div', 'text': {'tag': 'plain_text', 'content': content}}


class Bot:
    def __init__(self, settings: Settings):
        state = create_app(settings).state
        self.assistant = state.assistant
        self.store = state.store
        self.materials = state.materials
        self.store.initialize()

    def reply(self, open_id: str, chat_id: str, text: str, image: bytes | None = None) -> Reply:
        if not text and image is None:
            return Reply(HELP)
        visitor_id = f'feishu:{open_id}'
        # 旧历史按发送者混存，保留发送者额度，为每个聊天单独存储对话和图片。
        thread_id = f'{visitor_id}:{chat_id}'
        try:
            self.store.ensure_visitor(visitor_id)
            command = COMMAND.fullmatch(text) if image is None else None
            if command:
                return self.outbound(visitor_id, *command.groups())
            picture = read_image(image) if image is not None else None
            self.store.ensure_visitor(thread_id)
            if text == CLEAR and picture is None:
                self.store.clear_thread(thread_id)
                return Reply('对话已清空')
            answer = self.assistant.ask(visitor_id, text, picture, thread_id=thread_id)['messages'][-1]
        except HTTPException as error:
            return Reply(str(error.detail))
        except Exception:
            log.exception('处理飞书指令失败')
            return Reply('服务暂时无法处理请求，请稍后重试')
        return self.render(visitor_id, answer)

    def outbound(self, visitor_id: str, action: str, rest: str) -> Reply:
        arguments = ARGUMENTS.fullmatch(rest)
        if not arguments or not arguments[2].strip():
            return Reply(USAGE)
        route, label = ROUTE_WORDS[arguments[1]]
        content = arguments[2].strip()
        if action == '把关':
            report = self.assistant.reviewer.check(visitor_id, CheckRequest(route=route, text=content)).to_api()
            return self.render_check(visitor_id, label, report)
        draft = self.assistant.draft(visitor_id, DraftRequest(route=route, purpose=content))
        check = self.render_check(visitor_id, label, draft['check'])
        return check._replace(text=f"草稿（未发送）\n{draft['text']}\n\n{check.text}")

    def render_check(self, visitor_id: str, label: str, report: dict) -> Reply:
        issues = list(report['issues'])
        reminder = report.get('routingReminder')
        if reminder and reminder not in issues:
            issues.append(reminder)
        lines = [f'发送前把关 · {label}']
        if report['status'] != 'complete':
            lines.append('AI 语义检查未完成，以下仅为关键词结果')
            if report['reason']:
                lines.append(f"原因：{report['reason']}")
            if not issues:
                lines.append('关键词没有命中，不代表内容没有问题。')
        elif not issues:
            lines.append('未发现问题')

        numbers: dict[str, int] = {}
        for index, item in enumerate(issues, 1):
            lines += ['', f"{index}. {LEVELS[item['level']]} · {BASES[item['basis']]}「{item['quote']}」", item['reason']]
            if item['replacement'] is not None:
                lines.append(f"改法：{item['replacement'] or '删除这段文字'}")
            marks = ''.join(f"[{numbers.setdefault(s['id'], len(numbers) + 1)}]" for s in item['sources'])
            lines.append(f'依据：{marks}')
        return Reply('\n'.join(lines), self.quotes(visitor_id, numbers))

    def quotes(self, visitor_id: str, numbers: dict[str, int]) -> list[str]:
        assignments = self.store.changes(visitor_id, 'speaker')
        lines = []
        for line_id, index in numbers.items():
            source = self.materials.source(line_id, assignments)
            speaker = f"{source['speaker']} {source['time']}".rstrip()
            lines.append(f"[{index}] {speaker}：{source['quote']}")
        return lines

    def render(self, visitor_id: str, answer: dict) -> Reply:
        """飞书里点不开原话，把编号换成序号，原话附在回答后面。"""
        known = [source['id'] for source in answer['sources']]
        numbers: dict[str, int] = {}

        def number(line_id: str) -> str:
            return f'[{numbers.setdefault(line_id, len(numbers) + 1)}]'

        body = CITATION.sub(
            lambda match: ''.join(number(i) for i in re.findall(ID, match[0]) if i in known), answer['text'],
        ).replace('**', '')
        for line_id in known:
            number(line_id)
        return Reply(body, self.quotes(visitor_id, numbers))


def parse_message(message_type: str, content: str) -> tuple[str, str | None]:
    """取出文字和第一张图片的 image_key；图文混排是富文本消息。"""
    data = json.loads(content)
    if message_type == 'image':
        return '', data['image_key']
    if message_type == 'text':
        # 群里 @机器人 时正文带占位符
        return re.sub(r'@_user_\d+', '', data['text']).strip(), None
    if message_type == 'post':
        rows = data.get('content', [])
        lines = [''.join(item.get('text', '') for item in row if item['tag'] in ('text', 'a')) for row in rows]
        images = [item['image_key'] for row in rows for item in row if item['tag'] == 'img']
        text = '\n'.join(filter(None, [data.get('title', ''), *lines]))
        return text.strip(), images[0] if images else None
    return '', None


def handle_message(bot: Bot, message_id: str, open_id: str, chat_id: str, message_type: str, content: str,
                   download: Callable[[str, str], bytes | None]) -> Reply:
    text, image_key = parse_message(message_type, content)
    image = None
    if image_key is not None:
        try:
            image = download(message_id, image_key)
        except Exception:
            log.exception('下载图片失败')
        if image is None:
            return Reply('图片下载失败，请重试或改用文字描述')
    return bot.reply(open_id, chat_id, text, image)


def main():
    import lark_oapi as lark
    from lark_oapi.api.im.v1 import (
        CreateMessageReactionRequest, CreateMessageReactionRequestBody, Emoji, GetMessageResourceRequest,
        ReplyMessageRequest, ReplyMessageRequestBody,
    )

    settings = Settings()
    secret = settings.feishu_app_secret.get_secret_value() if settings.feishu_app_secret else ''
    if not settings.feishu_app_id or not secret:
        raise SystemExit('请先在仓库根目录的 .env 里配置 FEISHU_APP_ID 和 FEISHU_APP_SECRET')

    logging.basicConfig(level=logging.INFO)
    bot = Bot(settings)
    client = lark.Client.builder().app_id(settings.feishu_app_id).app_secret(secret).build()
    # 单线程：事件回调立即返回，回答按顺序生成，同一个人连续提问不会互相覆盖
    worker = ThreadPoolExecutor(max_workers=1)
    # 表情单独发，不跟着回答排队，连发几条也能马上看到“收到”
    reactor = ThreadPoolExecutor(max_workers=1)
    # 飞书可能重复投递同一条消息
    seen: set[str] = set()

    def send(message_id: str, message_type: str, content: dict) -> bool:
        request = ReplyMessageRequest.builder().message_id(message_id).request_body(
            ReplyMessageRequestBody.builder().msg_type(message_type)
            .content(json.dumps(content, ensure_ascii=False)).build()
        ).build()
        response = client.im.v1.message.reply(request)
        if not response.success():
            log.error('回复失败：%s %s', response.code, response.msg)
        return response.success()

    def send_reply(message_id: str, reply: Reply):
        # 没有原话就发普通文本；卡片发送失败时退回纯文本，不丢回答
        if not reply.quotes or not send(message_id, 'interactive', reply.card()):
            send(message_id, 'text', {'text': reply.plain()})

    def acknowledge(message_id: str):
        """给收到的消息点 Get 表情。失败只记日志，不影响回答。"""
        try:
            request = CreateMessageReactionRequest.builder().message_id(message_id).request_body(
                CreateMessageReactionRequestBody.builder()
                .reaction_type(Emoji.builder().emoji_type('Get').build()).build()
            ).build()
            response = client.im.v1.message_reaction.create(request)
            if not response.success():
                log.warning('添加表情失败：%s %s', response.code, response.msg)
        except Exception:
            log.exception('添加表情失败')

    def download(message_id: str, image_key: str) -> bytes | None:
        request = GetMessageResourceRequest.builder().message_id(message_id).file_key(image_key).type('image').build()
        response = client.im.v1.message_resource.get(request)
        if not response.success():
            log.error('下载图片失败：%s %s', response.code, response.msg)
            return None
        return response.file.read()

    def handle(message_id: str, open_id: str, chat_id: str, message_type: str, content: str):
        try:
            send_reply(message_id, handle_message(bot, message_id, open_id, chat_id, message_type, content, download))
        except Exception:
            log.exception('处理飞书消息失败')

    def on_message(data):
        message = data.event.message
        open_id = data.event.sender.sender_id.open_id
        if not open_id or not message.chat_id:
            log.warning('飞书消息缺少发送者或聊天标识')
            return
        if message.message_id in seen:
            return
        seen.add(message.message_id)
        reactor.submit(acknowledge, message.message_id)
        worker.submit(handle, message.message_id, open_id, message.chat_id, message.message_type, message.content)

    handler = lark.EventDispatcherHandler.builder('', '').register_p2_im_message_receive_v1(on_message).build()
    lark.ws.Client(settings.feishu_app_id, secret, event_handler=handler, log_level=lark.LogLevel.INFO).start()


if __name__ == '__main__':
    main()

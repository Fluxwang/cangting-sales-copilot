from app.feishu import Bot, HELP, USAGE, handle_message
from app.settings import Settings


class FakeModel:
    def complete(self, task, system, data, schema):
        return {'answer': '先守住红线。\n1. **不提**公司名。[wx-1349]', 'sourceIds': ['wx-1349']}


def make_bot(tmp_path, model=None, **limits):
    bot = Bot(Settings(
        database_path=tmp_path / 'db.sqlite3', llm_api_key=None, deepseek_api_key=None, _env_file=None, **limits,
    ))
    bot.assistant.calls.client = model
    return bot


def test_reply_numbers_citations_and_quotes_sources(tmp_path):
    bot = make_bot(tmp_path, FakeModel())
    reply = bot.reply('ou_demo', 'oc_private', '有哪些红线？').plain()
    assert '不提公司名。[1]' in reply
    assert 'wx-1349' not in reply
    assert '原话依据\n[1] ' in reply


def test_card_folds_quotes_by_default(tmp_path):
    reply = make_bot(tmp_path, FakeModel()).reply('ou_demo', 'oc_private', '有哪些红线？')
    body, panel = reply.card()['body']['elements']
    assert '不提公司名。[1]' in body['text']['content']
    assert '原话依据' not in body['text']['content']
    assert panel['tag'] == 'collapsible_panel'
    assert panel['expanded'] is False
    assert [item['text']['content'] for item in panel['elements']] == reply.quotes
    assert reply.quotes[0].startswith('[1] ')


def test_reply_without_model_explains_why(tmp_path):
    assert make_bot(tmp_path).reply('ou_demo', 'oc_private', '有哪些待办？').plain() == 'AI 模型尚未配置'


def test_image_download_exception_returns_a_reply(tmp_path):
    def download(message_id, image_key):
        assert (message_id, image_key) == ('om_test', 'img_test')
        raise TimeoutError('连接超时')

    result = handle_message(
        make_bot(tmp_path), 'om_test', 'ou_demo', 'oc_private', 'image', '{"image_key": "img_test"}', download,
    )
    assert result.plain() == '图片下载失败，请重试或改用文字描述'


def test_sender_call_limit_is_shared_across_chats(tmp_path):
    bot = make_bot(tmp_path, FakeModel(), visitor_calls_per_minute=1)
    assert '不提公司名' in bot.reply('ou_demo', 'oc_private', '有哪些红线？').plain()
    assert '每分钟上限' in bot.reply('ou_demo', 'oc_group', '有哪些红线？').plain()


def test_non_text_gets_help_and_thread_can_be_cleared(tmp_path):
    bot = make_bot(tmp_path, FakeModel())
    assert bot.reply('ou_demo', 'oc_private', '').plain() == HELP
    bot.reply('ou_demo', 'oc_private', '红线').plain()
    assert bot.reply('ou_demo', 'oc_private', '清空对话').plain() == '对话已清空'
    assert bot.store.thread('feishu:ou_demo:oc_private')[1] == []


class ReviewModel:
    def complete(self, task, system, data, schema):
        if task == 'outbound_draft':
            return {'text': '贺工，报价单独发您。'}
        if '进场' in data['text']:
            return {'issues': [{'ruleId': 'entry', 'quote': '进场', 'reason': '提到了进场', 'replacement': ''}]}
        return {'issues': []}


def test_check_command_reports_issues_with_quotes(tmp_path):
    reply = make_bot(tmp_path, ReviewModel()).reply('ou_demo', 'oc_private', '把关 经贺旭：周二进场。').plain()
    assert '经贺旭转给袁工' in reply
    assert '拦截 · 红线「进场」' in reply
    assert '改法：删除这段文字' in reply
    assert '原话依据\n[1] ' in reply


def test_check_and_draft_pass_the_right_route(tmp_path):
    bot = make_bot(tmp_path, ReviewModel())
    assert '未发现问题' in bot.reply('ou_demo', 'oc_private', '把关给贺旭:报价单独发您。').text
    reply = bot.reply('ou_demo', 'oc_private', '起草 给贺旭：说明报价单独发').plain()
    assert reply.startswith('草稿（未发送）\n贺工，报价单独发您。')
    assert '发给贺旭本人' in reply


def test_command_without_route_or_content_returns_usage(tmp_path):
    bot = make_bot(tmp_path, ReviewModel())
    for text in ('把关', '把关 周二进场', '把关 经贺旭：', '起草：写一段'):
        assert bot.reply('ou_demo', 'oc_private', text).plain() == USAGE


def test_keyword_only_result_is_not_shown_as_passed(tmp_path):
    bot = make_bot(tmp_path)
    reply = bot.reply('ou_demo', 'oc_private', '把关 给袁工：沧汀样例').plain()
    assert 'AI 语义检查未完成，以下仅为关键词结果' in reply
    assert '拦截 · 红线「沧汀」' in reply
    clean = bot.reply('ou_demo', 'oc_private', '把关 给贺旭：您好').plain()
    assert '不代表内容没有问题' in clean
    assert '未发现问题' not in clean

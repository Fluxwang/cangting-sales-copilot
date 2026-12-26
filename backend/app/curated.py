from dataclasses import dataclass

from .materials import Materials


@dataclass(frozen=True)
class Rule:
    id: str
    text: str
    source_ids: tuple[str, ...]
    basis: str = 'red_line'


RULES = (
    Rule('company', '不出现沧汀公司名', ('wx-1349',)),
    Rule('purchase', '购机报价与给袁工的内容分开发', ('wx-1352',)),
    Rule('inspection', '巡查不涉及检测结论或病害等级', ('rec1-0234', 'rec2-0133')),
    Rule('entry', '先不提进场', ('rec2-0038',)),
    Rule('originals', '交付要能拿到原件，不发会过期的链接', ('rec1-0223', 'rec1-0234')),
)
REMINDERS = (
    Rule('sample', '样页标明「样例」', ('rec2-0058',), 'commitment'),
    Rule('direct', '直接联系袁工可能越过贺旭', ('rec2-0058',), 'inference'),
    Rule('brand', '「汐眼」等名称可能让袁工认出品牌', ('wx-1349',), 'inference'),
    Rule('old_price', '6.8 万是两座桥的旧口头估算，未含差旅', ('card-estimate', 'rec1-0312', 'rec1-0046'), 'inference'),
    Rule('jump', '点照片或目录直接跳到视频秒数还没经研发确认', ('memo-3', 'rec2-0038'), 'inference'),
)


def tag(label: str, tone: str = 'neutral') -> dict[str, str]:
    return {'label': label, 'tone': tone}


def build_curated(materials: Materials):
    def refs(*ids: str):
        return [materials.reference(line_id) for line_id in ids]

    def rule_details(rule: Rule):
        return dict(id=rule.id, text=rule.text, basis=rule.basis, sources=refs(*rule.source_ids))

    red_lines = {rule.id: rule_details(rule) for rule in RULES}

    def todo(todo_id: str, title: str, description: str, draft_id: str | None, *sources: str, done: bool = False):
        return dict(id=todo_id, title=title, description=description, draftId=draft_id, done=done,
                    sources=refs(*sources))
    for rule in REMINDERS:
        rule_details(rule)

    follow_up = {
        'alertsNote': '预先整理 · 根据 12/18 现场录音、便签与微信',
        'statusNote': None,
        'alerts': [
            dict(id='scope', tag=tag('范围与报价更新'), text='只看望桐桥 7 号墩，南渡桥未列入。原 6.8 万是两桥口头估算且未含差旅，需重算单桥含差旅价。', sources=refs('card-estimate', 'rec1-0046', 'rec1-0312', 'memo-6', 'wx-1346')),
            dict(id='drawing', tag=tag('现场注意点', 'warn'), text='袁工指出平面图印反了，样页需校正方位。推断：指群文件《最终确认版二》第 17 页。', sources=refs('rec1-0130', 'memo-1', 'rec2-0008')),
        ],
        'trackHint': '巡查服务与购机报价分开发',
        'tracks': [
            dict(
                id='service', title='望桐桥 7 号墩巡查服务', badge=tag('经贺旭转给袁工', 'private'),
                keyFact=dict(label='关键节点', value='周一 12/21 17:00 前交样页', tone='warn'),
                pointsTitle='交付要求',
                points=['交一页供袁工周二例会查看，用其他场景的影像并标明「样例」', '标明桥名、墩号、拍摄时间，按目录对应原视频时间点', '正式交付需提供原件，避免会过期的链接', '袁工同意贺旭派人跟着学'],
                warning=dict(tone='danger', title='给袁工的红线', text='去掉沧汀公司名，样页与购机报价分开发，不涉及检测结论或病害等级，先不提进场。'),
                sources=refs('rec2-0038', 'rec2-0058', 'rec1-0223', 'rec1-0234', 'rec2-0158', 'wx-1349', 'wx-1352', 'rec2-0133'),
            ),
            dict(
                id='purchase', title='汐眼 S2 购机', badge=tag('报价发给贺旭本人', 'private'),
                keyFact=dict(label='下一步', value='贺旭晚上回复配件需求', tone='neutral'),
                pointsTitle='推进要点',
                points=['购机报价单独发贺旭，抬头开「沅砺」', '贺旭提到的配件尚未说明', '袁工已知道贺旭有购机意向'],
                warning=dict(tone='danger', title='分开发', text='购机报价不要出现在给袁工的内容里。'),
                sources=refs('rec2-0158', 'rec2-0210', 'wx-1352', 'wx-1409'),
            ),
        ],
        'leads': [
            dict(id='l1', text='砚湖拦污网 · 贺旭说当天下午来电，邱主任在等林可回复。', marked=False, sources=refs('rec2-0210', 'rec2-0221')),
        ],
    }

    groups = [
        dict(id='today', label='周五建议', tone='warn', items=[
            todo('td1', '找研发确认回看能力', '核对能否从样页照片跳到原视频对应秒数。', 'rnd', 'memo-3', 'rec2-0038'),
            todo('td2', '找商务闫姐重算单桥报价', '只算望桐桥单桥及差旅。', 'pricing', 'memo-6', 'rec1-0312', 'rec1-0046'),
        ]),
        dict(id='monday', label='周一样页与购机报价', tone='neutral', items=[
            todo('td3', '交望桐桥 7 号墩样页', '周一 17:00 前经贺旭转给袁工。', 'sample', 'rec2-0058', 'wx-1348', 'wx-1349'),
            todo('td4', '单独给贺旭发购机报价', '等贺旭确认配件。报价抬头开「沅砺」。', 's2-quote', 'wx-1352', 'wx-1409'),
        ]),
        dict(id='auto', label='已自动完成', tone='muted', items=[
            todo('td5', '催许嘉禾发巡查影像索引表', '13:46 贺旭已在微信发来索引表。', None, 'memo-4', 'wx-1346', done=True),
        ]),
    ]
    def cite(lead: str, line_id: str, label: str, text: str):
        return dict(lead=lead, source=dict(materials.reference(line_id), label=label), text=text)

    drafts = {
        'rnd': dict(title='对内沟通草稿 · 发给研发团队', route=None, badge=tag('周五建议', 'warn'), context=[
            cite('已包含', 'memo-3', '11:58 便签', ' 疑问：「能不能点照片直接跳到视频那几秒？」'),
            cite('已包含', 'wx-1409', '14:09 贺旭反馈', '：还提了个配件（尚未说明），晚上回复'),
        ], content='研发同事好，北洄河望桐桥项目下周一 17:00 前要先交一页样页，有两件事麻烦下班前帮我确认下：\n1. 业主希望目录里点照片能直接跳回原视频对应秒数，请问汐眼 S2 标准包回看功能直接支持吗？如果暂不支持，周一样页可以先用什么方式实现？\n2. 代理贺总那边想自购一台 S2，他们干活的还提了个配件（具体是什么还没说明），贺总今晚回我。到时候麻烦帮我一起评估下选配报价和周期，感谢！'),
        'pricing': dict(title='对内沟通草稿 · 发给商务闫姐', route=None, badge=tag('周五建议', 'warn'), context=[
            cite('已包含', 'rec1-0312', '片段 1 03:12', ' 的说明：6.8 万按两座桥估算，未含差旅'),
            cite('已包含', 'rec1-0046', '片段 1 00:46', ' 的范围：南渡桥未列入，本次只看望桐桥'),
        ], content='闫姐，之前 6.8 万是两座桥的口头估算，没含差旅。现在只看望桐桥 7 号墩，麻烦帮我重算一版单桥含差旅的巡查报价。'),
        'sample': dict(title='发送前把关 · 望桐桥样页说明', route='via_hexu', content='贺工，望桐桥 7 号墩的一页样例请您转给袁工，供周二例会查看。样例使用其他场景的影像演示索引方式，表头沿用小许的 7 列，可从目录对应到原视频时间点。平面图印反的问题，样页里会把方位转正。'),
        's2-quote': dict(title='发送前把关 · 购机报价说明', route='to_hexu', content='贺工，您要的汐眼 S2 购机报价会以沅砺为抬头单独发给您。请把要加的配件发我，确认后我把标准包和选配分别列清楚。'),
    }
    for draft_id, draft in drafts.items():
        draft['id'] = draft_id
        draft.setdefault('badge', None)
        draft.setdefault('context', [])
    for item in (item for group in groups for item in group['items']):
        if item['draftId'] is not None and item['draftId'] not in drafts:
            raise ValueError(f"待办引用不存在的草稿：{item['draftId']}")

    people = {
        'subtitle': '预先整理',
        'path': [
            dict(label='林可', role='self'), dict(label='贺旭 · 代理中转', role='agent', separator='arrow'),
            dict(label='袁工 · 业主', role='decider', separator='arrow'), dict(label='许嘉禾 · 经办', role='staff', separator='slash'),
        ],
        'pathWarning': '推断：直接联系袁工可能越过贺旭',
        'people': [
            dict(
                id='yuan', name='袁工', recordingTag='录音 2号', org='澄浦市桥梁养护中心（桥管科）',
                side='owner', priority='primary', role='decider', badge='业主拍板', route='direct_yuan',
                summary='按次买巡查服务，检测另签。袁工知道贺旭在问购机，也同意贺旭派人跟着学。',
                sources=refs('rec2-0133', 'rec2-0158'),
                painPoint=dict(text='去年影像难定位，检测混入巡查也曾拖延盖章。', sources=refs('rec1-0140', 'rec2-0133')),
                redLines=list(red_lines.values()),
                opening=dict(title='样页沟通开场建议', text='袁工您好，望桐桥 7 号墩的样页会标明「样例」，目录可对应到原视频时间点。'),
            ),
            dict(
                id='hexu', name='贺旭', recordingTag='录音 1号', org='沅砺工程服务有限公司（工程部）',
                side='agent', priority='primary', role='agent', badge='代理中转', route='to_hexu',
                summary='代理对接巡查，同时询问购机报价。公司名先从给袁工看的样页去掉，购机报价单独发本人。',
                sources=refs('card-agent', 'rec2-0210', 'wx-1349', 'wx-1352'),
                painPoint=dict(text='推断：直接联系袁工可能影响贺旭的中转角色。', sources=refs('rec2-0058')),
                redLines=[red_lines[rule_id] for rule_id in ('company', 'purchase')],
                opening=dict(title='购机与配件沟通开场建议', text='贺工，您说的配件确认后请发我，沅砺抬头的购机报价我单独给您。'),
            ),
            dict(
                id='xujiahe', name='许嘉禾', recordingTag='录音 4号', org='业主经办',
                side='owner', priority='secondary', role='staff', badge='资料对接', route=None,
                summary='对接图纸与索引表，要求文件链接不要过期。',
                sources=refs('rec1-0130', 'rec1-0223', 'rec2-0111', 'rec2-0232', 'wx-1346'),
                painPoint=None, redLines=[],
                opening=dict(title='索引表沟通开场建议', text='小许您好，7 号墩的索引表已收到，样页会沿用这 7 列。'),
            ),
        ],
        'collaborators': ['商务 · 闫姐（单桥及差旅报价）', '研发（样页回看能力）'],
        'footnote': '相关待办见项目跟进',
    }
    card_updates = [
        dict(lineId='card-estimate', text='推断：旧口头估算不再适用，单桥及差旅另算。', sources=refs('rec1-0312', 'rec1-0046', 'memo-6')),
        dict(lineId='card-record-1', text='南渡未列入，本次先看望桐桥 7 号墩。', sources=refs('rec1-0046', 'rec2-0008', 'wx-1348')),
    ]
    return follow_up, groups, drafts, people, list(red_lines.values()), card_updates

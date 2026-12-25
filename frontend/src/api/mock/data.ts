import type * as T from '../../types/api'

/** 演示数据，内容取自 Figma 设计稿。标注「占位」的文案设计稿里没有，是为了让按钮可点而补的。 */

const P1 = 'beihui-bridge'
const P2 = 'haida-lab'

const src = (id: string, label: string, emphasis?: boolean): T.SourceRef => ({ id, label, emphasis })
const tag = (label: string, tone: T.Tone): T.Tag => ({ label, tone })

// ---------- 录音 ----------

const line = (
  id: string,
  time: string,
  speakerId: string,
  text: string,
  t: T.Tag | null,
  extra: Partial<T.TranscriptLine> = {},
): T.TranscriptLine => ({ id, time, speakerId, text, tag: t, isKey: true, ...extra })

const segment2: T.TranscriptLine[] = [
  line('s2-0008', '00:08', 'sp2', '上面那个写个八，下面是七。先看七嘛！这边平面图它印出来反着的，你那个把它转一转。', tag('已提取：现场注意点', 'warn')),
  line('s2-0022', '00:22', 'sp1', '那下周二，二十二号，你那机器能过来吧小林？能拍上吧？', tag('已过滤：被业主否决', 'muted'), { isKey: false }),
  line('s2-0038', '00:38', 'sp2', '就先看一页，哪一座，哪个墩，什么时间拍的，能按你这个目录点回那个视频第几分钟几秒。我现在连去年那盘子都读不了。先不提进场。最好周一发我，周二我带去例会。', tag('当前溯源：核心交付要求', 'brand'), { overlap: true }),
  line('s2-0058', '00:58', 'sp3', '周一……周一五点前我传给贺工一版，他转您。现在这个没拍的，我拿现成别的那个场景，打个样例两个字。不要别人以为我们已经来干过了。', tag('已提取：周一 17:00 待办', 'warn')),
  line('s2-0133', '01:33', 'sp2', '不用，你看我这个是巡查，测什么评什么是另外签的。你们那边别弄一起了。上次就是这个章盖不下来，拖了小半个月。', tag('已提取：袁工红线', 'danger')),
  line('s2-0210', '02:10', 'sp1', '机器那个是我要问，另外报一下。哦对，林可你上回说那个网子的事儿，那个拦污那个，下午我给你打，邱主任那边等你回呢。', tag('已提取：购机商机 / 新线索', 'neutral')),
  line('s2-0232', '02:32', 'sp4', '加你了，我是许嘉禾，后面那个字是禾苗的禾啊。你要不要把这几张拍一下。', tag('AI 认人依据：4号', 'neutral')),
]

const option = (id: string, name: string, label: string, role: T.PersonRole | null): T.SpeakerOption => ({ id, name, label, role })

const recording: T.Recording = {
  fileName: '1218 上午_桥底下_新.m4a',
  recordedAt: '09:46',
  transcribedAt: '11:32',
  segments: [
    { id: 'seg1', name: '片段 1 · 桥底下', duration: '03:26', audioUrl: null, lines: [] },
    { id: 'seg2', name: '片段 2 · 上楼看图', duration: '02:36', audioUrl: null, lines: segment2 },
  ],
  speakers: [
    { id: 'sp1', code: '1号', assignedId: 'hexu', evidence: '称呼袁工/认领报价' },
    { id: 'sp2', code: '2号', assignedId: 'yuan', evidence: '否决南渡桥/定样页' },
    { id: 'sp3', code: '3号', assignedId: 'linke', evidence: '00:34 自称“我是林可”' },
    { id: 'sp4', code: '4号', assignedId: 'xujiahe', evidence: '02:32 自称“许嘉禾”' },
    { id: 'sp0', code: '不明', assignedId: 'noise', evidence: '片段1 02:50 噪音' },
  ],
  speakerOptions: [
    option('hexu', '贺旭', '贺旭 · 代理', 'agent'),
    option('yuan', '袁工', '袁工 · 业主拍板', 'decider'),
    option('linke', '林可', '林可 · 我', 'self'),
    option('xujiahe', '许嘉禾', '许嘉禾 · 经办', 'staff'),
    option('noise', '噪音', '忽略 / 货车噪音', null),
  ],
}

// ---------- 微信 ----------

const msg = (
  id: string,
  time: string,
  sender: '贺旭' | '林可',
  text: string,
  t: T.Tag | null,
  extra: Partial<T.ChatLine> = {},
): T.ChatLine => ({
  id, time, sender, senderRole: sender === '贺旭' ? 'agent' : 'self', text, tag: t, isRedLine: false, ...extra,
})

const wechat: T.WechatLog = {
  title: '与 贺旭（沅砺工程）的微信聊天记录 · 12月18日 13:46 – 14:09',
  note: '截图识别 · 已自动提取对方身份',
  screenshotUrls: [],
  messages: [
    msg('w-1346', '13:46', '贺旭', '', null, {
      attachment: {
        fileName: '望桐桥巡查影像索引.xlsx',
        status: '表格干净（7列）· 已勾销催表待办',
        columns: ['桥名', '桥墩编号', '朝向', '拍摄时间', '原始文件名', '视频时间点', '现场备注'],
        rows: [['望桐桥', 'P07', '', '', '', '', '']],
      },
    }),
    msg('w-1348', '13:48', '贺旭', '小许刚发我的。他填了个7号，你们照这个做一页就行', tag('已关联：周一样页任务', 'neutral')),
    msg('w-1349', '13:49', '贺旭', '公司名先别放，我拿去给袁工看下', tag('已提取：贺旭红线（去公司名）', 'danger'), { isRedLine: true }),
    msg('w-1352', '13:52', '贺旭', '机器那个价单独发我哈，抬头开沅砺，别放袁工那份里', tag('已提取：购机报价隔离红线', 'danger'), { isRedLine: true }),
    msg('w-1407', '14:07', '林可', '行。你们自己用的话，按上回那套标准包报?', tag('确认标准包口径', 'neutral')),
    msg('w-1409', '14:09', '贺旭', '我问问我们干活的，他们还提了个什么配件，晚上回你', tag('已提取：待补选配配件', 'neutral')),
  ],
}

// ---------- 原文溯源 ----------

const sources: Record<string, T.SourceDetail> = {}

const fromRecording = (id: string, lineId: string) => {
  const l = segment2.find((x) => x.id === lineId)!
  const speaker = recording.speakers.find((s) => s.id === l.speakerId)!
  const who = recording.speakerOptions.find((o) => o.id === speaker.assignedId)!
  sources[id] = {
    id,
    title: '原文溯源预览',
    fileLabel: `${recording.fileName} · 片段2`,
    time: l.time,
    speaker: `${speaker.code} · ${who.label.replace(' · ', '（')}）`,
    flag: l.overlap ? '重叠' : undefined,
    quote: l.text,
    audioUrl: null,
    location: { category: 'recording', segmentId: 'seg2', lineId },
  }
}

const fromWechat = (id: string, lineId: string) => {
  const m = wechat.messages.find((x) => x.id === lineId)!
  sources[id] = {
    id,
    title: '原文溯源预览',
    fileLabel: '与贺旭的微信聊天记录',
    time: m.time,
    speaker: m.sender,
    quote: m.text,
    audioUrl: null,
    location: { category: 'wechat', lineId },
  }
}

fromRecording('rec2-0008', 's2-0008')
fromRecording('rec2-0038', 's2-0038')
fromRecording('rec2-0133', 's2-0133')
fromRecording('rec2-0210', 's2-0210')
fromWechat('wx-1349', 'w-1349')
fromWechat('wx-1352', 'w-1352')

// 片段 1 的转写原文设计稿里没有
for (const [id, time] of [['rec1-0046', '00:46'], ['rec1-0140', '01:40'], ['rec1-0234', '02:34'], ['rec1-0306', '03:06'], ['rec1-0312', '03:12']] as const) {
  sources[id] = {
    id,
    title: '原文溯源预览',
    fileLabel: `${recording.fileName} · 片段1`,
    time,
    speaker: '—',
    quote: '（演示数据未包含片段 1 的转写原文）',
    audioUrl: null,
    location: { category: 'recording', segmentId: 'seg1', lineId: '' },
  }
}

// ---------- 项目跟进 ----------

const followUp: Record<string, T.FollowUp> = {
  [P1]: {
    alertsNote: '由 12/18 现场录音与微信自动更新',
    statusNote: null,
    alerts: [
      { id: 'al1', tag: tag('信息已更新', 'neutral'), text: '原 6.8 万两座桥口头价作废 → 本次仅看望桐桥 7 号墩（南渡桥未批），需重算单桥含差旅价。', sources: [src('rec1-0306', '↗ 片段1 03:06')] },
      { id: 'al2', tag: tag('现场注意点', 'warn'), text: '甲方《最终确认版二》P17 平面图印反，周一样页与布点需备注校正，避免重演去年墩号错乱。', sources: [src('rec2-0008', '↗ 片段2 00:08')] },
    ],
    trackHint: '按对接方与可见范围自动分线 · 单客项目仅展示 1 张',
    tracks: [
      {
        id: 't1',
        title: '望桐桥 7 号墩巡查服务',
        badge: tag('经贺旭转交袁工 · 需去沧汀名', 'private'),
        keyFact: { label: '关键节点', value: '下周一 12/21 17:00 前交样页', tone: 'warn' },
        pointsTitle: '核心交付要求',
        points: ['先交一页样页给袁工周二例会看，用其他场景素材并打「样例」二字', '必须体现桥名、墩号、拍摄时间，支持按目录点回原视频对应秒数', '后续正式交付必须交原视频，禁止给会过期的网盘链接'],
        warning: { tone: 'danger', title: '不可触碰限制', text: '严禁出现沧汀公司名；严禁出现「病害等级 / 检测结论」；看样页前绝不提下周二进场。' },
        sources: [src('rec2-0038', '↗ 片段2 00:38 样页', true), src('rec2-0133', '↗ 片段2 01:33 红线')],
      },
      {
        id: 't2',
        title: '汐眼 S2 购机商机',
        badge: tag('仅贺旭（沅砺）可见 · 严格隔离', 'private'),
        keyFact: { label: '当前进展', value: '等今晚贺旭确认选配配件', tone: 'neutral' },
        pointsTitle: '推进要点',
        points: ['报价单抬头必须开「沅砺工程」，单独私发给贺旭本人', '贺旭今晚向施工兄弟确认是否加配声呐、定位等选配附件', '涉及非标选配或定制项，需提前拉研发团队评估报价与周期'],
        warning: { tone: 'danger', title: '不可触碰限制', text: '对业主袁工严格保密！购机报价单绝不能混入望桐桥服务材料或抄送给业主方。' },
        sources: [src('rec2-0210', '↗ 片段2 02:10 购机'), src('wx-1352', '↗ 微信 13:52 保密')],
      },
    ],
    leads: [{ id: 'l1', text: '砚湖拦污网项目（邱主任）· 散场时贺旭顺嘴提及，建议下周二跟进', converted: false }],
  },
  [P2]: {
    alerts: [],
    alertsNote: '',
    statusNote: '当前无报价冲突或新旧信息覆盖 · 距离高校寒假采购节点剩余 12 天',
    trackHint: '单线直客项目 · 自动铺满单卡，无多余隔离栏',
    tracks: [
      {
        id: 't3',
        title: '汐眼 S2 科研教学采购（高校直采）',
        badge: tag('直客对接 · 王教授（海洋工程学院）', 'neutral'),
        keyFact: { label: '当前阶段：技术参数确认 & 预算评审', value: '下周三前提交正式技术规格书', tone: 'warn' },
        pointsTitle: '核心推进要求',
        points: ['需要汐眼 S2 标准包 + 开放视频流接口说明，用于研究生水下目标识别课程实验', '走学校设备处年度经费采购，需要提供正式盖章参数表、质保条款及 3 家比价参考说明', '无需隐去沧汀品牌，王教授希望演示时带上沧汀官方技术白皮书'],
        warning: { tone: 'warn', title: '能力边界与注意点', text: '二次开发 SDK 接口不属于标准包范围，正式写入规格书前必须先经研发确认开放范围，避免验收卡壳。' },
        sources: [],
      },
    ],
    leads: [],
  },
}

const todo = (
  id: string,
  title: string,
  description: string,
  action: T.Todo['action'],
  draftId: string | null,
  done = false,
): T.Todo => ({ id, title, description, action, draftId, done })

const todos: Record<string, T.TodoGroup[]> = {
  [P1]: [
    {
      id: 'today', label: '今天下班前（周五 · 紧急）', tone: 'warn',
      items: [
        todo('td1', '发消息给研发团队确认技术边界', '确认「点照片跳秒」能否在飞书表格/标准包实现，及 S2 选配配件评估。', 'copy', 'rnd'),
        todo('td2', '找商务闫姐重算单桥报价', '原 6.8 万双桥价作废，核算望桐桥单桥 + 差旅费。', 'copy', 'pricing'),
      ],
    },
    {
      id: 'monday', label: '下周一 12/21 17:00 前', tone: 'neutral',
      items: [
        todo('td3', '核对小许索引表并提交白标样页', '按 7 列索引表制作 7 号墩样例、加 P17 印反备注，去沧汀名后经贺旭转交袁工。', 'check', 'sample'),
        todo('td4', '单独发沅砺抬头 S2 报价给贺旭', '等今晚确认配件后私发，绝不放袁工那份里。', 'check', 's2-quote'),
      ],
    },
    {
      id: 'auto', label: '已自动完成', tone: 'muted',
      items: [todo('td5', '催许嘉禾发《巡查影像索引》表', '13:46 贺旭微信已发送，AI 自动勾销。', null, null, true)],
    },
  ],
  [P2]: [
    {
      id: 'open', label: '', tone: 'neutral',
      items: [
        todo('td6', '向研发确认 S2 视频流 SDK 开放边界', '确认是否可写入高校采购技术规格书。', 'copy', 'sdk'),
        todo('td7', '整理盖章版规格书与白皮书发王教授', '附标准包报价与一年质保条款。', 'check', 'spec'),
      ],
    },
  ],
}

// ---------- 话术草稿 ----------

const drafts: Record<string, T.Draft> = {
  rnd: {
    id: 'rnd', title: '对内沟通草稿 · 发给研发团队', badge: tag('周五下班前急件', 'warn'), kind: 'context',
    checksTitle: '已自动附带上下文（防遗漏关键边界）',
    checks: ['已包含 11:58 便签疑问：「点照片直接跳视频对应秒数」是否超出 S2 标准包', '已同步 14:09 贺旭反馈：今晚可能补充声呐/定位等选配配件清单'],
    content: '研发同事好，北洄河望桐桥项目下周一 17:00 前要先交一页样页，有两件事麻烦下班前帮我确认下：\n1. 业主希望目录里点照片能直接跳回原视频对应秒数，请问汐眼 S2 标准包回看功能直接支持吗？还是周一先用飞书表格/超链接出样页？\n2. 代理贺总那边想自购一台 S2，今晚会补充干活兄弟要加的配件（可能是声呐/定位），到时候麻烦帮我一起评估下选配报价和周期，感谢！',
    footnote: '复制后直接粘贴到飞书发送即可', confirmLabel: '一键复制话术',
  },
  sample: {
    id: 'sample', title: '外发防踩雷核对 · 望桐桥白标样页', badge: tag('经贺旭转交袁工', 'private'), kind: 'check',
    checksTitle: '发送前防踩雷自动体检（已命中 3 条红线规则）',
    checks: ['已去掉沧汀公司名与 Logo（满足 13:49 贺旭红线）', '未包含「病害等级 / 检测结论」（满足 片段2 01:33 袁工红线）', '未混入沅砺购机报价，且已备注甲方 P17 平面图印反'],
    content: '贺总，按袁工要求整理的望桐桥 7 号墩一页样页发您了（已打“样例”字样，未放公司名，表头按小许发的 7 列保持干净无病害等级，并备注了图纸第 17 页平面图印反的方位校正），方便您转交袁工明天例会看。\n\n另外您单独要的沅砺抬头 S2 设备报价我另发一个窗口给您，不放在这份里。',
    footnote: '确认无误后复制话术并附带白标文件发送', confirmLabel: '核对通过并复制',
  },
}

// 以下草稿为占位文案
const placeholder = (id: string, title: string, kind: T.Draft['kind'], content: string) => {
  drafts[id] = {
    id, title, badge: tag('演示占位', 'neutral'), kind,
    checksTitle: kind === 'check' ? '发送前防踩雷自动体检' : '已自动附带上下文',
    checks: ['演示占位：接入后端后由 AI 生成'],
    content, footnote: '复制后直接粘贴发送即可',
    confirmLabel: kind === 'check' ? '核对通过并复制' : '一键复制话术',
  }
}
placeholder('pricing', '对内沟通草稿 · 发给商务闫姐', 'context', '闫姐，望桐桥项目原 6.8 万双桥口头价作废，本次只做望桐桥单桥，麻烦帮忙重算一版含差旅的报价，感谢！')
placeholder('s2-quote', '外发防踩雷核对 · 沅砺抬头 S2 报价', 'check', '贺总，沅砺抬头的 S2 报价单独发您，请查收。')
placeholder('sdk', '对内沟通草稿 · 发给研发团队', 'context', '研发同事好，王教授想要汐眼 S2 的视频流 SDK 接口，麻烦确认开放范围，能否写入高校采购技术规格书？')
placeholder('spec', '外发防踩雷核对 · 规格书与白皮书', 'check', '王教授您好，盖章版技术规格书与白皮书发您，附标准包报价与一年质保条款。')
placeholder('sample-owner', '外发防踩雷核对 · 样页（发给袁工）', 'check', '袁工您好，望桐桥 7 号墩一页样页请您过目，目录可直接对应原视频时间点。')

// ---------- 关键人物 ----------

const people: Record<string, T.PeopleBoard> = {
  [P1]: {
    subtitle: '按决策权重排序 · 每次沟通前扫一眼红线与接话锚点',
    path: [
      { label: '我', role: 'self' },
      { label: '贺旭 · 代理中转', role: 'agent', separator: 'arrow' },
      { label: '袁工 · 终局拍板', role: 'decider', separator: 'arrow' },
      { label: '许嘉禾 · 执行经办', role: 'staff', separator: 'slash' },
    ],
    pathWarning: '交付材料须经贺旭转交，切忌越级直接发业主',
    people: [
      {
        id: 'yuan', name: '袁工', recordingTag: '录音 2号', org: '业主 · 澄浦市桥梁养护中心（桥管科）', side: 'owner', priority: 'primary', role: 'decider', badge: '最终拍板人 · 一票否决权',
        summary: '真正拍板掏钱的人。只按次购买巡查服务、不买机器，务实严谨，极度反感越界承诺和画蛇添足。',
        painPoint: { text: '去年被 U 盘乱命名、100 多张黑照片分不清 7/8 号墩坑怕了；上次混入检测结论导致盖章卡半个月。', sources: [src('rec1-0140', '↗ 片段1 01:40')] },
        redLines: [
          { text: '严禁出现「病害等级 / 检测结论」', source: src('rec2-0133', '↗ 片段2 01:33') },
          { text: '严禁给过期网盘链接，必须交付原视频', source: src('rec1-0234', '↗ 片段1 02:34') },
          { text: '周一看到样页前，绝不提下周二进场', source: src('rec2-0038', '↗ 片段2 00:38') },
        ],
        opening: { title: '周二例会后回访开场 · 接住周五样页要求', text: '袁工您好，周一经贺总转交的那页望桐桥 7 号墩样例，不知道您今天例会看着合不合用？按您要求绝不带检测结论，目录直接对应原视频秒数，有需要调的地方我随时改。' },
      },
      {
        id: 'hexu', name: '贺旭', recordingTag: '录音 1号', org: '代理单位 · 沅砺工程服务有限公司（工程部）', side: 'agent', priority: 'primary', role: 'agent', badge: '代理商 · 利益双轨',
        summary: '中间商。现场爱把单子往大推（提议多被袁工否决，属现场噪音）；同时私下想自购一台汐眼 S2 自己接活。',
        painPoint: { text: '怕业主绕过自己直接对接沧汀（失去渠道主导权）；怕自己想买机器接活的事漏风给袁工。', sources: [src('wx-1352', '↗ 微信 13:52')] },
        redLines: [
          { text: '给袁工看的样页绝不能放沧汀公司名', source: src('wx-1349', '↗ 微信 13:49') },
          { text: 'S2 购机报价抬头开「沅砺」，绝不放袁工那份里', source: src('wx-1352', '↗ 微信 13:52') },
        ],
        opening: { title: '下次沟通开场 · 接住 14:09 微信（问配件）', text: '贺总，您要的沅砺抬头 S2 报价我单独整理好了（没放袁工那份里）。您周五晚上问完干活兄弟，要加的配件清单定下来了吗？另外砚湖拦污网邱主任那边什么时候方便跟进？' },
      },
      {
        id: 'xujiahe', name: '许嘉禾', recordingTag: '录音 4号', org: '业主经办人（袁工下属）', side: 'owner', priority: 'secondary', role: 'staff', badge: '执行对接',
        summary: '负责图纸与索引表整理，执行快。13:46 转来的《望桐桥巡查影像索引.xlsx》7 列结构干净（已无病害等级）；唯一交付注意点是其发在群里的《最终确认版二》P17 平面图印反，需我方标注校正。',
        painPoint: null,
        redLines: [],
        opening: { title: '沟通开场建议 · 接住 P17 图纸与小表', text: '小许您好，您填好的 7 号墩 7 列索引表收到了，非常清晰！群文件第 17 页平面图印反的地方，我们也在周一样页备注里做好方位校正了。' },
      },
    ],
    collaborators: ['商务 · 闫姐（核算望桐桥单桥 + 差旅报价）', '研发/工程团队（评估「点照片跳秒」边界与 S2 选配配件）'],
    footnote: '相关急件已在「项目跟进」待办清单中',
  },
}

// ---------- 便签与原项目卡 ----------

const memo: T.Memo = {
  title: '销售随记 · 12月18日 11:58 手机便签',
  summary: '共 7 条 · 均已自动归类',
  originalUrl: null,
  items: (
    [
      ['望桐桥，群里找“最终确认版二”，17页', '已关联：现场注意点（P17 印反）', 'warn'],
      ['袁工给我看去年那张，7号墩8号墩根本分不出来', '→ 已写入：袁工核心痛处', 'neutral'],
      ['能不能点照片直接跳到视频那几秒？', '已转为周五急件（发研发确认）', 'warn'],
      ['许工那个小表还没收到，催下贺工', '已被 13:46 贺旭微信自动勾销', 'success'],
      ['周一5点前给贺工一页，记得写样例', '已转为周一 17:00 待办', 'warn'],
      ['6万8算的两座，只跑望桐怎么算？问闫姐', '已转为周五急件（找闫姐重算）', 'warn'],
      ['贺工他们想自己买一台？', '→ 已升级：汐眼 S2 独立购机商机', 'neutral'],
    ] as const
  ).map(([text, label, tone], i) => ({ id: `m${i + 1}`, text, done: tone === 'success', tag: tag(label, tone) })),
}

const card: T.ProjectCard = {
  title: '沧汀销售系统 / 渠道跟进  CT-26110',
  savedAt: '2026-12-14 10:19',
  owner: '林可',
  overrideNote: '2 处字段已被 12/18 新资料覆写',
  fields: [
    { label: '项目名称', value: '北洄河跨河桥梁水下巡查' },
    { label: '代理单位', value: '沅砺工程服务有限公司 · 贺旭（工程部）' },
    { label: '业主单位', value: '澄浦市桥梁养护中心 · 袁工（桥管科）' },
    { label: '项目阶段', previous: '已约现场交流', value: '→ 已完成现场交流 · 待下周一 17:00 交白标样页', source: src('rec2-0038', '↗ 录音 片段2 00:38') },
    { label: '预估金额', previous: '6.8 万元', value: '→ 旧双桥口头价作废 · 仅望桐桥待闫姐重算（含差旅）', source: src('rec1-0312', '↗ 录音 片段1 03:12') },
  ],
  recordsTitle: '跟进记录（12/14 原文）',
  records: [
    { id: 'r1', text: '贺工来电，望桐、南渡两座桥想一起看，问跑一趟多少钱。电话里说了个大概，差旅还没算。去年拍的有些照片对不上位置，中心那边一直在问。', tag: tag('已覆写：本次仅看望桐桥 7 号墩（南渡未批）', 'neutral'), source: src('rec1-0046', '↗ 录音 片段1 00:46') },
    { id: 'r2', text: '12/14　约了周五上午，贺工带我去找袁工。S2 的彩页之前寄过了，贺工说机器价格也给他一份，以后不一定每次都找人来拍。', tag: tag('已升级：独立购机商机（抬头开沅砺，对袁工保密）', 'private'), source: src('wx-1352', '↗ 微信 13:52') },
  ],
}

// ---------- AI 助手 ----------

const act = (id: string, label: string, primary: boolean, draftId: string | null = null): T.AssistantAction => ({ id, label, primary, draftId })

const thread = (
  notice: [string, string, T.Tone],
  user: string,
  reply: string,
  extra: { attachmentName?: string; actions?: T.AssistantAction[]; inputPlaceholder?: string; dropHint?: string } = {},
): T.AssistantThread => ({
  notice: { title: notice[0], text: notice[1], tone: notice[2] },
  messages: [
    { id: 'u', role: 'user', text: user, attachmentName: extra.attachmentName },
    { id: 'a', role: 'assistant', text: reply, actions: extra.actions },
  ],
  inputPlaceholder: extra.inputPlaceholder ?? '针对当前录音提问，或让助手提取要点...',
  dropHint: extra.dropHint ?? '拖入新的录音文件、微信截图、表格或便签自动归档',
})

const followDrop = '拖入电脑里的录音文件、微信截图、表格或便签'
const followInput = '输入问题，或直接下指令同步到左侧...'

const threads: Record<string, Record<string, T.AssistantThread>> = {
  [P1]: {
    follow_up: thread(
      ['✓ 已同步 14:15 手机飞书记录', '4 位人物身份、2 条关键变动与 4 项待办已自动更新至左侧工作台。', 'success'],
      '帮我扫一眼这份表有没有踩到袁工红线？',
      '已核对《望桐桥巡查影像索引.xlsx》：表头共 7 列（桥名、桥墩编号、朝向、拍摄时间、原始文件名、视频时间点、现场备注），未包含「病害等级」，符合袁工要求。\n\n提醒：制作样页时请去掉沧汀公司名，并在备注中标明甲方 P17 平面图印反。',
      { attachmentName: '望桐桥巡查影像索引.xlsx', actions: [act('a1', '起草发研发飞书', true, 'rnd'), act('a2', '生成样页清单', false)], inputPlaceholder: followInput, dropHint: followDrop },
    ),
    people: thread(
      ['人物防踩雷模式已开启', '当你准备发微信、邮件或报价文件前，把草稿或截图拖给我，我会按左侧对应人物的红线自动帮你把关。', 'neutral'],
      '下周一发样页给贺旭转袁工时，帮我写一段不踩两边红线的微信话术。',
      '已按「袁工 + 贺旭」双重红线生成（已去沧汀名、无检测结论、未混入购机报价）：\n\n「贺总，按袁工要求整理的望桐桥 7 号墩一页样页发您了，已打“样例”字样并去掉病害等级，目录可直接对应原视频时间点，方便您转交袁工明天例会看。您单独要的沅砺设备报价我另发一个窗口给您。」',
      { actions: [act('a3', '复制话术', true, 'sample'), act('a4', '切换为发给袁工', false, 'sample-owner')], inputPlaceholder: '输入问题，或让助手检查发给某人的草稿...', dropHint: followDrop },
    ),
    recording: thread(
      ['录音解析已完成 · 共纠偏 1 处地名', '片段 1 [00:46] 转写原文为「王桐桥」，已结合原项目卡与群文件自动校正为「望桐桥」。', 'neutral'],
      '刚才片段 1 02:50 那个「不明」说话人有重要信息吗？',
      '已核对片段 1 [02:50]：当时有货车经过，内容是「你就写七跟八……不是今天，喂？刚才信号不好」，属于路边接电话串音，未纳入待办与红线。建议保持「忽略噪音」即可。',
    ),
    wechat: thread(
      ['已识别微信截图 · 原图已存档', '自动识别对话方为「贺旭（沅砺工程）」，已提取 2 条核心红线与 7 列索引表结构；点击右上角可随时核对原始截图。', 'neutral'],
      '小许发的这份索引表有没有踩到袁工的红线？',
      '已核对《望桐桥巡查影像索引.xlsx》：表格共 7 列（桥名、桥墩编号、朝向、拍摄时间、原始文件名、视频时间点、现场备注），未包含「病害等级」列，完全符合袁工要求。\n\n提醒：出样页时按 13:49 贺旭要求去掉沧汀公司名，并在现场备注里标明甲方 P17 平面图印反。',
    ),
    memo: thread(
      ['已解析 11:58 手机便签（7 条）', 'AI 已将零散随记自动拆解进「待办清单」「关键人物痛处」与「推进主线」，并结合 13:46 微信自动勾销了已过时的催表项。', 'neutral'],
      '我便签里记的「能不能点照片跳到视频那几秒」怎么跟进最快？',
      '已把这条技术疑问加入「今天下班前（周五 · 紧急）」待办！建议现在直接点击待办里的「发飞书消息」，同步向研发确认：汐眼 S2 标准包回看是否支持，或周一先用飞书多维表格/超链接出样页演示。',
    ),
    card: thread(
      ['已关联旧档案 CT-26110（12/14）', '检测到 12/18 现场录音与微信记录推翻了旧档案中的「两座桥范围」与「6.8 万预估金额」，已在左侧自动标出覆写对照。', 'neutral'],
      '帮我把 CT-26110 里过时的信息一键同步更新到最新状态吧。',
      '待闫姐重算「望桐桥单桥 + 差旅」报价后，我将自动更新 CT-26110 的预估金额，并把贺旭（工程部）的「汐眼 S2 购机意向」拆分为一条独立保密商机，避免与澄浦市桥梁养护中心（桥管科）的巡查服务混在一起。',
    ),
  },
  [P2]: {
    follow_up: thread(
      ['已切换至「海大水下实验室采购」', '该项目为单线直客采购，左侧已自动切换为单卡视图，无需渠道隔离。', 'neutral'],
      '王教授要的 SDK 视频流接口我们标准包里有吗？',
      '汐眼 S2 标准包仅含录像、拍照、回看，SDK 二次开发接口需由研发评估。已为你生成一条「向研发确认 SDK 边界」待办，点击「复制话术」可直接发给研发确认。',
      { actions: [act('a5', '复制问研发话术', true, 'sdk'), act('a6', '生成规格书清单', false)], inputPlaceholder: followInput, dropHint: followDrop },
    ),
  },
}

const emptyThread = (): T.AssistantThread => ({
  notice: null, messages: [], inputPlaceholder: followInput, dropHint: followDrop,
})
for (const context of ['people', 'recording', 'wechat', 'memo', 'card']) threads[P2]![context] = emptyThread()

export const db = {
  me: { name: '林可', role: '销售' } satisfies T.CurrentUser,
  projects: [
    { id: P1, name: '北洄河桥梁巡查', peopleCount: 3, materialCount: 4, materialsAsOf: '2026-12-18T14:09:00+08:00' },
    { id: P2, name: '海大水下实验室采购', peopleCount: 2, materialCount: 2, materialsAsOf: '2026-12-18T14:09:00+08:00' },
  ] satisfies T.Project[],
  followUp,
  todos,
  drafts,
  sources,
  people,
  materials: {
    [P1]: (['recording', 'wechat', 'memo', 'card'] as const).map((category) => ({ category, count: 1 })),
  } as Record<string, T.MaterialSummary[]>,
  recording: { [P1]: recording } as Record<string, T.Recording>,
  wechat: { [P1]: wechat } as Record<string, T.WechatLog>,
  memo: { [P1]: memo } as Record<string, T.Memo>,
  card: { [P1]: card } as Record<string, T.ProjectCard>,
  threads,
}

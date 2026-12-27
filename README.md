<div align="center">
  <img src="frontend/src/assets/favicon.svg" width="72" alt="澜析标志" />
  <h1>澜析 · AI 销售 Copilot</h1>
  <p><b>消息发出去之前，先想清楚最后是谁在看。</b></p>
  <p>
    <a href="https://lanxi.fluxwang.com"><b>在线体验</b></a> ·
    <a href="docs/作品提交说明.md">思路与 AI 使用过程</a> ·
    <a href="docs/模型评测.md">模型评测</a> ·
    <a href="#本地运行">本地运行</a>
  </p>
</div>

电脑和手机都能直接打开，不用登录。机构、人物和资料均为虚构。

## 它解决什么问题

销售林可刚拜访完一个桥梁巡查项目，要接着联系好几个人，同一件事对不同的人却不能说一样的话：

- 代理贺旭要购机报价，但报价不能出现在给业主袁工的内容里。
- 样页发给贺旭，最后看的人却是袁工，所以不能写公司名。

这些要求散在录音和微信里，常常只有半句，而消息发出去就收不回来。澜析在发送前按**最终读者**检查，指出哪几个字有问题、依据是谁说的哪句话、可以怎么改。发不发，由林可决定。

## 名字的含义

**澜**是水波，对应项目的场景：河流、桥墩和水下巡查。**析**是辨析，对应产品做的事：把零散的录音、便签和微信理清楚，每条结论都能找到原话。

合起来，就是在起伏杂乱的信息里理出头绪。标志是「澜」拼音 Lan 的首字母 L，右侧的线条像水流遇到桥墩后转向。

## 功能演示

录屏使用真实模型，AI 等待的部分加速播放，实际需要几秒到十几秒。点图可以看大图。

### 网页和手机

<table>
  <tr>
    <td width="50%" valign="top">
      <b>1. 同一句话，换个读者再检查</b><br />报价发给贺旭没问题；文字不变，改成「经贺旭转给袁工」就会被拦下。<br /><br />
      <div align="center"><img src="docs/media/check-by-reader.gif" width="100%" alt="同一段报价，发给贺旭通过，经贺旭转给袁工被拦截" /></div>
    </td>
    <td width="50%" valign="top">
      <b>2. 采用改法，再查一遍</b><br />标出有问题的文字，给出原话依据和改法，采用后重新检查。<br /><br />
      <div align="center"><img src="docs/media/adopt-fix.gif" width="100%" alt="公司名被拦截，采用改法后检查通过" /></div>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <b>3. AI 起草，自动把关</b><br />写下沟通目的，AI 按去向起草，并自动检查一遍。<br /><br />
      <div align="center"><img src="docs/media/ai-draft.gif" width="100%" alt="填写沟通目的后生成草稿并自动检查" /></div>
    </td>
    <td width="50%" valign="top">
      <b>4. 每条结论都能找到原话</b><br />点出处看是谁、什么时候说的，再跳到录音转写里的那一句。<br /><br />
      <div align="center"><img src="docs/media/trace-source.gif" width="100%" alt="点击出处查看原话并定位到录音转写" /></div>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <b>5. 问资料，回答带出处</b><br />「6.8 万还能报吗？」要同时看项目卡、录音和便签。点数字核对原话。<br /><br />
      <div align="center"><img src="docs/media/ask-materials.gif" width="100%" alt="提问报价，回答附带可点击的原话编号" /></div>
    </td>
    <td width="50%" valign="top">
      <b>6. 手机上发张截图，问怎么回</b><br />图片内容单独标注，和原始资料分开；识别出的文字附在下面供核对。<br /><br />
      <div align="center"><img src="docs/media/mobile-image.gif" width="230" alt="手机端上传微信截图并询问如何回复" /></div>
    </td>
  </tr>
</table>

### 飞书

和网页共用同一套能力，回答附原话依据，默认折叠。配置方法见[飞书机器人](#飞书机器人)。

<table>
  <tr>
    <td width="50%" valign="top">
      <b>见袁工要注意什么</b><br />列出和业主沟通的红线，以及样页的交付时间。<br /><br />
      <div align="center"><img src="docs/media/feishu-ask-yuan.png" width="100%" alt="飞书提问和袁工吃饭要注意什么" /></div>
    </td>
    <td width="50%" valign="top">
      <b>见贺旭要注意什么</b><br />换一个人，回答就只剩和这个人有关的事。<br /><br />
      <div align="center"><img src="docs/media/feishu-ask-hexu.png" width="100%" alt="飞书提问见贺旭要注意什么" /></div>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <b>发截图，问怎么回</b><br />第一行就是可以直接发的话。<br /><br />
      <div align="center"><img src="docs/media/feishu-image-reply.png" width="100%" alt="飞书发送微信截图并询问如何回复" /></div>
    </td>
    <td width="50%" valign="top">
      <b>发表格截图，核对出入</b><br />指出图里的 P08 和之前说的 7 号墩对不上。<br /><br />
      <div align="center"><img src="docs/media/feishu-image-table.png" width="100%" alt="飞书发送索引表截图并核对" /></div>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <b>整理要问技术部的问题</b><br />从资料里整理出需要研发确认的几点。<br /><br />
      <div align="center"><img src="docs/media/feishu-ask-tech.png" width="100%" alt="飞书整理发给技术部的问题" /></div>
    </td>
    <td width="50%" valign="top">
      <b>发送前把关和起草</b><br />写明去向再发内容，三选一：经贺旭、给袁工、给贺旭。
      <pre>把关 经贺旭：这是沧汀做的望桐桥
样例，请贺工转给袁工。</pre>
      <pre>起草 给贺旭：说明购机报价会单独
发给他</pre>
    </td>
  </tr>
</table>

## 怎么做到的

- **规则和模型一起判断**：公司名用关键词硬拦，模型说没问题也没用；「22 号我们机器就过来」这类换了说法的内容交给模型判断。
- **引用由后端核对**：资料里不存在的原话编号会被去掉，不会显示给用户。
- **不用 RAG**：资料只有几千字，一个报价问题要同时看好几份，所以每次把完整资料交给模型。
- **模型可以切换**：改 `LLM_PROVIDER` 就能在 DeepSeek 和 OpenAI 兼容接口之间切换。

| 部分 | 技术 |
|---|---|
| 前端 | React 19、TypeScript、Tailwind CSS 4、Vite |
| 后端 | FastAPI、Pydantic、SQLite |
| 模型 | DeepSeek，或任意支持 `json_schema` 的 OpenAI 兼容接口 |
| 部署 | Docker 单镜像，网页和飞书共用；Caddy 提供 HTTPS |

## 哪些是真的

- **实时生成**：把关、起草、问答和附图识别。
- **预先整理**：项目变动、待办、人物、红线和预置草稿，对照原文校对过，页面有标注。
- **模拟**：固定以林可的身份使用，时间停在 12 月 18 日 14:09；内容只能复制，不会真的发送。
- **没有做**：上传录音和文件、自动更新红线、多项目管理。

## 本地运行

先把 [`.env.example`](.env.example) 复制为 `.env`，填好模型密钥。不填也能打开页面，但只有关键词检查可用。

**用 Docker**

```bash
docker compose up --build -d --wait
```

**从源码启动**，需要 Node.js 24、pnpm、Python 3.13 和 uv：

```bash
pnpm --dir frontend install --frozen-lockfile
pnpm --dir frontend build
uv run --project backend --locked python -m backend
```

两种方式都打开 http://127.0.0.1:8000。

<details>
<summary>开发与测试</summary>

开发时分别在两个终端运行，然后访问 http://localhost:5173：

```bash
uv run --project backend --locked python -m backend --reload
pnpm --dir frontend dev
```

检查：

```bash
cd backend && uv run pytest
cd frontend && pnpm build
```

- 提示词在 `backend/app/prompts/`，改后需重启后端。
- 接口说明见[前端交接文档](docs/前端交接文档.md)，上线步骤见[部署文档](docs/部署.md)。
- SQLite 数据在 Docker 里保存于命名卷 `lanxi-data`。

</details>

## 飞书机器人

可选功能，和网页共用能力，但对话各自独立，网页上的勾选不会同步过去。

<details>
<summary>配置步骤</summary>

1. 在[飞书开放平台](https://open.feishu.cn/app)创建企业自建应用，添加「机器人」能力。
2. 在权限管理里开通：
   - 接收单聊消息 `im:message.p2p_msg:readonly`
   - 以应用身份发消息 `im:message:send_as_bot`
   - 下载消息里的图片 `im:message:readonly`
   - 添加消息表情回复（可选，用来在收到消息时点一个表情）
3. 把 App ID 和 App Secret 填到 `.env` 的 `FEISHU_APP_ID`、`FEISHU_APP_SECRET`。
4. 启动机器人，只开一个：`docker compose --profile feishu up --build -d --wait`，或 `cd backend && uv run --group feishu python -m app.feishu`。
5. 在「事件与回调」里选择「使用长连接接收事件」，添加「接收消息」`im.message.receive_v1`，然后创建版本并发布。

原话依据默认折叠，展开需要飞书 7.20 或以上版本。可用范围内的人都能问到项目资料，请只开放给相关的人。

</details>

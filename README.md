# 澜析 · AI 销售副驾

澜析帮助销售林可跟进北洄河桥梁巡查项目。

## 从源码启动

需要 Node.js 24、pnpm、Python 3.13 和 uv。在仓库根目录先安装前端依赖并构建页面：

```bash
pnpm --dir frontend install --frozen-lockfile
pnpm --dir frontend build
```

从仓库根目录启动服务，然后打开 http://127.0.0.1:8000。

```bash
uv run --project backend --locked python -m backend
```

如果当前 Python 环境已安装后端依赖，可以直接运行 `python -m backend`。前端源码变更后重新运行 `pnpm --dir frontend build`。

开发时可在启动命令末尾加 `--reload`，后端 Python 代码修改后会自动重启。

## 本地开发

需要 Node.js 24、pnpm、Python 3.13 和 uv。分别打开两个终端，从仓库根目录运行：

```bash
uv run --project backend --locked python -m backend --reload
```

```bash
cd frontend
pnpm install --frozen-lockfile
pnpm dev
```

访问 http://localhost:5173。Vite 会把 `/api` 请求转发给本地后端。

## 容器

在仓库根目录运行 `docker compose up --build -d --wait`，然后打开 http://127.0.0.1:8000。页面与接口共用这一端口。`GET /api/health` 用于健康检查，SQLite 保存在 Compose 命名卷 `lanxi-data` 中。

## 验证

- 后端 HTTP 测试：`cd backend && uv run pytest`
- 前端类型检查和构建：`cd frontend && pnpm build`

接口说明见 [前端交接文档](docs/前端交接文档.md)。

## 飞书机器人（演示）

在飞书里直接向 AI 销售助手提问（红线、待办等），回答附原话，默认折叠，点“原话依据”展开（需飞书 7.20 及以上版本）。支持文字和图片，图片可以单独发，也可以图文混排。

也可以做发送前把关和起草，指令里要写明去向（`经贺旭`、`给袁工`、`给贺旭`）：

```text
把关 经贺旭：这是沧汀做的望桐桥样例，请贺工转给袁工。
起草 给贺旭：说明购机报价会单独发给他
```

1. 在[飞书开放平台](https://open.feishu.cn/app)创建企业自建应用，添加“机器人”能力。
2. 权限管理里开通接收单聊消息（`im:message.p2p_msg:readonly`）、以应用身份发消息（`im:message:send_as_bot`）和添加消息表情回复（收到消息时点 Get 表情，不开通只是没有表情）。
3. 把 App ID、App Secret 填到根目录 `.env` 的 `FEISHU_APP_ID`、`FEISHU_APP_SECRET`，模型接口也要配好。
4. 启动机器人，保持运行。本机：`cd backend && uv run --group feishu python -m app.feishu`；Docker：`docker compose --profile feishu up --build -d --wait`（同时启动网页）。两种方式只用一种。
5. 回到后台「事件与回调」，订阅方式选“使用长连接接收事件”，添加“接收消息”（`im.message.receive_v1`），然后创建版本并发布。

可用范围内的人都能问到项目资料，请只开放给相关的人。飞书里的对话和网页各自独立，网页上的勾选不会同步到飞书。

## 演示范围

打开「项目跟进」可看更新、两条主线和待办。点出处可跳到资料全文；从待办或关键人物页可打开外发内容，选择去向并检查。AI 销售助手的对话和当前访客的变动保存在 SQLite 中，可从顶栏重置；对话下方的“清空对话”只清对话。提问时会带上当前的待办和线索状态。提示词在 `backend/app/prompts/`，改后需重启后端。

需要后端配置模型接口（`LLM_BASE_URL`、`LLM_API_KEY`、`LLM_MODEL`，默认走 OpenRouter；`LLM_PROVIDER=deepseek` 时改用 `DEEPSEEK_API_KEY`）才能运行语义检查、起草和资料问答。未配置或达到调用上限时，把关仍会显示关键词结果。环境变量见 [配置模板](.env.example)。桌面布局适用于宽度至少 1024 px 的窗口，不足 1360 px 时 AI 助手默认收起、展开后以抽屉显示，更窄的窗口使用手机端布局，只有「看板」和「AI 助手」两个 Tab，不含项目资料全文。资料包含文字转写及表格节选。

公开作品链接待部署。见 [部署步骤](docs/部署.md)、[模型评测](docs/模型评测.md) 和 [作品提交说明](docs/作品提交说明.md)。

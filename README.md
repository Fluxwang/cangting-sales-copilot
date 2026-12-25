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

## 演示范围

打开「项目跟进」可看更新、两条主线和待办。点出处可跳到资料全文；从待办或关键人物页可打开外发内容，选择去向并检查。AI 销售助手的对话和当前访客的变动保存在 SQLite 中，可从顶栏重置。

需要后端配置模型接口（`LLM_BASE_URL`、`LLM_API_KEY`、`LLM_MODEL`，默认走 OpenRouter）才能运行语义检查、起草和资料问答。未配置或达到调用上限时，把关仍会显示关键词结果。环境变量见 [配置模板](backend/.env.example)。桌面布局适用于宽度至少 1024 px 的窗口，不足 1360 px 时 AI 助手默认收起、展开后以抽屉显示，更窄的窗口使用手机端布局，只有「看板」和「AI 助手」两个 Tab，不含项目资料全文。资料包含文字转写及表格节选。

公开作品链接待部署。见 [部署步骤](docs/部署.md)、[模型评测](docs/模型评测.md) 和 [作品提交说明](docs/作品提交说明.md)。

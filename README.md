# 澜析 · AI 销售副驾

澜析帮助销售林可跟进北洄河桥梁巡查项目。

## 本地开发

需要 Node.js 24、pnpm、Python 3.13 和 uv。分别打开两个终端，从仓库根目录运行：

```bash
cd backend
uv run uvicorn app.main:app --reload --port 8000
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

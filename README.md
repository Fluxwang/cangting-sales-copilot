# 澜析 · AI 销售副驾

```
frontend/   TypeScript + React + Vite + Tailwind CSS（pnpm）
backend/    Python + FastAPI + Pydantic（uv）—— 待开发
docs/       前端交接文档.md
```

## 运行前端

```bash
cd frontend
pnpm install
pnpm dev          # http://localhost:5173 ，默认使用内置 mock 数据
pnpm build        # 类型检查 + 生产构建
```

接后端：`cp .env.example .env.local`，设置 `VITE_API_BASE_URL=/api` 后重启 `pnpm dev`。

接口约定见 [docs/前端交接文档.md](docs/前端交接文档.md)。

目前只实现了桌面端（宽度 ≥ 1280）。设计稿：[Figma](https://www.figma.com/design/shrooJHhKAYrf2PKQI4hQu/)

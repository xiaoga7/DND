# DND Monorepo

Monorepo 專案使用 pnpm workspace 管理。

## 專案結構

```
.
├── apps/
│   ├── api/          # Node.js + TypeScript + Fastify 後端
│   └── web/          # Vue3 + Vite + TypeScript 前端
├── packages/
│   └── shared/       # 共享的 types 和 zod schema
└── docker-compose.yml
```

## 開始使用

### 安裝依賴

```bash
pnpm install
```

### 啟動開發環境

```bash
# 同時啟動 web 和 api
pnpm dev

# 或分別啟動
pnpm --filter @dnd/web dev
pnpm --filter @dnd/api dev
```

### Docker 服務

```bash
# 啟動 Postgres 和 Redis
docker-compose up -d

# 停止服務
docker-compose down
```

## 資料庫設置

### 1. 啟動 Docker 服務

```bash
docker-compose up -d
```

### 2. 設置環境變數

在 `apps/api` 目錄下創建 `.env` 文件（參考 `env.example`）：

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/dnd?schema=public"
PORT=3000
HOST=0.0.0.0
```

### 3. 運行 Prisma Migration

```bash
cd apps/api
pnpm db:migrate
```

### 4. 運行 Seed

```bash
pnpm db:seed
```

這會創建一個 demo world 和一個 demo session。

## API 端點

### Worlds
- `GET /worlds` - 獲取所有世界列表
- `POST /worlds` - 創建新世界
- `GET /worlds/:id` - 獲取單個世界詳情
- `PATCH /worlds/:id` - 更新世界
- `DELETE /worlds/:id` - 刪除世界

### Health
- `GET /health` - 健康檢查，返回 `{ ok: true }`

## 前端路由

- `/worlds` - 世界列表頁面（可創建新世界）
- `/worlds/:id` - 世界詳情頁面（可編輯和刪除）

## 資料庫結構

- `worlds` - 世界
- `sessions` - 遊戲會話
- `session_logs` - 會話日誌
- `pcs` - 玩家角色
- `npcs` - 非玩家角色
- `generations` - AI 生成內容

## 技術棧

- **前端**: Vue 3 + Vite + TypeScript + Vue Router
- **後端**: Node.js + TypeScript + Fastify
- **資料庫**: Prisma + PostgreSQL
- **共享**: Zod schemas, TypeScript types
- **工具**: ESLint, Prettier
- **基礎設施**: Docker Compose (PostgreSQL, Redis)

## 驗證

詳細的驗證步驟請參考：
- [CRUD 功能驗證指南](./CRUD_VERIFICATION.md)
- [API 驗證指南](./apps/api/VERIFICATION.md)


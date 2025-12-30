# DND API

Fastify + TypeScript + Prisma 後端 API。

## 設置

### 1. 安裝依賴

```bash
pnpm install
```

### 2. 設置環境變數

複製 `env.example` 為 `.env`：

```bash
cp env.example .env
```

編輯 `.env` 文件，確保 `DATABASE_URL` 正確。

### 3. 資料庫 Migration

```bash
# 生成 Prisma Client
pnpm db:generate

# 運行 migration
pnpm db:migrate

# 運行 seed（創建 demo 數據）
pnpm db:seed
```

## 開發

```bash
# 啟動開發服務器
pnpm dev

# 或從根目錄
pnpm --filter @dnd/api dev
```

## Prisma 命令

```bash
# 生成 Prisma Client
pnpm db:generate

# 創建新的 migration
pnpm db:migrate

# 運行 seed
pnpm db:seed

# 打開 Prisma Studio（可視化資料庫）
pnpm db:studio
```

## API 端點

- `GET /health` - 健康檢查
- `GET /worlds` - 獲取所有世界列表



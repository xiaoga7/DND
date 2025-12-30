# 驗證指南

## 1. 確保 Docker 服務運行

```bash
docker-compose up -d
```

檢查服務狀態：
```bash
docker-compose ps
```

## 2. 設置環境變數

在 `apps/api` 目錄下創建 `.env` 文件：

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/dnd?schema=public"
PORT=3000
HOST=0.0.0.0
```

## 3. 安裝依賴並生成 Prisma Client

```bash
# 從根目錄
pnpm install

# 生成 Prisma Client
cd apps/api
pnpm db:generate
```

## 4. 運行 Migration

```bash
pnpm db:migrate
```

應該會看到類似輸出：
```
✔ Migration created and applied successfully.
```

## 5. 運行 Seed

```bash
pnpm db:seed
```

應該會看到：
```
🌱 Seeding database...
✅ Created demo world: Demo World
✅ Created demo session: Demo Session
🎉 Seeding completed!
```

## 6. 啟動 API 服務器

```bash
# 從根目錄同時啟動 web 和 api
pnpm dev

# 或只啟動 api
pnpm --filter @dnd/api dev
```

## 7. 驗證端點

### Health Check
```bash
curl http://localhost:3000/health
```

預期回應：
```json
{"ok":true}
```

### Get Worlds
```bash
curl http://localhost:3000/worlds
```

預期回應（應該包含 demo world）：
```json
[
  {
    "id": "...",
    "name": "Demo World",
    "description": "A demo world for testing the DND application",
    "createdAt": "...",
    "updatedAt": "...",
    "sessions": [
      {
        "id": "...",
        "worldId": "...",
        "title": "Demo Session",
        "description": "The first session in the demo world",
        "sessionDate": "...",
        "createdAt": "...",
        "updatedAt": "..."
      }
    ]
  }
]
```

## 驗證成功標準

✅ Migration 成功執行  
✅ Seed 成功創建 demo world 和 demo session  
✅ GET /health 返回 `{ ok: true }`  
✅ GET /worlds 返回包含 demo world 的列表



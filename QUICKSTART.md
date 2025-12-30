# 快速開始指南

## 1. 安裝依賴

```bash
pnpm install
```

## 2. 啟動 Docker 服務（可選）

```bash
docker-compose up -d
```

這會啟動：
- PostgreSQL (端口 5432)
- Redis (端口 6379)

## 3. 啟動開發服務器

```bash
pnpm dev
```

這會同時啟動：
- **API 服務器**: http://localhost:3000
- **Web 應用**: http://localhost:5173

## 4. 驗證 Health 端點

在瀏覽器或使用 curl 訪問：

```bash
curl http://localhost:3000/health
```

應該返回：
```json
{"ok":true}
```

## 專案結構

```
.
├── apps/
│   ├── api/          # Fastify 後端 (端口 3000)
│   └── web/          # Vue3 前端 (端口 5173)
├── packages/
│   └── shared/       # 共享的 types 和 zod schemas
└── docker-compose.yml
```



# 啟動 API 服務器

## 問題
API 服務器沒有運行，導致前端出現 "Failed to fetch" 錯誤。

## 解決步驟

### 步驟 1: 確認 Docker 服務運行

```powershell
docker-compose ps
```

應該看到 `dnd-postgres` 和 `dnd-redis` 都在運行。

如果沒有運行：
```powershell
docker-compose up -d
```

### 步驟 2: 確認環境變數文件

確認 `apps/api/.env` 文件存在：

```powershell
Test-Path apps/api/.env
```

如果返回 `False`，創建文件：

```powershell
Copy-Item apps/api/env.example apps/api/.env
```

### 步驟 3: 啟動 API 服務器

**選項 A：同時啟動前端和後端（推薦）**

在項目根目錄執行：

```powershell
pnpm dev
```

這會：
1. 構建 shared 包
2. 同時啟動前端（端口 55173）和後端（端口 3000）

**選項 B：只啟動 API 服務器**

```powershell
cd apps/api
pnpm dev
```

### 步驟 4: 驗證服務器運行

啟動後，應該看到類似輸出：

```
🚀 Server listening on http://0.0.0.0:3000
```

在另一個終端測試：

```powershell
Invoke-WebRequest -Uri http://localhost:3000/health
```

應該返回：
```json
{"ok":true}
```

### 步驟 5: 訪問前端

打開瀏覽器訪問：
- 前端：http://localhost:55173
- 後端健康檢查：http://localhost:3000/health

## 常見啟動問題

### 問題 1: 端口被占用

如果看到 `EADDRINUSE` 錯誤：

```powershell
# 找到占用端口的進程
netstat -ano | findstr :3000

# 終止進程（替換 <PID>）
taskkill /PID <PID> /F
```

### 問題 2: 缺少依賴

```powershell
# 重新安裝依賴
pnpm install

# 重新生成 Prisma Client
cd apps/api
pnpm db:generate
```

### 問題 3: 資料庫連接失敗

確認 Docker 服務運行：
```powershell
docker-compose ps
docker-compose restart
```

## 快速啟動命令

```powershell
# 1. 確認 Docker 運行
docker-compose up -d

# 2. 啟動所有服務（前端 + 後端）
pnpm dev
```

## 驗證清單

- [ ] Docker 服務運行中
- [ ] `.env` 文件存在
- [ ] API 服務器啟動成功
- [ ] 健康檢查返回 `{"ok":true}`
- [ ] 前端可以訪問
- [ ] 沒有 "Failed to fetch" 錯誤


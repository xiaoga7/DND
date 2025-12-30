# API 連接問題排查

## 問題：前端顯示 "Failed to fetch

## 可能原因

1. **Docker Desktop 未運行**（最可能）
   - API 需要連接到 PostgreSQL 資料庫
   - 如果 Docker 未運行，資料庫無法連接，API 會啟動失敗

2. **資料庫未遷移**
   - 即使 Docker 運行，如果沒有運行 migration，資料庫表不存在

3. **API 服務未正常啟動**
   - 檢查終端是否有錯誤訊息

## 解決步驟

### 1. 啟動 Docker Desktop
- 打開 Docker Desktop 應用程序
- 等待完全啟動（狀態顯示 "Running"）

### 2. 啟動 Docker 服務
```powershell
docker-compose up -d
```

### 3. 設置資料庫
```powershell
cd apps/api
pnpm db:migrate
pnpm db:seed
cd ../..
```

### 4. 重新啟動開發服務器
```powershell
# 停止當前的 pnpm dev（Ctrl+C）
# 然後重新啟動
pnpm dev
```

### 5. 驗證 API 服務
在瀏覽器或 PowerShell 中訪問：
```
http://localhost:3000/health
```

應該返回：`{"ok":true}`

## 快速檢查命令

```powershell
# 檢查 Docker 是否運行
docker ps

# 檢查 API 是否響應
Invoke-WebRequest -Uri "http://localhost:3000/health" -UseBasicParsing

# 檢查端口占用
netstat -ano | findstr ":3000"
```


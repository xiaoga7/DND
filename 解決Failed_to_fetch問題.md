# 解決 "Failed to fetch" 問題

## 問題診斷

"Failed to fetch" 錯誤通常表示前端無法連接到後端 API 服務器。

## 快速檢查清單

### 1. 確認 Docker 服務運行中

```powershell
docker-compose ps
```

應該看到：
- `dnd-postgres` - 狀態為 `Up` 和 `healthy`
- `dnd-redis` - 狀態為 `Up` 和 `healthy`

如果沒有運行，執行：
```powershell
docker-compose up -d
```

### 2. 確認 API 服務器正在運行

檢查端口 3000 是否被占用：

```powershell
# 方法一：使用 netstat
netstat -ano | findstr :3000

# 方法二：使用 PowerShell
Get-NetTCPConnection -LocalPort 3000 -ErrorAction SilentlyContinue
```

如果沒有輸出，表示 API 服務器沒有運行。

### 3. 啟動 API 服務器

**方法一：從根目錄啟動（推薦）**

```powershell
# 這會同時啟動前端和後端
pnpm dev
```

**方法二：只啟動 API**

```powershell
cd apps/api
pnpm dev
```

預期輸出應該包含：
```
🚀 Server listening on http://0.0.0.0:3000
```

### 4. 測試 API 連接

在另一個終端窗口測試：

```powershell
# 使用 PowerShell 的 Invoke-WebRequest
Invoke-WebRequest -Uri http://localhost:3000/health

# 或使用 curl（如果已安裝）
curl http://localhost:3000/health
```

預期回應：
```json
{"ok":true}
```

### 5. 檢查環境變數

確認 `apps/api/.env` 文件存在且包含：

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/dnd?schema=public"
PORT=3000
HOST=0.0.0.0
```

### 6. 檢查前端配置

確認前端嘗試連接的 API URL：

- 默認：`http://localhost:3000`
- 可以在 `apps/web/.env` 中設置 `VITE_API_URL` 來覆蓋

## 常見問題和解決方案

### 問題 1: API 服務器啟動失敗

**錯誤訊息：**
```
Error [ERR_MODULE_NOT_FOUND]: Cannot find package '@fastify/multipart'
```

**解決方案：**
```powershell
cd apps/api
pnpm add @fastify/multipart
```

### 問題 2: 資料庫連接失敗

**錯誤訊息：**
```
Can't reach database server
```

**解決方案：**
1. 確認 Docker 服務運行：`docker-compose ps`
2. 檢查 `.env` 中的 `DATABASE_URL` 是否正確
3. 重啟 Docker 服務：`docker-compose restart`

### 問題 3: 端口被占用

**錯誤訊息：**
```
Error: listen EADDRINUSE: address already in use :::3000
```

**解決方案：**

**選項 A：停止占用端口的進程**
```powershell
# 找到占用端口的進程 ID
netstat -ano | findstr :3000

# 終止進程（替換 <PID> 為實際的進程 ID）
taskkill /PID <PID> /F
```

**選項 B：更改 API 端口**

編輯 `apps/api/.env`：
```env
PORT=3001
```

然後編輯 `apps/web/src/services/api.ts` 或創建 `apps/web/.env`：
```env
VITE_API_URL=http://localhost:3001
```

### 問題 4: CORS 錯誤

如果瀏覽器控制台顯示 CORS 錯誤，檢查 `apps/api/src/index.ts` 中的 CORS 配置：

```typescript
fastify.register(cors, {
  origin: true,  // 允許所有來源
  methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type'],
});
```

### 問題 5: 前端端口配置

確認 `apps/web/vite.config.ts` 中的端口配置：

```typescript
server: {
  port: 55173,  // 或你使用的端口
  host: '127.0.0.1',
  strictPort: true,
}
```

## 完整啟動流程

1. **啟動 Docker 服務**
   ```powershell
   docker-compose up -d
   ```

2. **確認資料庫遷移**
   ```powershell
   cd apps/api
   pnpm db:migrate
   ```

3. **啟動開發服務器**
   ```powershell
   # 從根目錄
   pnpm dev
   ```

4. **驗證服務運行**
   - 前端：http://localhost:55173（或配置的端口）
   - 後端：http://localhost:3000/health

## 調試技巧

### 查看 API 服務器日誌

如果使用 `pnpm dev`，終端會顯示 API 請求日誌。

### 使用瀏覽器開發者工具

1. 打開瀏覽器開發者工具（F12）
2. 切換到 "Network" 標籤
3. 重新載入頁面
4. 查看失敗的請求：
   - 狀態碼
   - 錯誤訊息
   - 請求 URL

### 檢查控制台錯誤

在瀏覽器控制台（Console 標籤）查看：
- JavaScript 錯誤
- 網絡錯誤
- CORS 錯誤

## 驗證步驟

完成以上步驟後，應該能夠：

1. ✅ 訪問 http://localhost:55173（前端）
2. ✅ 看到世界列表頁面
3. ✅ API 請求成功（Network 標籤顯示 200 狀態碼）
4. ✅ 沒有 "Failed to fetch" 錯誤

## 如果問題仍然存在

1. **檢查防火牆設置**
   - 確認本地端口 3000 和 55173 沒有被防火牆阻擋

2. **檢查代理設置**
   - 如果使用代理，確認代理配置正確

3. **重啟所有服務**
   ```powershell
   # 停止所有服務
   docker-compose down
   # 停止開發服務器（Ctrl+C）
   
   # 重新啟動
   docker-compose up -d
   pnpm dev
   ```

4. **檢查依賴**
   ```powershell
   # 重新安裝依賴
   pnpm install
   
   # 重新生成 Prisma Client
   cd apps/api
   pnpm db:generate
   ```


# CRUD 功能驗證指南

## 前置條件

1. 確保 Docker 服務運行：
   ```bash
   docker-compose up -d
   ```

2. 確保資料庫已遷移和 seed：
   ```bash
   cd apps/api
   pnpm db:generate
   pnpm db:migrate
   pnpm db:seed
   ```

3. 設置環境變數（`apps/api/.env`）：
   ```env
   DATABASE_URL="postgresql://postgres:postgres@localhost:5432/dnd?schema=public"
   PORT=3000
   HOST=0.0.0.0
   ```

## 啟動服務

從根目錄啟動所有服務：
```bash
pnpm install  # 如果還沒安裝依賴
pnpm dev
```

這會同時啟動：
- API 服務器：http://localhost:3000
- Web 應用：http://localhost:5173

## 驗證步驟

### 1. 訪問前端應用

打開瀏覽器訪問：http://localhost:5173

應該會自動重定向到 `/worlds` 頁面。

### 2. 查看世界列表

- 應該能看到至少一個 "Demo World"（來自 seed）
- 列表顯示世界名稱、描述、創建日期和會話數量

### 3. 創建新世界

1. 點擊 "Create World" 按鈕
2. 填寫表單：
   - Name: 必填（例如："My New World"）
   - Description: 可選（例如："A test world"）
3. 點擊 "Create"
4. 新世界應該出現在列表中

### 4. 查看世界詳情

1. 點擊任何一個世界卡片
2. 應該跳轉到 `/worlds/:id` 頁面
3. 顯示世界的完整信息：
   - 名稱
   - 描述
   - 創建時間
   - 更新時間
   - 會話數量

### 5. 編輯世界

1. 在世界詳情頁面，點擊 "Edit" 按鈕
2. 修改名稱或描述
3. 點擊 "Update"
4. 應該看到更新後的信息

### 6. 刪除世界

1. 在世界詳情頁面，點擊 "Delete" 按鈕
2. 確認刪除對話框
3. 應該返回世界列表頁面
4. 被刪除的世界不應該再出現在列表中

### 7. 驗證數據持久化

1. 創建一個新世界
2. 刷新瀏覽器頁面（F5 或 Cmd+R）
3. 新創建的世界應該仍然存在
4. 編輯一個世界後刷新，更改應該保持

## API 端點測試（可選）

也可以直接測試 API 端點：

### GET /worlds
```bash
curl http://localhost:3000/worlds
```

### POST /worlds
```bash
curl -X POST http://localhost:3000/worlds \
  -H "Content-Type: application/json" \
  -d '{"name":"Test World","description":"Test description"}'
```

### GET /worlds/:id
```bash
# 替換 <id> 為實際的世界 ID
curl http://localhost:3000/worlds/<id>
```

### PATCH /worlds/:id
```bash
curl -X PATCH http://localhost:3000/worlds/<id> \
  -H "Content-Type: application/json" \
  -d '{"name":"Updated Name"}'
```

### DELETE /worlds/:id
```bash
curl -X DELETE http://localhost:3000/worlds/<id>
```

## 驗證成功標準

✅ 可以在前端創建新世界  
✅ 可以在前端編輯世界  
✅ 可以在前端刪除世界  
✅ 刷新頁面後數據仍然存在（持久化到資料庫）  
✅ 所有操作都有適當的錯誤處理和用戶反饋



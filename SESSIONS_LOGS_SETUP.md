# Sessions 和 Logs 功能設置

## 已完成的功能

### 後端 API
- ✅ `GET /worlds/:id/sessions` - 獲取世界的所有 sessions
- ✅ `POST /worlds/:id/sessions` - 創建 session
- ✅ `GET /sessions/:id` - 獲取單個 session
- ✅ `PATCH /sessions/:id` - 更新 session
- ✅ `DELETE /sessions/:id` - 刪除 session
- ✅ `GET /sessions/:id/logs` - 獲取 session 的 logs
- ✅ `POST /sessions/:id/logs` - 創建 log

### 資料庫更新
- ✅ SessionLog 添加了 `type` enum（narrative, combat, exploration, dialogue, ruling, loot, clue）
- ✅ SessionLog 添加了 `pinned` boolean 字段

### 前端頁面
- ✅ 世界詳情頁添加了 session 列表
- ✅ Session 詳情頁顯示 log timeline
- ✅ Session 詳情頁可以新增 log

## 設置步驟

### 1. 運行資料庫遷移

```powershell
cd apps/api
pnpm db:migrate
```

這會更新資料庫 schema，添加新的 enum 和字段。

### 2. 重新構建 shared package（已完成）

```powershell
pnpm --filter @dnd/shared build
```

### 3. 重啟開發服務器

```powershell
# 停止當前的 pnpm dev（Ctrl+C）
# 然後重新啟動
pnpm dev
```

## 功能說明

### Session Log Types
- **narrative** - 敘述性內容
- **combat** - 戰鬥相關
- **exploration** - 探索相關
- **dialogue** - 對話
- **ruling** - 規則判定
- **loot** - 戰利品
- **clue** - 線索

### Log 排序規則
1. Pinned logs 優先顯示
2. 然後按創建時間升序排列（最早的在最上面）

### 使用流程
1. 在世界詳情頁創建 session
2. 點擊 session 進入詳情頁
3. 在 session 詳情頁添加 log entries
4. Logs 會按時間順序顯示在 timeline 中

## 驗證

1. 訪問世界詳情頁，應該能看到 "Sessions" 區塊
2. 創建一個新的 session
3. 點擊 session 進入詳情頁
4. 添加幾個不同類型的 log
5. 驗證 logs 按時間排序顯示
6. 測試 pinned log 功能


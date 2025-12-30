# 修復 Prisma 遷移鎖定問題

## 問題
`prisma migrate dev` 失敗，錯誤：`Timed out trying to acquire a postgres advisory lock`

## 原因
有其他進程（通常是正在運行的 API 服務）正在使用數據庫連接，導致 Prisma 無法獲取鎖定。

## 解決方案

### 方法 1：停止所有服務後遷移（推薦）

1. **停止所有開發服務**
   ```bash
   # 在運行 pnpm dev 的終端按 Ctrl+C
   ```

2. **等待 5-10 秒**讓數據庫連接完全關閉

3. **運行遷移**
   ```bash
   cd apps/api
   pnpm db:migrate
   # 輸入遷移名稱：init
   ```

4. **運行種子數據**
   ```bash
   pnpm db:seed
   ```

5. **重新生成 Prisma Client**
   ```bash
   pnpm prisma generate
   ```

6. **重啟服務**
   ```bash
   cd ../..
   pnpm dev
   ```

### 方法 2：重啟數據庫容器

如果方法 1 仍然失敗，可以重啟數據庫容器：

```bash
docker restart dnd-postgres
# 等待容器重啟完成（約 10 秒）
cd apps/api
pnpm db:migrate
```

## 已執行的修復
- ✅ 已釋放所有數據庫 advisory locks
- ✅ 已終止非活躍的數據庫連接

## 驗證
遷移成功後，應該能看到：
- 所有表已創建（worlds, sessions, session_logs, pcs, session_participants, character_change_logs 等）
- 種子數據已插入（1 個 demo world 和 1 個 demo session）


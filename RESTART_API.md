# 重啟 API 服務以修復 Session 頁面錯誤

## 問題
Session 頁面顯示 "Failed to fetch session"，因為 Prisma Client 需要重新生成以識別新創建的表。

## 解決步驟

### 1. 停止當前的開發服務器
在運行 `pnpm dev` 的終端中按 `Ctrl+C` 停止服務

### 2. 重新生成 Prisma Client
```bash
cd apps/api
pnpm prisma generate
```

### 3. 重新啟動開發服務器
```bash
# 在項目根目錄
pnpm dev
```

## 驗證
重啟後，訪問 session 頁面應該可以正常顯示，不再出現 "Failed to fetch session" 錯誤。

## 已完成的修復
- ✅ 創建了 `session_participants` 表
- ✅ 創建了 `character_change_logs` 表  
- ✅ 修正了列名以匹配 Prisma schema
- ⏳ 等待重啟服務以重新生成 Prisma Client


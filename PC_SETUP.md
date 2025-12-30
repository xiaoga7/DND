# PC 管理功能設置

## 已完成的功能

### 5e D&D 基礎選項
- ✅ Abilities（六維屬性）
- ✅ Skills（技能列表）
- ✅ Classes（職業：戰士、盜賊、法師、牧師等）
- ✅ Races（種族：人類、精靈、矮人等）
- ✅ Proficiency Bonus 計算函數

### 後端 API
- ✅ `GET /worlds/:id/pcs` - 獲取世界的所有 PCs
- ✅ `POST /worlds/:id/pcs` - 創建 PC
- ✅ `GET /pcs/:id` - 獲取單個 PC
- ✅ `PATCH /pcs/:id` - 更新 PC

### PC Schema
- ✅ name, race, class, level
- ✅ abilities（六維：str, dex, con, int, wis, cha）
- ✅ profBonus（可由 level 推導）
- ✅ hpCurrent, hpMax, ac, speed
- ✅ skillsProficient, savesProficient
- ✅ inventory
- ✅ notes

### 前端頁面
- ✅ `/worlds/:id/pcs` - PC 列表頁面
- ✅ `/pcs/:id` - 角色卡頁面（可快速調整 HP/AC/備註）
- ✅ 世界詳情頁添加了 PC 預覽

## 設置步驟

### 1. 運行資料庫遷移

```powershell
cd apps/api
pnpm db:migrate
```

這會更新資料庫 schema，添加 PC 的完整字段。

### 2. 重新構建 shared package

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

### 快速調整功能
在角色卡頁面可以：
- **HP 調整**：使用 +/- 按鈕或直接輸入數值
- **AC 調整**：直接修改 AC 值
- **備註**：直接在 notes 區域編輯，失焦時自動保存

### 屬性修正值
屬性修正值自動計算：`Math.floor((score - 10) / 2)`

### Proficiency Bonus
根據等級自動計算：
- Level 1-4: +2
- Level 5-8: +3
- Level 9-12: +4
- Level 13-16: +5
- Level 17-20: +6

## 驗證

1. 訪問世界詳情頁，應該能看到 "Characters" 區塊
2. 點擊 "View All Characters" 進入 PC 列表
3. 創建一個新的角色
4. 點擊角色進入角色卡頁面
5. 測試快速調整 HP/AC/備註功能
6. 驗證所有數據正確保存


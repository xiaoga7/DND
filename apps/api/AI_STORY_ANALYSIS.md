# AI 故事分析功能

## 概述

此功能使用 Google Gemini AI 來分析故事內容，並自動創建相關的 D&D 遊戲元素，包括：
- 地圖 (Maps)
- 派系 (Factions)
- NPC
- 怪物 (Monsters)
- 物品 (Items)
- 地點 (Locations)
- 派系關係 (Faction Relations)

## 設置

### 1. 獲取 Gemini API Key

1. 前往 [Google AI Studio](https://makersuite.google.com/app/apikey)
2. 創建或選擇一個 API Key
3. 複製 API Key

### 2. 配置環境變數

在 `apps/api/.env` 文件中添加：

```env
GEMINI_API_KEY=your_gemini_api_key_here
```

### 3. 安裝依賴

```bash
cd apps/api
pnpm install
```

這會自動安裝 `@google/generative-ai` 套件。

## API 端點

### POST `/worlds/:id/analyze-story`

分析故事內容並自動創建遊戲元素。

**請求體：**
```json
{
  "storyContent": "你的故事內容..."
}
```

**回應：**
```json
{
  "message": "Story analyzed and entities created successfully",
  "created": {
    "maps": ["map-id-1", "map-id-2"],
    "factions": ["faction-id-1"],
    "npcs": ["npc-id-1", "npc-id-2"],
    "monsters": ["monster-id-1"],
    "items": ["item-id-1"],
    "locations": ["location-id-1"],
    "factionRelations": ["relation-id-1"]
  },
  "summary": {
    "maps": 2,
    "factions": 1,
    "npcs": 2,
    "monsters": 1,
    "items": 1,
    "locations": 1,
    "factionRelations": 1
  }
}
```

## 使用範例

### cURL

```bash
curl -X POST http://localhost:3001/worlds/{world-id}/analyze-story \
  -H "Content-Type: application/json" \
  -d '{
    "storyContent": "在遙遠的艾爾達王國，有一個古老的龍族派系統治著北方山脈。他們與人類王國保持著緊張的貿易關係。一位名叫艾莉亞的年輕法師發現了一把傳奇的魔法劍，這把劍曾經屬於已故的龍族領主。"
  }'
```

### JavaScript/TypeScript

```typescript
import { api } from './services/api';

const result = await api.analyzeStory(worldId, `
  在遙遠的艾爾達王國，有一個古老的龍族派系統治著北方山脈。
  他們與人類王國保持著緊張的貿易關係。
  一位名叫艾莉亞的年輕法師發現了一把傳奇的魔法劍。
`);

console.log(`創建了 ${result.summary.maps} 張地圖`);
console.log(`創建了 ${result.summary.npcs} 個 NPC`);
```

## 功能特點

1. **智能提取**：AI 會自動從故事中識別和提取相關實體
2. **關係建立**：自動建立派系之間的關係
3. **階層結構**：支持派系的父子關係
4. **地點關聯**：自動將地點關聯到地圖和 NPC
5. **錯誤處理**：如果 AI 服務不可用，會返回友好的錯誤訊息

## 注意事項

- 確保 `GEMINI_API_KEY` 已正確設置
- 故事內容應該盡可能詳細，以便 AI 提取更多信息
- 創建的元素可能需要手動調整和完善
- API 調用可能需要幾秒鐘時間，請耐心等待

## 故障排除

### 錯誤：AI service not available

確保 `GEMINI_API_KEY` 已在 `.env` 文件中設置，並且已重新啟動服務器。

### 錯誤：Failed to analyze story

- 檢查 API Key 是否有效
- 檢查網絡連接
- 查看服務器日誌以獲取詳細錯誤信息

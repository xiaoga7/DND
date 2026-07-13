import { GoogleGenerativeAI } from '@google/generative-ai';

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

if (!GEMINI_API_KEY) {
  console.warn('⚠️  GEMINI_API_KEY not set. AI features will be disabled.');
}

const genAI = GEMINI_API_KEY ? new GoogleGenerativeAI(GEMINI_API_KEY) : null;

export interface StoryAnalysisResult {
  maps: Array<{
    name: string;
    description?: string;
    imageUrl?: string;
  }>;
  factions: Array<{
    name: string;
    description?: string;
    parentFactionId?: string;
  }>;
  npcs: Array<{
    name: string;
    alias?: string;
    description?: string;
    appearance?: string;
    personality?: string;
    motive?: string;
    secret?: string;
  }>;
  monsters: Array<{
    name: string;
    description?: string;
    type?: string;
    challengeRating?: string;
  }>;
  items: Array<{
    name: string;
    description?: string;
    type?: string;
    rarity?: string;
    value?: number;
  }>;
  locations: Array<{
    name: string;
    description?: string;
    type: string;
    mapName?: string;
    npcName?: string;
  }>;
  factionRelations: Array<{
    fromFaction: string;
    toFaction: string;
    relationType: string;
    strength: number;
    note?: string;
  }>;
}

function extractFirstJsonObject(text: string): string | null {
  // Best-effort: find first balanced {...} block in the text.
  const start = text.indexOf('{');
  if (start === -1) return null;

  let depth = 0;
  let inString = false;
  let escape = false;

  for (let i = start; i < text.length; i++) {
    const ch = text[i];

    if (inString) {
      if (escape) {
        escape = false;
        continue;
      }
      if (ch === '\\') {
        escape = true;
        continue;
      }
      if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
      continue;
    }

    if (ch === '{') depth++;
    if (ch === '}') depth--;

    if (depth === 0) {
      return text.slice(start, i + 1);
    }
  }

  return null;
}

function parseGeminiJson(text: string): StoryAnalysisResult {
  // Remove markdown code fences if present
  let jsonText = text.trim();
  jsonText = jsonText.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();

  // 1) Try direct parse
  try {
    return JSON.parse(jsonText) as StoryAnalysisResult;
  } catch {
    // fall through
  }

  // 2) Try extracting first JSON object
  const extracted = extractFirstJsonObject(jsonText);
  if (extracted) {
    return JSON.parse(extracted) as StoryAnalysisResult;
  }

  // 3) Give up with a short snippet for debugging
  const snippet = jsonText.slice(0, 500);
  throw new Error(`Gemini returned non-JSON text. Snippet: ${snippet}`);
}

export async function analyzeStory(storyContent: string, existingContext: string[] = []): Promise<StoryAnalysisResult> {
  if (!genAI) {
    throw new Error('Gemini API key not configured');
  }

  const model = genAI.getGenerativeModel({
    model: 'gemini-1.5-flash',
    // Strongly encourage valid JSON output
    generationConfig: {
      responseMimeType: 'application/json',
      temperature: 0.2,
    },
  });

  const contextPrompt = existingContext.length > 0
    ? `\n以下是此世界中已經存在的實體名稱（請避免重複或引起衝突，如果故事中提到的名稱與此列表相似，請審慎判斷是否為同一實體）：\n${existingContext.join(', ')}\n`
    : '';

  const prompt = `你是一個專業的 D&D 世界構建助手。請分析以下故事內容，並提取出所有相關的遊戲元素。${contextPrompt}

故事內容：
${storyContent}

請以 JSON 格式返回以下結構的資料，只返回 JSON，不要其他文字：

{
  "maps": [
    {
      "name": "地圖名稱",
      "description": "地圖描述（可選）",
      "imageUrl": "圖片 URL（可選）"
    }
  ],
  "factions": [
    {
      "name": "派系名稱",
      "description": "派系描述（可選）",
      "parentFactionId": "父派系名稱（可選，用於建立階層關係）"
    }
  ],
  "npcs": [
    {
      "name": "NPC 名稱",
      "alias": "別名（可選）",
      "description": "描述（可選）",
      "appearance": "外觀描述（可選）",
      "personality": "性格描述（可選）",
      "motive": "動機（可選）",
      "secret": "秘密（可選）"
    }
  ],
  "monsters": [
    {
      "name": "怪物名稱",
      "description": "描述（可選）",
      "type": "類型（如：Beast, Undead, Dragon 等，可選）",
      "challengeRating": "挑戰等級（如：1/4, 1, 5 等，可選）"
    }
  ],
  "items": [
    {
      "name": "物品名稱",
      "description": "描述（可選）",
      "type": "類型（如：Weapon, Armor, Potion 等，可選）",
      "rarity": "稀有度（如：Common, Rare, Legendary 等，可選）",
      "value": 數值（金幣價值，可選）
    }
  ],
  "locations": [
    {
      "name": "地點名稱",
      "description": "描述（可選）",
      "type": "類型（必須，從以下選項：general_building, functional_building, shop, tavern, inn, temple, guild, residence, dungeon, landmark, other）",
      "mapName": "所屬地圖名稱（可選）",
      "npcName": "關聯 NPC 名稱（可選）"
    }
  ],
  "factionRelations": [
    {
      "fromFaction": "來源派系名稱",
      "toFaction": "目標派系名稱",
      "relationType": "關係類型（如：ally, enemy, neutral, trade_partner 等）",
      "strength": 關係強度（1-10 的數字）,
      "note": "備註（可選）"
    }
  ]
}

請仔細分析故事，提取所有相關元素。如果某個類別沒有相關內容，請返回空陣列 []。`;

  try {
    const result = await model.generateContent(prompt);
    const response = await result.response;
    const text = response.text();
    const analysisResult = parseGeminiJson(text);

    // 驗證和清理結果
    return {
      maps: analysisResult.maps || [],
      factions: analysisResult.factions || [],
      npcs: analysisResult.npcs || [],
      monsters: analysisResult.monsters || [],
      items: analysisResult.items || [],
      locations: analysisResult.locations || [],
      factionRelations: analysisResult.factionRelations || [],
    };
  } catch (error) {
    console.error('Error analyzing story with Gemini:', error);
    throw new Error(`Failed to analyze story: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

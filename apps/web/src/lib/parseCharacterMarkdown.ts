/**
 * 將 Markdown 文字解析為角色欄位（單次貼上匯入）。
 * 支援：# 角色名稱、鍵值行、## 區塊下列表或表格。
 */

export type ParsedCharacterFromMd = {
  name?: string;
  race?: string | null;
  class?: string | null;
  background?: string | null;
  backgroundFeature?: string | null;
  level?: number;
  str?: number;
  dex?: number;
  con?: number;
  int?: number;
  wis?: number;
  cha?: number;
  hpCurrent?: number;
  hpMax?: number;
  ac?: number;
  speed?: number;
  skillsProficient?: string[];
  savesProficient?: string[];
  inventory?: string[];
  raceTraits?: string[];
  classTraits?: string[];
  backgroundTraits?: string[];
  personalityTraits?: string[];
  ideals?: string | null;
  bonds?: string | null;
  flaws?: string | null;
  appearanceTraits?: string[];
  notes?: string | null;
};

type RaceEntry = { key: string; name: string };
type ClassEntry = { key: string; name: string };

function parseIntSafe(s: string): number | undefined {
  const n = parseInt(String(s).replace(/[^\d-]/g, ''), 10);
  return Number.isFinite(n) ? n : undefined;
}

function resolveRace(value: string, races: readonly RaceEntry[]): string | null {
  const v = value.trim();
  if (!v) return null;
  const byKey = races.find((r) => r.key.toLowerCase() === v.toLowerCase());
  if (byKey) return byKey.key;
  const byName = races.find((r) => r.name === v || r.name.toLowerCase() === v.toLowerCase());
  if (byName) return byName.key;
  return v;
}

function resolveClass(value: string, classes: readonly ClassEntry[]): string | null {
  const v = value.trim();
  if (!v) return null;
  const byKey = classes.find((c) => c.key.toLowerCase() === v.toLowerCase());
  if (byKey) return byKey.key;
  const byName = classes.find((c) => c.name === v || c.name.toLowerCase() === v.toLowerCase());
  if (byName) return byName.key;
  return v;
}

const KV_KEYS: Record<string, keyof ParsedCharacterFromMd> = {
  名稱: 'name',
  名字: 'name',
  name: 'name',
  種族: 'race',
  race: 'race',
  職業: 'class',
  class: 'class',
  等級: 'level',
  level: 'level',
  背景: 'background',
  background: 'background',
  背景特性: 'backgroundFeature',
  backgroundfeature: 'backgroundFeature',
  理想: 'ideals',
  ideals: 'ideals',
  牽絆: 'bonds',
  bonds: 'bonds',
  缺點: 'flaws',
  flaws: 'flaws',
  str: 'str',
  dex: 'dex',
  con: 'con',
  int: 'int',
  wis: 'wis',
  cha: 'cha',
  力量: 'str',
  敏捷: 'dex',
  體質: 'con',
  智力: 'int',
  感知: 'wis',
  魅力: 'cha',
  hp: 'hpCurrent',
  hp目前: 'hpCurrent',
  hpcurrent: 'hpCurrent',
  目前hp: 'hpCurrent',
  hp上限: 'hpMax',
  hpmax: 'hpMax',
  最大hp: 'hpMax',
  ac: 'ac',
  護甲: 'ac',
  速度: 'speed',
  speed: 'speed',
  移動: 'speed',
};

type SectionKind =
  | 'abilities'
  | 'combat'
  | 'basics'
  | 'skills'
  | 'saves'
  | 'inventory'
  | 'raceTraits'
  | 'classTraits'
  | 'backgroundTraits'
  | 'backgroundFeatureBlock'
  | 'personality'
  | 'appearance'
  | 'notes'
  | 'ignore';

function sectionKind(heading: string): SectionKind {
  const h = heading.trim().toLowerCase().replace(/\s/g, '');
  const map: Record<string, SectionKind> = {
    屬性: 'abilities',
    abilities: 'abilities',
    abilityscores: 'abilities',
    能力值: 'abilities',
    戰鬥: 'combat',
    combat: 'combat',
    基本: 'basics',
    基本資料: 'basics',
    basics: 'basics',
    技能熟練: 'skills',
    技能: 'skills',
    skills: 'skills',
    豁免熟練: 'saves',
    豁免: 'saves',
    saves: 'saves',
    裝備: 'inventory',
    物品欄: 'inventory',
    inventory: 'inventory',
    items: 'inventory',
    種族特性: 'raceTraits',
    racetraits: 'raceTraits',
    職業特性: 'classTraits',
    classtraits: 'classTraits',
    背景相關特性: 'backgroundTraits',
    背景特性列表: 'backgroundTraits',
    backgroundtraits: 'backgroundTraits',
    背景特性: 'backgroundFeatureBlock',
    backgroundfeature: 'backgroundFeatureBlock',
    性格特徵: 'personality',
    personality: 'personality',
    外觀特徵: 'appearance',
    appearance: 'appearance',
    備註: 'notes',
    notes: 'notes',
    說明: 'notes',
  };
  return map[h] ?? 'ignore';
}

function matchKv(line: string): { key: string; value: string } | null {
  const m = line.match(/^\s*([^:#：\s][^:#：]*?)\s*[:：]\s*(.+)$/);
  if (!m) return null;
  return { key: m[1].trim(), value: m[2].trim() };
}

function applyKvToOutput(
  kv: { key: string; value: string },
  out: ParsedCharacterFromMd,
  races: readonly RaceEntry[],
  classes: readonly ClassEntry[]
): void {
  const kRaw = kv.key.trim();
  const k = kRaw.toLowerCase().replace(/\s/g, '');
  if (kRaw === '種族' || k === 'race') {
    out.race = resolveRace(kv.value, races);
    return;
  }
  if (kRaw === '職業' || k === 'class') {
    out.class = resolveClass(kv.value, classes);
    return;
  }
  const field = KV_KEYS[k] ?? KV_KEYS[kRaw];
  if (!field || field === 'race' || field === 'class') return;
  if (field === 'level') {
    const n = parseIntSafe(kv.value);
    if (n !== undefined) out.level = Math.min(20, Math.max(1, n));
    return;
  }
  if (
    field === 'str' ||
    field === 'dex' ||
    field === 'con' ||
    field === 'int' ||
    field === 'wis' ||
    field === 'cha' ||
    field === 'hpCurrent' ||
    field === 'hpMax' ||
    field === 'ac' ||
    field === 'speed'
  ) {
    const n = parseIntSafe(kv.value);
    if (n !== undefined) (out as Record<string, unknown>)[field] = n;
    return;
  }
  (out as Record<string, unknown>)[field] = kv.value;
}

function parseAbilityTable(lineRows: string[], out: ParsedCharacterFromMd): void {
  for (let i = 0; i < lineRows.length - 1; i++) {
    const header = lineRows[i];
    if (!header.includes('|')) continue;
    const sep = lineRows[i + 1];
    if (!sep || !/^\s*\|?[\s:-|]+\|?\s*$/.test(sep)) continue;
    const hCells = header
      .split('|')
      .map((c) => c.trim().toLowerCase())
      .filter(Boolean);
    const dataRow = lineRows[i + 2];
    if (!dataRow || !dataRow.includes('|')) continue;
    const dCells = dataRow.split('|').map((c) => c.trim());
    const map: Record<string, keyof ParsedCharacterFromMd> = {
      str: 'str',
      dex: 'dex',
      con: 'con',
      int: 'int',
      wis: 'wis',
      cha: 'cha',
      力量: 'str',
      敏捷: 'dex',
      體質: 'con',
      智力: 'int',
      感知: 'wis',
      魅力: 'cha',
    };
    for (let j = 0; j < hCells.length; j++) {
      const h = hCells[j];
      const field = map[h];
      if (!field) continue;
      const num = parseIntSafe(dCells[j + 1] ?? dCells[j] ?? '');
      if (num !== undefined) out[field] = num as never;
    }
    break;
  }
}

function collectListLines(body: string): string[] {
  const items: string[] = [];
  for (const line of body.split('\n')) {
    const t = line.trim();
    const li = t.match(/^[-*+]\s+(.+)$/);
    if (li) {
      items.push(li[1].trim());
      continue;
    }
    const numLi = t.match(/^\d+\.\s+(.+)$/);
    if (numLi) items.push(numLi[1].trim());
  }
  return items;
}

function collectParagraph(body: string): string {
  return body
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.match(/^[-*+]\s/) && !l.match(/^\d+\.\s/))
    .join('\n')
    .trim();
}

function applySectionBody(
  kind: SectionKind,
  body: string,
  out: ParsedCharacterFromMd,
  races: readonly RaceEntry[],
  classes: readonly ClassEntry[]
): void {
  const lines = body.split('\n');
  if (kind === 'abilities') {
    parseAbilityTable(lines, out);
    for (const line of lines) {
      const kv = matchKv(line);
      if (kv) applyKvToOutput(kv, out, races, classes);
    }
  } else if (kind === 'combat' || kind === 'basics') {
    for (const line of lines) {
      const kv = matchKv(line);
      if (kv) applyKvToOutput(kv, out, races, classes);
    }
  } else if (kind === 'skills') {
    const items = collectListLines(body);
    if (items.length) out.skillsProficient = items;
  } else if (kind === 'saves') {
    const items = collectListLines(body);
    if (items.length) out.savesProficient = items;
  } else if (kind === 'inventory') {
    const items = collectListLines(body);
    if (items.length) out.inventory = items;
  } else if (kind === 'raceTraits') {
    const items = collectListLines(body);
    if (items.length) out.raceTraits = items;
  } else if (kind === 'classTraits') {
    const items = collectListLines(body);
    if (items.length) out.classTraits = items;
  } else if (kind === 'backgroundTraits') {
    const items = collectListLines(body);
    if (items.length) out.backgroundTraits = items;
  } else if (kind === 'backgroundFeatureBlock') {
    const items = collectListLines(body);
    if (items.length) {
      out.backgroundTraits = items;
    } else {
      const para = collectParagraph(body);
      if (para) out.backgroundFeature = para;
    }
  } else if (kind === 'personality') {
    const items = collectListLines(body);
    if (items.length) out.personalityTraits = items;
  } else if (kind === 'appearance') {
    const items = collectListLines(body);
    if (items.length) out.appearanceTraits = items;
  } else if (kind === 'notes') {
    const text = body.trim();
    if (text) out.notes = text;
  }
}

export function parseCharacterMarkdown(
  md: string,
  races: readonly RaceEntry[],
  classes: readonly ClassEntry[]
): ParsedCharacterFromMd {
  const out: ParsedCharacterFromMd = {};
  const lines = md.replace(/\r\n/g, '\n').split('\n');

  let currentKind: SectionKind | null = null;
  let sectionLines: string[] = [];

  const flush = () => {
    if (currentKind && currentKind !== 'ignore' && sectionLines.length) {
      applySectionBody(currentKind, sectionLines.join('\n'), out, races, classes);
    }
    sectionLines = [];
    currentKind = null;
  };

  for (const raw of lines) {
    const hMatch = raw.match(/^(#{1,6})\s+(.+)$/);
    if (hMatch) {
      const level = hMatch[1].length;
      const title = hMatch[2].trim();
      if (level === 1 && !out.name) {
        out.name = title;
      }
      if (level >= 2) {
        flush();
        currentKind = sectionKind(title);
      }
      continue;
    }

    if (currentKind && currentKind !== 'ignore') {
      sectionLines.push(raw);
      continue;
    }

    const kv = matchKv(raw);
    if (kv) {
      applyKvToOutput(kv, out, races, classes);
    }
  }
  flush();

  parseAbilityTable(lines, out);

  return out;
}

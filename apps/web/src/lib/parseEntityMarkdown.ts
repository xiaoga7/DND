/**
 * 將 Markdown 解析為派系／地圖／NPC／怪物／物品／地點建立欄位（列表頁一次貼上匯入）。
 */
import type {
  CreateFactionSchema,
  CreateItemSchema,
  CreateLocationSchema,
  CreateMapSchema,
  CreateMonsterSchema,
  CreateNPCSchema,
  LocationTypeSchema,
} from '@dnd/shared';
import {
  bulletsToIndexRecord,
  collectListLines,
  collectParagraph,
  matchKv,
  normKey,
  parseBooleanFlexible,
  parseFloatSafe,
  parseIntSafe,
  parseKvFromText,
  splitMarkdownSections,
} from './mdParseUtils';

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function asUuid(s: string | undefined): string | undefined {
  if (!s?.trim()) return undefined;
  const t = s.trim();
  return UUID_RE.test(t) ? t : undefined;
}

function cleanUrl(s: string | undefined): string | undefined {
  const t = s?.trim();
  if (!t) return undefined;
  try {
    // eslint-disable-next-line no-new
    new URL(t);
    return t;
  } catch {
    return undefined;
  }
}

function resolveIdByName(
  items: { id: string; name: string }[] | undefined,
  name: string | undefined,
): string | undefined {
  if (!name?.trim() || !items?.length) return undefined;
  const t = name.trim();
  const exact = items.find((x) => x.name === t);
  if (exact) return exact.id;
  const ci = items.find((x) => x.name.toLowerCase() === t.toLowerCase());
  return ci?.id;
}

function sectionByPredicate(
  sections: { title: string; body: string }[],
  pred: (normTitle: string) => boolean,
): string | undefined {
  for (const s of sections) {
    if (pred(normKey(s.title))) return s.body.trim();
  }
  return undefined;
}

export type EntityParseContext = {
  factions?: { id: string; name: string }[];
  maps?: { id: string; name: string }[];
  npcs?: { id: string; name: string; alias?: string | null }[];
};

const LOCATION_TYPES: LocationTypeSchema[] = [
  'general_building',
  'functional_building',
  'shop',
  'tavern',
  'inn',
  'temple',
  'guild',
  'residence',
  'dungeon',
  'landmark',
  'other',
];

const LOCATION_TYPE_ALIASES: Record<string, LocationTypeSchema> = {
  general_building: 'general_building',
  functional_building: 'functional_building',
  shop: 'shop',
  tavern: 'tavern',
  inn: 'inn',
  temple: 'temple',
  guild: 'guild',
  residence: 'residence',
  dungeon: 'dungeon',
  landmark: 'landmark',
  other: 'other',
  一般建築: 'general_building',
  功能建築: 'functional_building',
  商店: 'shop',
  酒館: 'tavern',
  旅店: 'inn',
  神殿: 'temple',
  公會: 'guild',
  住宅: 'residence',
  地牢: 'dungeon',
  地標: 'landmark',
  其他: 'other',
};

function parseLocationType(raw: string | undefined): LocationTypeSchema | undefined {
  if (!raw?.trim()) return undefined;
  const t = raw.trim();
  if ((LOCATION_TYPES as string[]).includes(t)) return t as LocationTypeSchema;
  const byAlias = LOCATION_TYPE_ALIASES[t] || LOCATION_TYPE_ALIASES[normKey(t)];
  return byAlias;
}

function resolveNpcId(
  items: { id: string; name: string; alias?: string | null }[] | undefined,
  name: string | undefined,
): string | undefined {
  if (!name?.trim() || !items?.length) return undefined;
  const t = name.trim();
  const exact = items.find((x) => x.name === t || x.alias === t);
  if (exact) return exact.id;
  const ci = items.find(
    (x) =>
      x.name.toLowerCase() === t.toLowerCase() ||
      (x.alias && x.alias.toLowerCase() === t.toLowerCase()),
  );
  return ci?.id;
}

/**
 * 以 `## 標題` 分段；若無 ## 則視為單筆（可含 `# 標題`）。
 * 批量段內請用鍵值列（如「描述:」），勿再嵌套 ##。
 */
function splitBulkEntries(md: string): { title: string; body: string }[] {
  const normalized = md.replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];

  const h2Pattern = /^##\s+(.+)$/gm;
  const matches = [...normalized.matchAll(h2Pattern)];
  if (matches.length > 0) {
    const out: { title: string; body: string }[] = [];
    for (let i = 0; i < matches.length; i++) {
      const title = matches[i][1].trim();
      const start = (matches[i].index ?? 0) + matches[i][0].length;
      const end =
        i + 1 < matches.length
          ? (matches[i + 1].index ?? normalized.length)
          : normalized.length;
      const body = normalized.slice(start, end).trim();
      if (title) out.push({ title, body });
    }
    return out;
  }

  const h1Match = normalized.match(/^#\s+(.+)$/m);
  if (h1Match) {
    return [{ title: h1Match[1].trim(), body: normalized }];
  }

  return [{ title: '', body: normalized }];
}

function readKvMap(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  parseKvFromText(text, out);
  return out;
}

function mergeDescription(
  rootKv: Record<string, string>,
  sectionBody: string | undefined,
): string | undefined {
  const short =
    rootKv[normKey('描述')] ||
    rootKv['description'] ||
    rootKv[normKey('說明')];
  const long = sectionBody ? collectParagraph(sectionBody) : '';
  if (long) return long;
  if (short) return short;
  return undefined;
}

/** 派系 */
export function parseFactionMarkdown(
  md: string,
  ctx?: EntityParseContext,
): Partial<CreateFactionSchema> & { name?: string } {
  const { h1Title, rootBody, sections } = splitMarkdownSections(md);
  const rootKv = readKvMap(rootBody);
  const descSec = sectionByPredicate(
    sections,
    (n) => n === '描述' || n === 'description' || n.includes('描述'),
  );
  let parentId =
    asUuid(rootKv[normKey('上層派系ID')]) ||
    asUuid(rootKv['parentfactionid']) ||
    asUuid(rootKv[normKey('父派系ID')]);
  if (!parentId) {
    const byName =
      rootKv[normKey('上層派系名')] ||
      rootKv[normKey('上層派系')] ||
      rootKv['parentfactionname'];
    parentId = resolveIdByName(ctx?.factions, byName);
  }
  const name =
    rootKv[normKey('名稱')] ||
    rootKv['name'] ||
    h1Title?.trim() ||
    undefined;
  return {
    name: name || undefined,
    description: mergeDescription(rootKv, descSec),
    parentFactionId: parentId ?? null,
  };
}

/** 地圖 */
export function parseMapMarkdown(
  md: string,
  ctx?: EntityParseContext,
): Partial<CreateMapSchema> & { name?: string } {
  const { h1Title, rootBody, sections } = splitMarkdownSections(md);
  const rootKv = readKvMap(rootBody);
  const descSec = sectionByPredicate(
    sections,
    (n) => n === '描述' || n === 'description' || n.includes('描述'),
  );
  let parentId =
    asUuid(rootKv[normKey('父地圖ID')]) ||
    asUuid(rootKv['parentmapid']) ||
    asUuid(rootKv[normKey('上層地圖ID')]);
  if (!parentId) {
    const byName =
      rootKv[normKey('父地圖名')] ||
      rootKv[normKey('上層地圖')] ||
      rootKv['parentmapname'];
    parentId = resolveIdByName(ctx?.maps, byName);
  }
  const revealRaw =
    rootKv[normKey('對玩家揭露')] ||
    rootKv[normKey('揭露')] ||
    rootKv['isrevealed'];
  const isRevealed =
    revealRaw !== undefined ? parseBooleanFlexible(revealRaw) : undefined;
  const name =
    rootKv[normKey('名稱')] ||
    rootKv['name'] ||
    h1Title?.trim() ||
    undefined;
  return {
    name: name || undefined,
    description: mergeDescription(rootKv, descSec),
    imageUrl: cleanUrl(
      rootKv[normKey('圖片URL')] ||
        rootKv['imageurl'] ||
        rootKv[normKey('圖片')],
    ),
    parentMapId: parentId ?? null,
    isRevealed: isRevealed ?? false,
  };
}

/** NPC */
export function parseNpcMarkdown(
  md: string,
  ctx?: EntityParseContext,
): Partial<CreateNPCSchema> & { name?: string } {
  const { h1Title, rootBody, sections } = splitMarkdownSections(md);
  const rootKv = readKvMap(rootBody);
  const descSec = sectionByPredicate(
    sections,
    (n) => n === '描述' || n === 'description' || n.includes('描述'),
  );
  const revealRaw =
    rootKv[normKey('對玩家揭露')] ||
    rootKv[normKey('揭露')] ||
    rootKv['isrevealed'];
  const isRevealed =
    revealRaw !== undefined ? parseBooleanFlexible(revealRaw) : undefined;
  const name =
    rootKv[normKey('名稱')] ||
    rootKv['name'] ||
    h1Title?.trim() ||
    undefined;

  let factionId =
    asUuid(rootKv[normKey('派系ID')] || rootKv['factionid']) ?? undefined;
  if (!factionId) {
    const byName =
      rootKv[normKey('派系名')] ||
      rootKv[normKey('派系')] ||
      rootKv['factionname'];
    factionId = resolveIdByName(ctx?.factions, byName);
  }

  return {
    name: name || undefined,
    alias:
      rootKv[normKey('別名')] ||
      rootKv['alias'] ||
      undefined,
    description: mergeDescription(rootKv, descSec),
    appearance:
      rootKv[normKey('外觀')] ||
      rootKv['appearance'] ||
      undefined,
    personality:
      rootKv[normKey('性格')] ||
      rootKv['personality'] ||
      undefined,
    motive:
      rootKv[normKey('動機')] ||
      rootKv['motive'] ||
      undefined,
    secret:
      rootKv[normKey('秘密')] ||
      rootKv['secret'] ||
      undefined,
    avatarUrl: cleanUrl(
      rootKv[normKey('頭像URL')] ||
        rootKv['avatarurl'] ||
        rootKv[normKey('頭像')],
    ),
    factionId,
    factionRoleTitle:
      rootKv[normKey('派系職稱')] ||
      rootKv[normKey('職稱')] ||
      rootKv['factionroletitle'] ||
      undefined,
    isRevealed: isRevealed ?? false,
  };
}

/** 批量 NPC（## 名稱 分段） */
export function parseNpcEntriesMarkdown(
  md: string,
  ctx?: EntityParseContext,
): Array<Partial<CreateNPCSchema> & { name: string }> {
  const entries = splitBulkEntries(md);
  const out: Array<Partial<CreateNPCSchema> & { name: string }> = [];
  for (const entry of entries) {
    const chunk = entry.title
      ? entry.body.startsWith('#')
        ? entry.body
        : `# ${entry.title}\n\n${entry.body}`
      : entry.body;
    const parsed = parseNpcMarkdown(chunk, ctx);
    if (parsed.name?.trim()) {
      out.push({ ...parsed, name: parsed.name.trim() });
    }
  }
  return out;
}

/** 地點 */
export function parseLocationMarkdown(
  md: string,
  ctx?: EntityParseContext,
): Partial<CreateLocationSchema> & { name?: string } {
  const { h1Title, rootBody, sections } = splitMarkdownSections(md);
  const rootKv = readKvMap(rootBody);
  const descSec = sectionByPredicate(
    sections,
    (n) => n === '描述' || n === 'description' || n.includes('描述'),
  );
  const revealRaw =
    rootKv[normKey('對玩家揭露')] ||
    rootKv[normKey('揭露')] ||
    rootKv['isrevealed'];
  const isRevealed =
    revealRaw !== undefined ? parseBooleanFlexible(revealRaw) : undefined;

  const name =
    rootKv[normKey('名稱')] ||
    rootKv['name'] ||
    h1Title?.trim() ||
    undefined;

  let npcId =
    asUuid(rootKv[normKey('NPCID')] || rootKv['npcid']) ?? undefined;
  if (!npcId) {
    const byName =
      rootKv[normKey('NPC名')] ||
      rootKv[normKey('關聯NPC')] ||
      rootKv['npcname'];
    npcId = resolveNpcId(ctx?.npcs, byName);
  }

  const type = parseLocationType(
    rootKv[normKey('類型')] ||
      rootKv[normKey('屬性')] ||
      rootKv['type'],
  );

  const x =
    parseFloatSafe(rootKv[normKey('X')] || rootKv['x'] || '') ??
    parseFloatSafe(rootKv[normKey('座標X')] || '');
  const y =
    parseFloatSafe(rootKv[normKey('Y')] || rootKv['y'] || '') ??
    parseFloatSafe(rootKv[normKey('座標Y')] || '');

  return {
    name: name || undefined,
    description: mergeDescription(rootKv, descSec),
    type: type ?? 'other',
    npcId: npcId ?? null,
    x: x !== undefined ? Math.max(0, Math.min(100, x)) : 50,
    y: y !== undefined ? Math.max(0, Math.min(100, y)) : 50,
    isRevealed: isRevealed ?? false,
  };
}

/** 批量地點（## 名稱 分段） */
export function parseLocationEntriesMarkdown(
  md: string,
  ctx?: EntityParseContext,
): Array<Partial<CreateLocationSchema> & { name: string }> {
  const entries = splitBulkEntries(md);
  const out: Array<Partial<CreateLocationSchema> & { name: string }> = [];
  for (const entry of entries) {
    const chunk = entry.title
      ? entry.body.startsWith('#')
        ? entry.body
        : `# ${entry.title}\n\n${entry.body}`
      : entry.body;
    const parsed = parseLocationMarkdown(chunk, ctx);
    if (parsed.name?.trim()) {
      out.push({ ...parsed, name: parsed.name.trim() });
    }
  }
  return out;
}

function monsterStat(
  kv: Record<string, string>,
  en: string,
  zh: string,
): number | undefined {
  return (
    parseIntSafe(kv[normKey(en)] || '') ??
    parseIntSafe(kv[normKey(zh)] || '')
  );
}

function tryParseJsonObject(
  body: string,
): Record<string, unknown> | undefined {
  const fence = body.match(/```(?:json)?\s*([\s\S]*?)```/);
  const raw = (fence ? fence[1] : body).trim();
  if (!raw.startsWith('{')) return undefined;
  try {
    const o = JSON.parse(raw) as unknown;
    if (o && typeof o === 'object' && !Array.isArray(o))
      return o as Record<string, unknown>;
  } catch {
    /* ignore */
  }
  return undefined;
}

/** 怪物 */
export function parseMonsterMarkdown(md: string): Partial<CreateMonsterSchema> & {
  name?: string;
} {
  const { h1Title, rootBody, sections } = splitMarkdownSections(md);
  const rootKv = readKvMap(rootBody);
  const descSec = sectionByPredicate(
    sections,
    (n) => n === '描述' || n === 'description' || n.includes('描述'),
  );
  const traitsBody = sectionByPredicate(
    sections,
    (n) =>
      (n.includes('特性') && !n.includes('傳奇')) ||
      n === 'traits' ||
      n === 'trait',
  );
  const actionsBody = sectionByPredicate(
    sections,
    (n) =>
      (n.includes('動作') || n === 'actions') &&
      !n.includes('傳奇') &&
      !n.includes('legendary'),
  );
  const legBody = sectionByPredicate(
    sections,
    (n) => n.includes('傳奇') || n.includes('legendary'),
  );
  const skillsBody = sectionByPredicate(
    sections,
    (n) => n.includes('技能') || n === 'skills',
  );

  const name =
    rootKv[normKey('名稱')] ||
    rootKv['name'] ||
    h1Title?.trim() ||
    undefined;

  const cr =
    rootKv[normKey('挑戰等級')] ||
    rootKv['cr'] ||
    rootKv['challengerating'] ||
    undefined;

  const ac =
    parseIntSafe(rootKv[normKey('護甲等級')] || '') ??
    parseIntSafe(rootKv['ac'] || '') ??
    parseIntSafe(rootKv['armorclass'] || '');

  const hp =
    parseIntSafe(rootKv[normKey('生命值')] || '') ??
    parseIntSafe(rootKv['hp'] || '') ??
    parseIntSafe(rootKv['hitpoints'] || '');

  let skills: Record<string, unknown> | undefined;
  if (skillsBody) {
    const parsed = tryParseJsonObject(skillsBody);
    if (parsed) skills = parsed;
  }
  const skillsKv = rootKv[normKey('技能JSON')] || rootKv['skillsjson'];
  if (!skills && skillsKv) {
    const parsed = tryParseJsonObject(skillsKv);
    if (parsed) skills = parsed;
  }

  const traits = traitsBody
    ? bulletsToIndexRecord(collectListLines(traitsBody))
    : undefined;
  const actions = actionsBody
    ? bulletsToIndexRecord(collectListLines(actionsBody))
    : undefined;
  const legendaryActions = legBody
    ? bulletsToIndexRecord(collectListLines(legBody))
    : undefined;

  return {
    name: name || undefined,
    description: mergeDescription(rootKv, descSec),
    type:
      rootKv[normKey('類型')] ||
      rootKv['type'] ||
      undefined,
    size:
      rootKv[normKey('體型')] ||
      rootKv['size'] ||
      undefined,
    alignment:
      rootKv[normKey('陣營')] ||
      rootKv['alignment'] ||
      undefined,
    armorClass: ac,
    hitPoints: hp,
    speed:
      rootKv[normKey('速度')] ||
      rootKv['speed'] ||
      undefined,
    str: monsterStat(rootKv, 'str', '力量'),
    dex: monsterStat(rootKv, 'dex', '敏捷'),
    con: monsterStat(rootKv, 'con', '體質'),
    int: monsterStat(rootKv, 'int', '智力'),
    wis: monsterStat(rootKv, 'wis', '感知'),
    cha: monsterStat(rootKv, 'cha', '魅力'),
    senses:
      rootKv[normKey('感官')] ||
      rootKv['senses'] ||
      undefined,
    languages:
      rootKv[normKey('語言')] ||
      rootKv['languages'] ||
      undefined,
    challengeRating: cr,
    skills,
    traits: Object.keys(traits || {}).length ? traits : undefined,
    actions: Object.keys(actions || {}).length ? actions : undefined,
    legendaryActions: Object.keys(legendaryActions || {}).length
      ? legendaryActions
      : undefined,
    imageUrl: cleanUrl(
      rootKv[normKey('圖片URL')] ||
        rootKv['imageurl'] ||
        rootKv[normKey('圖片')],
    ),
    notes:
      rootKv[normKey('備註')] ||
      rootKv['notes'] ||
      undefined,
  };
}

/** 從「屬性」區塊收集鍵值為 Record（值皆字串，後端為 z.record(z.any())） */
function parsePropertiesSection(body: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of body.split('\n')) {
    const kv = matchKv(line);
    if (kv) {
      out[kv.key.trim()] = kv.value.trim();
      continue;
    }
    const li = line.trim().match(/^[-*+]\s*(.+)$/);
    if (li) {
      const inner = matchKv(li[1]);
      if (inner) {
        out[inner.key.trim()] = inner.value.trim();
      }
    }
  }
  return out;
}

/** 物品 */
export function parseItemMarkdown(md: string): Partial<CreateItemSchema> & { name?: string } {
  const { h1Title, rootBody, sections } = splitMarkdownSections(md);
  const rootKv = readKvMap(rootBody);
  const descSec = sectionByPredicate(
    sections,
    (n) => n === '描述' || n === 'description' || n.includes('描述'),
  );
  const propSec = sectionByPredicate(
    sections,
    (n) => n.includes('屬性') || n === 'properties',
  );
  const revealRaw =
    rootKv[normKey('對玩家揭露')] ||
    rootKv[normKey('揭露')] ||
    rootKv['isrevealed'];
  const isRevealed =
    revealRaw !== undefined ? parseBooleanFlexible(revealRaw) : undefined;

  const attRaw =
    rootKv[normKey('需同調')] ||
    rootKv[normKey('同調')] ||
    rootKv['attunement'];
  const cursedRaw = rootKv[normKey('詛咒')] || rootKv['cursed'];

  const name =
    rootKv[normKey('名稱')] ||
    rootKv['name'] ||
    h1Title?.trim() ||
    undefined;

  const props = propSec ? parsePropertiesSection(propSec) : {};
  const propsOut = Object.keys(props).length ? props : undefined;

  return {
    name: name || undefined,
    description: mergeDescription(rootKv, descSec),
    type:
      rootKv[normKey('類型')] ||
      rootKv['type'] ||
      undefined,
    rarity:
      rootKv[normKey('稀有度')] ||
      rootKv['rarity'] ||
      undefined,
    value: parseFloatSafe(rootKv[normKey('價值')] || rootKv['value'] || ''),
    weight: parseFloatSafe(rootKv[normKey('重量')] || rootKv['weight'] || ''),
    properties: propsOut,
    attunement:
      attRaw !== undefined ? parseBooleanFlexible(attRaw) ?? false : false,
    cursed:
      cursedRaw !== undefined ? parseBooleanFlexible(cursedRaw) ?? false : false,
    imageUrl: cleanUrl(
      rootKv[normKey('圖片URL')] ||
        rootKv['imageurl'] ||
        rootKv[normKey('圖片')],
    ),
    notes:
      rootKv[normKey('備註')] ||
      rootKv['notes'] ||
      undefined,
    isRevealed: isRevealed ?? false,
  };
}

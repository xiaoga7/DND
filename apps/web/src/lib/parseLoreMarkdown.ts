/**
 * 百科：類別／條目 Markdown 匯入
 */
import {
  matchKv,
  normKey,
  parseBooleanFlexible,
  parseKvFromText,
  splitMarkdownSections,
} from './mdParseUtils';

export type ParsedLoreCategory = {
  name?: string;
  description?: string;
};

function readKvMap(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  parseKvFromText(text, out);
  return out;
}

/** 建立單一類別：# 名稱 或 名稱: / 描述: */
export function parseLoreCategoryMarkdown(md: string): ParsedLoreCategory {
  const { h1Title, rootBody } = splitMarkdownSections(md);
  const rootKv = readKvMap(rootBody);
  const name =
    rootKv[normKey('名稱')] ||
    rootKv['name'] ||
    h1Title?.trim() ||
    undefined;
  const descFromKv =
    rootKv[normKey('描述')] || rootKv['description'] || undefined;
  const descLong = rootBody
    .split('\n')
    .filter((l) => {
      const t = l.trim();
      if (!t) return false;
      if (matchKv(l)) return false;
      return true;
    })
    .join('\n')
    .trim();
  return {
    name: name || undefined,
    description: descFromKv || descLong || undefined,
  };
}

export type ParsedLoreEntry = {
  title: string;
  body: string;
  isRevealed: boolean;
};

function parseEntryBody(title: string, rawBody: string): ParsedLoreEntry {
  const lines = rawBody.replace(/\r\n/g, '\n').split('\n');
  const kv: Record<string, string> = {};
  let i = 0;
  for (; i < lines.length; i++) {
    const line = lines[i];
    const m = matchKv(line);
    if (m) {
      kv[normKey(m.key)] = m.value;
      continue;
    }
    if (line.trim() === '') continue;
    break;
  }
  const body = lines.slice(i).join('\n').trim();
  const revealRaw =
    kv[normKey('對玩家揭露')] || kv[normKey('揭露')] || kv['isrevealed'];
  const isRevealed =
    revealRaw !== undefined ? parseBooleanFlexible(revealRaw) ?? false : false;
  return { title: title.trim(), body, isRevealed };
}

/**
 * 多條目：以 `## 條目標題` 分段；單條目可用 `# 標題` 開頭。
 */
export function parseLoreEntriesMarkdown(md: string): ParsedLoreEntry[] {
  const normalized = md.replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];

  const h2Pattern = /^##\s+(.+)$/gm;
  const matches = [...normalized.matchAll(h2Pattern)];
  if (matches.length > 0) {
    const out: ParsedLoreEntry[] = [];
    for (let i = 0; i < matches.length; i++) {
      const title = matches[i][1].trim();
      const start = (matches[i].index ?? 0) + matches[i][0].length;
      const end =
        i + 1 < matches.length
          ? (matches[i + 1].index ?? normalized.length)
          : normalized.length;
      const chunk = normalized.slice(start, end).trim();
      if (title) out.push(parseEntryBody(title, chunk));
    }
    return out;
  }

  const h1Match = normalized.match(/^#\s+(.+)$/m);
  if (h1Match) {
    const title = h1Match[1].trim();
    const idx = normalized.indexOf(h1Match[0]) + h1Match[0].length;
    const chunk = normalized.slice(idx).trim();
    if (title) return [parseEntryBody(title, chunk)];
  }

  const rootKv = readKvMap(normalized);
  const title =
    rootKv[normKey('標題')] || rootKv['title'] || rootKv[normKey('條目')];
  if (title?.trim()) {
    const withoutTitleLines = normalized
      .split('\n')
      .filter((l) => {
        const m = matchKv(l);
        if (!m) return true;
        const k = normKey(m.key);
        return k !== normKey('標題') && k !== 'title' && k !== normKey('條目');
      })
      .join('\n')
      .trim();
    return [parseEntryBody(title.trim(), withoutTitleLines)];
  }

  return [];
}

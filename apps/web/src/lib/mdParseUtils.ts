/** Markdown 鍵值／區塊解析共用工具 */

export function matchKv(line: string): { key: string; value: string } | null {
  const m = line.match(/^\s*([^:#：\s][^:#：]*?)\s*[:：]\s*(.+)$/);
  if (!m) return null;
  return { key: m[1].trim(), value: m[2].trim() };
}

export function normKey(s: string): string {
  return s.trim().toLowerCase().replace(/\s/g, '');
}

export function parseIntSafe(s: string): number | undefined {
  const n = parseInt(String(s).replace(/[^\d-]/g, ''), 10);
  return Number.isFinite(n) ? n : undefined;
}

export function parseFloatSafe(s: string): number | undefined {
  const n = parseFloat(String(s).replace(/[^\d.-]/g, ''));
  return Number.isFinite(n) ? n : undefined;
}

/** 是／否、true/false、1/0、公開／隱藏 */
export function parseBooleanFlexible(v: string): boolean | undefined {
  const x = normKey(v);
  if (['是', 'true', '1', 'yes', '公開', '揭露', '顯示'].includes(x)) return true;
  if (['否', 'false', '0', 'no', '隱藏', '不公開'].includes(x)) return false;
  return undefined;
}

export function collectListLines(body: string): string[] {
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

export function collectParagraph(body: string): string {
  return body
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.match(/^[-*+]\s/) && !l.match(/^\d+\.\s/) && !l.match(/^#{1,6}\s/))
    .join('\n')
    .trim();
}

export function bulletsToIndexRecord(items: string[]): Record<string, string> {
  return Object.fromEntries(items.map((t, i) => [String(i), t]));
}

export type MdSplit = {
  h1Title?: string;
  /** 頂層（第一個 ## 之前）的非標題行 */
  rootBody: string;
  sections: { title: string; body: string }[];
};

/** 拆出 # 標題、## 區塊內文 */
export function splitMarkdownSections(md: string): MdSplit {
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  let h1Title: string | undefined;
  const rootLines: string[] = [];
  const sections: { title: string; body: string }[] = [];
  let currentTitle: string | null = null;
  let currentBody: string[] = [];

  const flushSection = () => {
    if (currentTitle !== null) {
      sections.push({ title: currentTitle, body: currentBody.join('\n').trim() });
    }
    currentTitle = null;
    currentBody = [];
  };

  for (const raw of lines) {
    const line = raw;
    const hm = line.match(/^(#{1,6})\s+(.+)$/);
    if (hm) {
      const level = hm[1].length;
      const title = hm[2].trim();
      if (level === 1) {
        flushSection();
        h1Title = title;
        continue;
      }
      if (level >= 2) {
        flushSection();
        currentTitle = title;
        continue;
      }
    }
    if (currentTitle !== null) {
      currentBody.push(line);
    } else {
      rootLines.push(line);
    }
  }
  flushSection();

  return {
    h1Title,
    rootBody: rootLines.join('\n').trim(),
    sections,
  };
}

/** 從 rootBody 與各 section 收集鍵值（section 標題正規化後比對） */
export function parseKvFromText(text: string, out: Record<string, string>): void {
  for (const line of text.split('\n')) {
    const kv = matchKv(line);
    if (!kv) continue;
    out[normKey(kv.key)] = kv.value;
  }
}

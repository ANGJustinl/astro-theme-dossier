/**
 * 街区编号系统 —— 构建期(Astro 页面)与运行时(城市生成)共用,
 * 保证 HTML 底稿、HUD、档案面板、楼宇门牌使用同一套编号。
 */

const EN_NAMES: Record<string, string> = {
  随笔: 'LITERATURE',
  技术: 'ENGINEERING',
  设计: 'DESIGN',
  城市: 'URBANISM',
  WebGL: 'COMPUTATION',
  未分类: 'MISC',
};

export interface Sector {
  tag: string;
  index: number;
  code: string; // A-01
  en: string; // LITERATURE
}

export interface Sectorized {
  sectors: Sector[];
  of: (tag: string) => Sector;
}

/** 与城市布局同序:按主标签聚合、数量降序编号 */
export function sectorize(posts: { tags: string[] }[]): Sectorized {
  const counts = new Map<string, number>();
  for (const p of posts) {
    const tag = p.tags[0] ?? '未分类';
    counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }
  const sectors: Sector[] = [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([tag], i) => ({
      tag,
      index: i,
      code: `${String.fromCharCode(65 + (i % 26))}-${String(i + 1).padStart(2, '0')}`,
      en: EN_NAMES[tag] ?? tag.toUpperCase().slice(0, 12),
    }));
  const fallback: Sector = { tag: '未分类', index: 99, code: 'Z-99', en: 'MISC' };
  const of = (tag: string) => sectors.find((s) => s.tag === tag) ?? fallback;
  return { sectors, of };
}

/** 文章年龄 → 建筑老化程度(构建期固定,保证每次构建一致) */
export function ageOf(dateISO: string): number {
  const years = (Date.now() - new Date(dateISO).getTime()) / (365 * 24 * 3600 * 1000);
  return Math.min(1, Math.max(0.15, years / 4));
}

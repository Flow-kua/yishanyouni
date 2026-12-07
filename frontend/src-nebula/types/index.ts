/**
 * 衣衫有你 · 前端领域类型
 *
 * 唯一来源：star.md《接口契约 v1.0》§3 输入输出契约。
 * ⚠️ 旧骨架 contracts/openapi.yaml 里的 Garment 只有 5 个业务字段且
 *    additionalProperties: false，那是 2026-11-22 的讨论稿，**已废弃**，
 *    不要再据此生成或校对类型。
 */

/* ------------------------------------------------------------------ *
 * 枚举（冻结值，来自 star.md §3.1）
 * ------------------------------------------------------------------ */

/** 类别 · 单值，已冻结 */
export const CATEGORIES = ['上衣', '下装', '鞋', '帽子', '外套', '配饰', '袜子', '连衣裙', '其他'] as const;
export type Category = (typeof CATEGORIES)[number];

/** 标准色 · 用于颜色聚类与筛选，空值归「未知」 */
export const COLOR_GROUPS = ['黑', '白', '灰', '红', '橙', '黄', '绿', '蓝', '紫', '棕', '粉', '多色'] as const;
export type ColorGroup = (typeof COLOR_GROUPS)[number];

export const MATERIALS = [
  '棉', '牛仔', '羊毛', '丝绸', '皮革', '合成纤维', '针织', '亚麻', '麻', '羽绒', '其他',
] as const;
export type Material = (typeof MATERIALS)[number];

export const PATTERNS = [
  '纯色', '条纹', '格纹', '印花', '拼接', '波点', '字母', 'Logo', '刺绣', '其他',
] as const;
export type Pattern = (typeof PATTERNS)[number];

/** 风格 · 多值 */
export const STYLES = [
  '休闲', '通勤', '运动', '街头', '正式', '复古', '甜美', '极简', '国风', '民族', '学院',
] as const;
export type Style = (typeof STYLES)[number];

/** 季节 · 多值 */
export const SEASONS = ['春', '夏', '秋', '冬'] as const;
export type Season = (typeof SEASONS)[number];

/** 场合 · 多值 */
export const OCCASIONS = ['日常', '通勤', '约会', '运动', '正式', '度假', '户外'] as const;
export type Occasion = (typeof OCCASIONS)[number];

/** 版型/廓形 · 单值 */
export const FITS = ['修身', '合身', '宽松', '廓形', '直筒', '阔腿', '其他'] as const;
export type Fit = (typeof FITS)[number];

/* ------------------------------------------------------------------ *
 * 衣物 Clothing —— 9 个业务属性 + 3 个系统字段
 * 列表与详情**同一形状**；仅 id / name / category / image_url 必填
 * ------------------------------------------------------------------ */

export interface Clothing {
  /** 稳定唯一，选中 / 替换 / 回退 / 提交都靠它 */
  id: string;
  /** 自由文本，卡片标题 */
  name: string;
  /** 部位分区筛选 */
  category: Category;
  /** 自由文本色名，仅展示，不参与聚合 */
  color?: string | null;
  /** 标准色，颜色筛选与星云聚类的唯一依据 */
  colorGroup?: ColorGroup | null;
  material?: Material | null;
  pattern?: Pattern | null;
  style: Style[];
  season: Season[];
  occasion: Occasion[];
  fit?: Fit | null;
  /** 受控图片地址，单张 2048 规范化图，无 thumb/large 之分 */
  image_url: string;
  /** 软删除时间；新选择中需排除 */
  deleted_at?: string | null;
}

/** @deprecated 旧命名，等价于 Clothing；新代码请用 Clothing */
export type Garment = Clothing;

/** 衣物列表响应 */
export interface ClothingList {
  items: Clothing[];
}

/* ------------------------------------------------------------------ *
 * 套装 / 故事 / 试衣（star.md §3.2 – §3.4）
 * ------------------------------------------------------------------ */

/** 套装里的衣物快照：历史记录用快照，改衣物属性不影响历史 */
export interface OutfitItemSnapshot {
  clothing_id: string;
  name: string;
  category: Category;
  color?: string | null;
  image_url: string;
}

export interface Outfit {
  id: string;
  created_at: string;
  /** 用户输入的风格说明 */
  style: string;
  items: OutfitItemSnapshot[];
  story: Story | null;
  tryon_task: TryOnTask | null;
}

export interface Story {
  id: string;
  outfit_id: string;
  /** ≤120 */
  title: string;
  /** ≤10000，可为空 */
  content: string;
  date: string;
  created_at: string;
}

export type TryOnStatus = 'pending' | 'processing' | 'succeeded' | 'failed';

export interface TryOnTask {
  id: string;
  outfit_id: string;
  status: TryOnStatus;
  provider: string;
  /** true 表示 Mock 拼图，不是真人试衣，UI 必须明示 */
  is_mock: boolean;
  result_url: string | null;
  error: string | null;
}

/** 试衣终态，轮询到这两个值即可停止 */
export const TRYON_TERMINAL: readonly TryOnStatus[] = ['succeeded', 'failed'];

/* ------------------------------------------------------------------ *
 * AI 搭配建议（star.md §4）
 * ------------------------------------------------------------------ */

export interface StylistSuggestion {
  /** 必须是衣橱内有效 ID，前端应用前需校验存在且未删除 */
  clothing_id: string;
  /** 推荐理由 */
  reason: string;
  /** 可选风格标签 */
  style?: string | null;
}

export interface StylistReply {
  suggestions: StylistSuggestion[];
  /** 来源可空；非空时需展示标题 + 跳转 */
  sources?: { title: string; url: string }[] | null;
  message?: string | null;
}

/* ------------------------------------------------------------------ *
 * 归一化：后端多值字段可能返回 null / 单字符串，统一成数组
 * 用途：A 已返回 10 属性但界面不显示时，先排查是否被这里吞掉
 * ------------------------------------------------------------------ */

const asText = <T extends string>(v: unknown): T | null =>
  typeof v === 'string' && v.trim() ? (v.trim() as T) : null;

const asList = <T extends string>(v: unknown): T[] => {
  if (Array.isArray(v)) {
    return v
      .filter((x): x is string => typeof x === 'string' && !!x.trim())
      .map((x) => x.trim() as T);
  }
  // 兼容后端返回 "休闲,通勤" 这种逗号串
  if (typeof v === 'string' && v.trim()) {
    return v.split(/[,/、]/).map((s) => s.trim()).filter(Boolean) as T[];
  }
  return [];
};

/** 把接口原始响应收敛成严格 Clothing；缺字段给安全默认值，不丢已返回的扩展属性 */
export function normalizeClothing(raw: Record<string, unknown>): Clothing {
  return {
    id: String(raw.id ?? ''),
    name: String(raw.name ?? '未命名'),
    category: asText<Category>(raw.category) ?? '其他',
    color: asText<string>(raw.color),
    colorGroup: asText<ColorGroup>(raw.color_group),
    material: asText<Material>(raw.material),
    pattern: asText<Pattern>(raw.pattern),
    style: asList<Style>(raw.style),
    season: asList<Season>(raw.season),
    occasion: asList<Occasion>(raw.occasion),
    fit: asText<Fit>(raw.fit),
    image_url: String(raw.image_url ?? ''),
    deleted_at: asText<string>(raw.deleted_at),
  };
}

export const categories = ['上衣', '下装', '鞋', '帽子', '外套', '配饰', '袜子', '连衣裙', '其他'] as const;
export type Category = typeof categories[number];

export const subCategories = ['长裤', '短裤', '短裙', '长裙', '手链', '项链', '腰带', '腿链', '脚链', '戒指'] as const;
export type SubCategory = typeof subCategories[number];

export const materials = ['棉', '牛仔', '羊毛', '丝绸', '皮革', '合成纤维', '针织', '亚麻', '麻', '羽绒', '金属', '珍珠', '水晶', '其他'] as const;
export const patterns = ['纯色', '条纹', '格纹', '印花', '拼接', '波点', '字母', 'Logo', '刺绣', '其他'] as const;
export const styleTags = ['休闲', '通勤', '运动', '街头', '正式', '复古', '甜美', '极简', '国风', '民族', '学院'] as const;
export const seasons = ['春', '夏', '秋', '冬'] as const;
export const occasions = ['日常', '通勤', '约会', '运动', '正式', '度假', '户外'] as const;
export const fits = ['修身', '合身', '宽松', '廓形', '直筒', '阔腿', '其他'] as const;
export const colorGroups = ['黑', '白', '灰', '红', '橙', '黄', '绿', '蓝', '紫', '棕', '粉', '多色'] as const;

export type Material = typeof materials[number];
export type Pattern = typeof patterns[number];
export type StyleTag = typeof styleTags[number];
export type Season = typeof seasons[number];
export type Occasion = typeof occasions[number];
export type Fit = typeof fits[number];
export type ColorGroup = typeof colorGroups[number];

export type Page = 'home' | 'wardrobe' | 'nebula' | 'memories' | 'liukanshan' | 'community';

// 扩展属性的统一形状：识别建议与衣物记录都含这 7 个可空字段。
export interface Attrs {
  sub_category?: SubCategory | null;
  material?: Material | null;
  pattern?: Pattern | null;
  style?: StyleTag[] | null;
  season?: Season[] | null;
  occasion?: Occasion[] | null;
  fit?: Fit | null;
  color_group?: ColorGroup | null;
}

export interface Clothing extends Attrs {
  id: string;
  name: string;
  category: Category;
  color: string;
  image_ref: string;
  image_url: string;
  recognition_provider?: string;
  deleted_at?: string | null;
}

export interface Draft {
  image_ref: string;
  image_url: string;
  status: string;
  provider: string;
  is_mock: boolean;
  suggestions: { name: string; category: Category; color: string; notice?: string } & Attrs;
  error: string | null;
}

export interface Story { id: string; outfit_id: string; title: string; content: string; date: string; card_image_ref?: string | null; created_at: string; updated_at?: string; favorite?: boolean; mood?: 1 | 2 | 3 | null; character?: 'niannian' | 'xiaoshan' | null; status?: 'generating' | 'ready' | 'failed'; image_url?: string | null; }
export type TryOnGender = 'female' | 'male';
export interface TryOnTask {
  id: string;
  outfit_id: string;
  status: 'pending' | 'processing' | 'succeeded' | 'failed';
  provider: string;
  is_mock: boolean;
  result_url: string | null;
  error: string | null;
  gender: TryOnGender | null;
  clothing_ids: string[] | null;
}
export interface Outfit { avatar_snapshot?: Record<string, unknown>; id: string; created_at: string; style: string; items: (Clothing & { clothing_id: string })[]; story: Story | null; tryon_task: TryOnTask | null }
export interface Message { role: 'user' | 'assistant'; content: string }
export interface Recommendation { content: string; clothing_ids: string[]; reason: string; style: string; session_id: string; is_mock: boolean; sources: { title: string; url: string }[] }
export interface Health { status: string; max_upload_mb: number; chat_rounds: number; tryon_max_items: number | null }
export interface PublicWardrobeEntry {
  id: string;
  kind: 'clothing' | 'outfit';
  title: string;
  image_url: string;
  category: Category | null;
  color: string | null;
  is_tryon: boolean;
}

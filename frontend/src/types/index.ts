export const categories = ['上衣', '裤子', '鞋', '帽子', '外套', '配饰', '其他'] as const;
export type Category = typeof categories[number];
export const materials = ['棉', '牛仔', '羊毛', '丝绸', '皮革', '合成纤维', '针织', '亚麻', '麻', '羽绒', '其他'] as const;
export type Material = typeof materials[number];
export const patterns = ['纯色', '条纹', '格纹', '印花', '拼接', '波点', '字母', 'Logo', '刺绣', '其他'] as const;
export type Pattern = typeof patterns[number];
export const styleTags = ['休闲', '通勤', '运动', '街头', '正式', '复古', '甜美', '极简', '国风', '民族', '学院'] as const;
export type StyleTag = typeof styleTags[number];
export const seasonTags = ['春', '夏', '秋', '冬'] as const;
export type SeasonTag = typeof seasonTags[number];
export const occasionTags = ['日常', '通勤', '约会', '运动', '正式', '度假', '户外'] as const;
export type OccasionTag = typeof occasionTags[number];
export const fits = ['修身', '合身', '宽松', '廓形', '直筒', '阔腿', '其他'] as const;
export type Fit = typeof fits[number];
export const colorGroups = ['黑', '白', '灰', '红', '橙', '黄', '绿', '蓝', '紫', '棕', '粉', '多色'] as const;
export type ColorGroup = typeof colorGroups[number];
export type Page = 'home' | 'wardrobe' | 'nebula' | 'memories' | 'liukanshan' | 'community';
export interface Clothing { id: string; name: string; category: Category; color: string; image_ref: string; image_url: string; material?: Material | null; pattern?: Pattern | null; style?: StyleTag[] | null; season?: SeasonTag[] | null; occasion?: OccasionTag[] | null; fit?: Fit | null; color_group?: ColorGroup | null; deleted_at?: string | null }
export interface Draft { image_ref: string; image_url: string; status: string; provider: string; is_mock: boolean; suggestions: { name: string; category: Category; color: string; material?: Material | null; pattern?: Pattern | null; style?: StyleTag[] | null; season?: SeasonTag[] | null; occasion?: OccasionTag[] | null; fit?: Fit | null; color_group?: ColorGroup | null; notice?: string }; error: string | null }
export interface Story { id: string; outfit_id: string; title: string; content: string; date: string; created_at: string }
export interface TryOnTask { id: string; outfit_id: string; status: 'pending' | 'processing' | 'succeeded' | 'failed'; provider: string; is_mock: boolean; result_url: string | null; error: string | null }
export interface Outfit { id: string; created_at: string; style: string; items: (Clothing & { clothing_id: string })[]; story: Story | null; tryon_task: TryOnTask | null }
export interface Message { role: 'user' | 'assistant'; content: string }
export interface Recommendation { content: string; clothing_ids: string[]; reason: string; style: string; session_id: string; is_mock: boolean; sources: { title: string; url: string }[] }
export interface Health { status: string; max_upload_mb: number; chat_rounds: number }

export const categories = ['上衣', '裤子', '鞋', '帽子', '外套', '配饰', '其他'] as const;
export type Category = typeof categories[number];
export type Page = 'home' | 'wardrobe' | 'nebula' | 'memories' | 'liukanshan' | 'community';
export interface Clothing { id: string; name: string; category: Category; color: string; image_ref: string; image_url: string; deleted_at?: string | null }
export interface Draft { image_ref: string; image_url: string; status: string; provider: string; is_mock: boolean; suggestions: { name: string; category: Category; color: string; notice?: string }; error: string | null }
export interface Story { id: string; outfit_id: string; title: string; content: string; date: string; created_at: string }
export interface TryOnTask { id: string; outfit_id: string; status: 'pending' | 'processing' | 'succeeded' | 'failed'; provider: string; is_mock: boolean; result_url: string | null; error: string | null }
export interface Outfit { id: string; created_at: string; style: string; items: (Clothing & { clothing_id: string })[]; story: Story | null; tryon_task: TryOnTask | null }
export interface Message { role: 'user' | 'assistant'; content: string }
export interface Recommendation { content: string; clothing_ids: string[]; reason: string; style: string; session_id: string; is_mock: boolean; sources: { title: string; url: string }[] }
export interface Health { status: string; max_upload_mb: number; chat_rounds: number }

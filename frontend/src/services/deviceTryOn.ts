import type { Outfit, TryOnGender, TryOnTask } from '../types';
import { ApiError, serverApi } from './api';

export type TryOnCapabilities = { enabled: boolean; max_items: number | null };

export function tryOnCapabilities() {
  return serverApi<TryOnCapabilities>('/device-tryon/capabilities');
}

export async function generateDeviceTryOn(outfit: Outfit, clothingIds: string[], gender: TryOnGender) {
  const items = outfit.items.filter(item => clothingIds.includes(item.clothing_id));
  const photos = await Promise.all(items.map(async item => {
    const response = await fetch(item.image_url, { signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw new Error('有衣物照片无法读取，请重新选择。');
    return response.blob();
  }));
  const body = new FormData();
  body.append('gender', gender);
  photos.forEach((photo, index) => {
    body.append('files', photo, `clothing-${index}`);
    body.append('categories', items[index].category);
  });
  const { id, token } = await serverApi<{ id: string; token: string }>('/device-tryon/jobs', {
    method: 'POST', body, headers: { 'X-Device-Tryon': '1' },
  }, 60000);
  const path = `/device-tryon/jobs/${id}`;
  const options = { headers: { 'X-Tryon-Token': token } };
  const deadline = Date.now() + 5 * 60 * 1000;
  const release = () => fetch('/api' + path, { ...options, method: 'DELETE', signal: AbortSignal.timeout(5000) }).catch(() => {});
  while (Date.now() < deadline) {
    await new Promise(resolve => window.setTimeout(resolve, 1500));
    const job = await serverApi<Pick<TryOnTask, 'status' | 'error'>>(path, options, 8000).catch(error => {
      if (error instanceof ApiError) throw error;
      return null;
    });
    if (job?.status === 'failed') {
      void release();
      throw new Error(job.error || '试衣未完成，请重试。');
    }
    if (job?.status === 'succeeded') {
      const response = await fetch('/api' + path + '/image', { ...options, signal: AbortSignal.timeout(15000) });
      if (!response.ok) throw new Error('试衣图读取失败，请重试。');
      const task = await window.LocalWardrobe.saveTryOn(outfit.id, await response.blob(), clothingIds, gender);
      void release();
      return task;
    }
  }
  throw new Error('试衣等待超时，请重试。');
}

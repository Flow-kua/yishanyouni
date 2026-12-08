import type { Outfit } from '../types';
import { serverApi } from './api';
import { waitForDeviceImage } from './deviceTryOn';

export async function generateDeviceCardImage(outfit: Outfit) {
  const task = outfit.tryon_task;
  const character = task?.gender === 'male' ? 'xiaoshan' : 'niannian';
  const items = outfit.items.slice(0, 3);
  const tryOnImage = task?.status === 'succeeded' && task.provider === 'aidge' ? task.result_url : null;
  const urls = tryOnImage ? [tryOnImage] : items.map(item => item.image_url);
  if (!urls.length) throw new Error('这套穿搭没有可用于画卡的图片。');
  const photos = await Promise.all(urls.map(async url => {
    const result = await fetch(url, { signal: AbortSignal.timeout(15000) });
    if (!result.ok) throw new Error('无法读取这套穿搭的图片。');
    return result.blob();
  }));
  const form = new FormData();
  form.append('character', character);
  form.append('clothes', items.map(item => item.name).join('、').slice(0, 200));
  photos.forEach((photo, index) => form.append('files', photo, `reference-${index}`));
  const { id, token } = await serverApi<{ id: string; token: string }>('/device-card-images/jobs', {
    method: 'POST', body: form, headers: { 'X-Device-Tryon': '1' },
  }, 60000);
  const { blob, release } = await waitForDeviceImage(`/device-card-images/jobs/${id}`, token, 8 * 60 * 1000, '水彩插画');
  await window.LocalWardrobe.saveStoryImage(outfit.id, blob, character);
  void release();
}

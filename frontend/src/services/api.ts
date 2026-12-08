import type { Clothing, PublicWardrobeEntry, Story, TryOnGender, TryOnTask } from '../types';

type Publication = { id: string; token: string; publicId?: string };

declare global {
  interface Window {
    LocalWardrobe: {
      request: (path: string, options?: RequestInit) => Promise<unknown>;
      makePreview: (items: Clothing[]) => Promise<Blob>;
      saveTryOn: (outfitId: string, blob: Blob, clothingIds: string[], gender: TryOnGender) => Promise<TryOnTask>;
      saveStoryImage: (outfitId: string, blob: Blob, character: Story['character']) => Promise<void>;
      publication: (id: string) => Promise<Publication | undefined>;
      publish: (id: string, info: { kind: PublicWardrobeEntry['kind']; title: string; blob: Blob; category?: string; color?: string; isTryOn?: boolean }) => Promise<PublicWardrobeEntry>;
      withdraw: (publication: Publication) => Promise<void>;
    };
  }
}

export const usesDeviceWardrobe = new URLSearchParams(location.search).get('mode') !== 'server-demo';

export class ApiError extends Error {
  constructor(message: string, public status: number, public code: string) { super(message); }
}

export async function api<T>(path: string, options: RequestInit = {}, timeoutMs = 30000): Promise<T> {
  if (usesDeviceWardrobe && !path.startsWith('/public/')) {
    if (!window.LocalWardrobe) throw new Error('本机衣橱未加载，请刷新页面。');
    return await window.LocalWardrobe.request(path, options) as T;
  }
  return serverApi<T>(path, options, timeoutMs);
}

export async function serverApi<T>(path: string, options: RequestInit = {}, timeoutMs = 30000): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const headers = new Headers(options.headers);
    if (options.body && !(options.body instanceof FormData)) headers.set('Content-Type', 'application/json');
    const response = await fetch('/api' + path, { ...options, headers, signal: controller.signal });
    const body = await response.json();
    if (!response.ok) throw new ApiError(body.message || '请求失败，请重试', response.status, body.error?.code || 'HTTP_ERROR');
    return body.data as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error instanceof DOMException && error.name === 'AbortError') throw new Error('请求超时，请重试；已保存的数据会保留');
    throw new Error('暂时连接不到服务，请检查后端是否启动后重试');
  } finally { window.clearTimeout(timer); }
}

export const json = (method: string, body?: unknown): RequestInit => ({ method, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) });
export const errorText = (error: unknown) => error instanceof Error ? error.message : '操作未完成，请重试';

export class ApiError extends Error {
  constructor(message: string, public status: number, public code: string) { super(message); }
}

export async function api<T>(path: string, options: RequestInit = {}, timeoutMs = 30000): Promise<T> {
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

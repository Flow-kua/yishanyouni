/** 业务接口尚未实现；约定详见 contracts/openapi.yaml。 */
export async function getHealth(): Promise<{ status: string }> {
  const response = await fetch('/api/v1/health', { credentials: 'same-origin' });
  if (!response.ok) throw new Error('后端健康检查失败');
  return response.json() as Promise<{ status: string }>;
}

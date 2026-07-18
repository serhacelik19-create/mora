import { request, unwrapData, withPage } from './client';
import { mapClusterPost, mapComment, mapHevra, mapPage } from './mappers';
import type { ClusterPost, LocalHevra, Page, PageParams } from './types';
export { addComment, hasCommentReaction, listComments, toggleCommentReaction } from './comments';
export { getReaction, setReaction } from './moments';

/** HEVRA data is read from and written to the API only. There is no device fallback. */
export async function listHevras(page: PageParams = {}): Promise<LocalHevra[]> {
  return (await listHevraPage(page)).items;
}
export async function listHevraPage(page: PageParams = {}): Promise<Page<LocalHevra>> {
  return mapPage(await request(withPage('/api/hevra', page)), mapHevra);
}
export async function getHevra(id: string): Promise<LocalHevra> {
  return mapHevra(await request(`/api/hevra/${encodeURIComponent(id)}`));
}
export async function createHevra(title: string, description: string, label?: string, colorStart?: string, colorEnd?: string): Promise<LocalHevra> {
  const created = unwrapData<{ id?: unknown }>(await request('/api/hevra', { method: 'POST', body: { title, description, label, colorStart, colorEnd } }));
  if (typeof created.id !== 'string') throw new Error('Sunucu oluşturulan HEVRA kimliğini döndürmedi.');
  return { id: created.id, title, description, label: label || 'ortak atmosfer', colorStart: colorStart || '#86bdc8', colorEnd: colorEnd || '#4b6f91', members: '1 kişi', joined: true };
}
export async function deleteHevra(id: string): Promise<void> {
  await request(`/api/hevra/${encodeURIComponent(id)}`, { method: 'DELETE' });
}
export async function listClusterPosts(clusterId: string, page: PageParams = {}): Promise<ClusterPost[]> {
  return (await listClusterPostPage(clusterId, page)).items;
}
export async function listClusterPostPage(clusterId: string, page: PageParams = {}): Promise<Page<ClusterPost>> {
  return mapPage(await request(withPage(`/api/hevra/${encodeURIComponent(clusterId)}/posts`, page)), mapClusterPost);
}
export async function createClusterPost(clusterId: string, body: string, atmosphere: string, mediaUri?: string | null): Promise<ClusterPost> {
  const post = mapClusterPost(await request(`/api/hevra/${encodeURIComponent(clusterId)}/posts`, { method: 'POST', body: { body, atmosphere, mediaUri } }));
  return { ...post, clusterId };
}
export async function deleteClusterPost(id: string): Promise<void> {
  await request(`/api/hevra/posts/${encodeURIComponent(id)}`, { method: 'DELETE' });
}
export async function listClusterMemberships(): Promise<string[]> {
  const response = await request<unknown>('/api/hevra/memberships');
  const items = Array.isArray(response) ? response : (response as { items?: unknown[] }).items ?? [];
  return items.map((item) => typeof item === 'string' ? item : item && typeof item === 'object' && typeof (item as { clusterId?: unknown }).clusterId === 'string' ? (item as { clusterId: string }).clusterId : '').filter(Boolean);
}
export async function toggleClusterMembership(clusterId: string, joined: boolean): Promise<boolean> {
  const response = await request<{ joined?: unknown }>(`/api/hevra/${encodeURIComponent(clusterId)}/membership`, { method: 'POST', body: { joined } });
  if (typeof response.joined !== 'boolean') throw new Error('Sunucu üyelik durumunu döndürmedi.');
  return response.joined;
}

export async function listClusterPostComments(postId: string, page: PageParams = {}) {
  return mapPage(await request(withPage(`/api/hevra/posts/${encodeURIComponent(postId)}/comments`, page)), mapComment).items;
}
export async function addClusterPostComment(postId: string, body: string, parentId: string | null = null): Promise<string> {
  return mapComment(await request(`/api/hevra/posts/${encodeURIComponent(postId)}/comments`, { method: 'POST', body: { body, parentId } })).id;
}
export async function setClusterPostReaction(postId: string, feeling: string | null): Promise<void> {
  await request(`/api/hevra/posts/${encodeURIComponent(postId)}/reaction`, { method: 'PUT', body: { feeling } });
}
export async function toggleClusterCommentReaction(commentId: string, liked: boolean): Promise<boolean> {
  const result = await request<{ liked?: unknown }>(`/api/hevra/comments/${encodeURIComponent(commentId)}/reaction`, { method: 'POST', body: { liked } });
  if (typeof result.liked !== 'boolean') throw new Error('Sunucu yorum beğeni durumunu döndürmedi.');
  return result.liked;
}

import { request, unwrapData, withPage } from './client';
import { mapMoment, mapPage } from './mappers';
import type { LocalMoment, MomentDraft, MomentFeedOptions, Page } from './types';

function feedPath(options: MomentFeedOptions = {}) {
  const query = new URLSearchParams();
  if (options.cursor) query.set('cursor', options.cursor);
  if (options.limit) query.set('limit', String(options.limit));
  if (options.visibility) query.set('visibility', options.visibility);
  if (options.authorId) query.set('authorId', options.authorId);
  if (options.authorName) query.set('authorName', options.authorName);
  if (options.types?.length) query.set('types', options.types.join(','));
  const value = query.toString();
  return `/api/moments${value ? `?${value}` : ''}`;
}
export async function listMomentPage(options: MomentFeedOptions = {}): Promise<Page<LocalMoment>> { return mapPage(await request(feedPath(options)), mapMoment); }
export async function listMoments(options: MomentFeedOptions = {}): Promise<LocalMoment[]> { return (await listMomentPage(options)).items; }
export async function listActiveMoments(options: MomentFeedOptions = {}): Promise<LocalMoment[]> { return listMoments(options); }
export async function getMoment(id: string): Promise<LocalMoment> { return mapMoment(await request(`/api/moments/${encodeURIComponent(id)}`)); }
export async function createContent(type: LocalMoment['type'], draft: MomentDraft, clusterId?: string): Promise<string> {
  if (type === 'hevra_post') throw new Error('HEVRA gönderileri createClusterPost ile paylaşılmalı.');
  const visibility = draft.visibility === 'nearby' ? 'public' : draft.visibility === 'friends' ? 'followers' : 'private';
  const expiresAt = type === 'moment'
    ? new Date(Date.now() + (draft.lifetime === 'tonight' ? 6 : 24) * 60 * 60 * 1000).toISOString()
    : null;
  const moment = mapMoment(await request('/api/moments', { method: 'POST', body: {
    body: draft.caption, mediaUrl: draft.mediaUri, mediaLabel: draft.mediaLabel, atmosphere: draft.atmosphere,
    visibility, type, expiresAt, location: draft.location, locationScope: draft.locationScope,
    music: draft.music, musicUri: draft.musicUri, musicStart: draft.musicStart,
  } }));
  return moment.id;
}
export async function deleteMoment(id: string): Promise<void> {
  await request(`/api/moments/${encodeURIComponent(id)}`, { method: 'DELETE' });
}
export async function getComposerDraft(): Promise<MomentDraft | null> {
  const response = await request<unknown>('/api/drafts/composer');
  if (!response || typeof response !== 'object') return null;
  const source = response as Record<string, unknown>;
  // The backend explicitly returns { draft: null } when there is no draft.
  // Do not treat that response wrapper itself as a draft.
  const draft = Object.prototype.hasOwnProperty.call(source, 'draft') ? source.draft : source;
  if (!draft || typeof draft !== 'object') return null;
  const value = draft as Record<string, unknown>;
  const locationScope = value.locationScope === 'district' || value.locationScope === 'hidden' ? value.locationScope : 'nearby';
  const visibility = value.visibility === 'friends' || value.visibility === 'private' ? value.visibility : 'nearby';
  const lifetime = value.lifetime === 'tonight' || value.lifetime === 'keep' ? value.lifetime : 'today';

  return {
    caption: typeof value.caption === 'string' ? value.caption : '',
    atmosphere: typeof value.atmosphere === 'string' ? value.atmosphere : 'sakin',
    lifetime,
    locationScope,
    mediaLabel: typeof value.mediaLabel === 'string' ? value.mediaLabel : undefined,
    mediaUri: typeof value.mediaUri === 'string' ? value.mediaUri : undefined,
    music: typeof value.music === 'string' ? value.music : 'Golden hour · yaşamak',
    musicUri: typeof value.musicUri === 'string' ? value.musicUri : undefined,
    musicStart: typeof value.musicStart === 'number' ? value.musicStart : 0,
    visibility,
    location: typeof value.location === 'string' ? value.location : undefined,
  };
}
export async function saveComposerDraft(draft: MomentDraft): Promise<void> { await request('/api/drafts/composer', { method: 'PUT', body: draft }); }
export async function cancelComposerDraft(): Promise<void> { await request('/api/drafts/composer', { method: 'DELETE' }); }
export async function hideMoment(id: string): Promise<void> { await request(`/api/moments/${encodeURIComponent(id)}/hide`, { method: 'POST' }); }
export async function markMomentViewed(id: string): Promise<void> { await request(`/api/moments/${encodeURIComponent(id)}/view`, { method: 'POST' }); }
export async function listViewedMoments(): Promise<string[]> {
  const response = await request<unknown>('/api/moments/views');
  const ids = Array.isArray(response) ? response : (response as { items?: unknown[] }).items ?? [];
  return ids.filter((id): id is string => typeof id === 'string');
}
export async function getMockStoryViewers(momentId: string): Promise<string[]> {
  const response = await request<unknown>(`/api/moments/${encodeURIComponent(momentId)}/viewers`);
  const items = Array.isArray(response) ? response : (response as { items?: unknown[] }).items ?? [];
  return items.filter((value): value is string => typeof value === 'string');
}
export async function getReaction(momentId: string): Promise<string | null> {
  const response = unwrapData<{ feeling?: unknown }>(await request(`/api/moments/${encodeURIComponent(momentId)}/reaction`));
  return typeof response.feeling === 'string' ? response.feeling : null;
}
export async function setReaction(momentId: string, feeling: string | null): Promise<void> { await request(`/api/moments/${encodeURIComponent(momentId)}/reaction`, { method: 'PUT', body: { feeling } }); }
export async function getMomentEngagement(momentId: string): Promise<{ reactions: number; comments: number }> {
  const data = unwrapData<{ reactions?: unknown; comments?: unknown }>(await request(`/api/moments/${encodeURIComponent(momentId)}/engagement`));
  return { reactions: typeof data.reactions === 'number' ? data.reactions : 0, comments: typeof data.comments === 'number' ? data.comments : 0 };
}
export { withPage };

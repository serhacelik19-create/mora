import { request, withPage } from './client';
import { mapComment, mapPage } from './mappers';
import type { LocalComment, Page, PageParams } from './types';

export async function listComments(momentId: string, page: PageParams = {}): Promise<LocalComment[]> { return (await listCommentPage(momentId, page)).items; }
export async function listCommentPage(momentId: string, page: PageParams = {}): Promise<Page<LocalComment>> { return mapPage(await request(withPage(`/api/moments/${encodeURIComponent(momentId)}/comments`, page)), mapComment); }
export async function addComment(momentId: string, body: string, parentId: string | null = null): Promise<string> { return mapComment(await request(`/api/moments/${encodeURIComponent(momentId)}/comments`, { method: 'POST', body: { body, parentId } })).id; }
export async function hasCommentReaction(commentId: string): Promise<boolean> { return Boolean((await request<{ liked?: unknown }>(`/api/comments/${encodeURIComponent(commentId)}/reaction`)).liked); }
export async function toggleCommentReaction(commentId: string): Promise<boolean> { return Boolean((await request<{ liked?: unknown }>(`/api/comments/${encodeURIComponent(commentId)}/reaction`, { method: 'POST' })).liked); }

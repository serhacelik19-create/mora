import { request, withPage } from './client';
import { mapConversation, mapMessage, mapPage } from './mappers';
import type { LocalConversation, LocalMessage, Page, PageParams } from './types';

export async function listConversations(page: PageParams = {}): Promise<LocalConversation[]> { const data = await request<unknown>(withPage('/api/conversations', page)); return mapPage(data, mapConversation).items; }
export async function listMessages(conversationId: string, page: PageParams = {}): Promise<LocalMessage[]> { return (await listMessagePage(conversationId, page)).items; }
export async function listMessagePage(conversationId: string, page: PageParams = {}): Promise<Page<LocalMessage>> { return mapPage(await request(withPage(`/api/conversations/${encodeURIComponent(conversationId)}/messages`, page)), mapMessage); }
export async function saveMessage(conversationId: string, body: string): Promise<LocalMessage> { return mapMessage(await request(`/api/conversations/${encodeURIComponent(conversationId)}/messages`, { method: 'POST', body: { body } })); }
export async function deleteMessage(id: string): Promise<void> { await request(`/api/messages/${encodeURIComponent(id)}`, { method: 'DELETE' }); }
export async function deleteConversation(id: string): Promise<void> { await request(`/api/conversations/${encodeURIComponent(id)}`, { method: 'DELETE' }); }
export async function markConversationRead(id: string): Promise<void> { await request(`/api/conversations/${encodeURIComponent(id)}/read`, { method: 'POST' }); }
export async function toggleMessageReaction(id: string, reaction?: string): Promise<string | null> { const data = await request<{ reaction?: unknown }>(`/api/messages/${encodeURIComponent(id)}/reaction`, { method: 'POST', body: { reaction } }); return typeof data.reaction === 'string' ? data.reaction : null; }

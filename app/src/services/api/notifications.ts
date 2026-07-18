import { request, withPage } from './client';
import { mapNotification, mapPage } from './mappers';
import type { LocalNotification, Page, PageParams } from './types';

export async function listNotifications(page: PageParams = {}): Promise<LocalNotification[]> { return (await listNotificationPage(page)).items; }
export async function listNotificationPage(page: PageParams = {}): Promise<Page<LocalNotification>> { return mapPage(await request(withPage('/api/notifications', page)), mapNotification); }
export async function markNotificationsRead(): Promise<void> { await request('/api/notifications/read', { method: 'POST' }); }

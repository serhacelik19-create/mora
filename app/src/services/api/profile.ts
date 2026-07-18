import { request } from './client';
import { mapPrivacy, mapProfile, mapShelf } from './mappers';
import type { LocalPrivacy, LocalProfile, LocalShelf } from './types';

export async function getLocalProfile(): Promise<LocalProfile> { return mapProfile(await request('/api/me')); }
export async function saveLocalProfile(profile: Partial<LocalProfile>): Promise<LocalProfile> {
  return mapProfile(await request('/api/me', { method: 'PATCH', body: {
    name: profile.name, bio: profile.bio, avatarUrl: profile.avatarUri, mood: profile.mood,
    auraColors: profile.auraColors, theme: profile.theme, fontFamily: profile.fontFamily,
    audioAura: profile.audioAura, hapticsLevel: profile.hapticsLevel, soundscape: profile.soundscape,
    hideOnlineStatus: profile.hideOnlineStatus, readReceipts: profile.readReceipts, hevraInvites: profile.hevraInvites,
    disableComments: profile.disableComments, metricFreeMode: profile.metricFreeMode, dndEnabled: profile.dndEnabled,
    dailySummaryOnly: profile.dailySummaryOnly, autoArchive: profile.autoArchive, saveToCameraRoll: profile.saveToCameraRoll,
  } }));
}
// These endpoints are intentionally remote-only. The backend must implement
// them before the associated settings screens are enabled in production.
export async function getPrivacy(): Promise<LocalPrivacy> { return mapPrivacy(await request('/api/me/privacy')); }
export async function savePrivacy(privacy: LocalPrivacy): Promise<LocalPrivacy> { return mapPrivacy(await request('/api/me/privacy', { method: 'PUT', body: privacy })); }
export async function listShelves(): Promise<LocalShelf[]> {
  const response = await request<unknown>('/api/me/shelves');
  const items = Array.isArray(response) ? response : (response as { items?: unknown[] }).items ?? [];
  return items.map(mapShelf);
}
export async function saveShelves(shelves: LocalShelf[]): Promise<LocalShelf[]> {
  const response = await request<unknown>('/api/me/shelves', { method: 'PUT', body: { shelves } });
  const items = Array.isArray(response) ? response : (response as { items?: unknown[] }).items ?? shelves;
  return items.map(mapShelf);
}

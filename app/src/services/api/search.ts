import { request, withPage } from './client';
import { mapHevra, mapMoment, mapPage, mapProfile } from './mappers';
import type { LocalHevra, LocalMoment, LocalProfile, Page, PageParams } from './types';

export type SearchResult = { profiles: LocalProfile[]; moments: LocalMoment[]; hevras: LocalHevra[]; nextCursor: string | null };
export async function search(query: string, page: PageParams = {}): Promise<SearchResult> {
  const path = withPage(`/api/search?q=${encodeURIComponent(query.trim())}`, page);
  const response = await request<Record<string, unknown>>(path);
  const data = response.data && typeof response.data === 'object' ? response.data as Record<string, unknown> : response;
  return {
    profiles: (Array.isArray(data.profiles) ? data.profiles : []).map(mapProfile),
    moments: (Array.isArray(data.moments) ? data.moments : []).map(mapMoment),
    hevras: (Array.isArray(data.hevras) ? data.hevras : []).map(mapHevra),
    nextCursor: typeof data.nextCursor === 'string' ? data.nextCursor : typeof data.next_cursor === 'string' ? data.next_cursor : null,
  };
}

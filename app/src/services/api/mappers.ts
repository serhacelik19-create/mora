import type { ClusterPost, LocalComment, LocalConversation, LocalHevra, LocalMessage, LocalMoment, LocalNotification, LocalPrivacy, LocalProfile, LocalShelf, Page } from './types';

type RecordValue = Record<string, unknown>;

function record(value: unknown): RecordValue {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Sunucudan geçersiz veri geldi.');
  const source = value as RecordValue;
  return source.data && typeof source.data === 'object' && !Array.isArray(source.data) ? source.data as RecordValue : source;
}
function str(value: unknown, fallback = '') { return typeof value === 'string' ? value : fallback; }
function nullableStr(value: unknown) { return typeof value === 'string' ? value : null; }
function bool(value: unknown, fallback = false) { return typeof value === 'boolean' ? value : fallback; }
function number(value: unknown, fallback = 0) { return typeof value === 'number' && Number.isFinite(value) ? value : fallback; }
function array(value: unknown) { return Array.isArray(value) ? value : []; }
function visibility(value: unknown): 'nearby' | 'friends' | 'private' { return value === 'friends' || value === 'private' ? value : 'nearby'; }

export function mapPage<T>(value: unknown, mapper: (item: unknown) => T): Page<T> {
  if (Array.isArray(value)) return { items: value.map(mapper), nextCursor: null };
  if (!value || typeof value !== 'object') throw new Error('Sunucudan geçersiz sayfa verisi geldi.');
  const body = value as RecordValue;
  const source = array(body.items ?? body.data);
  const page = body.page && typeof body.page === 'object' ? body.page as RecordValue : {};
  return { items: source.map(mapper), nextCursor: nullableStr(body.nextCursor ?? body.next_cursor ?? page.nextCursor ?? page.next_cursor) };
}

export function mapProfile(value: unknown): LocalProfile {
  const raw = record(value);
  const preferences = raw.preferences && typeof raw.preferences === 'object' && !Array.isArray(raw.preferences) ? raw.preferences as RecordValue : {};
  return {
    id: str(raw.id), name: str(raw.name ?? raw.displayName), username: str(raw.username), email: nullableStr(raw.email) ?? undefined,
    bio: str(raw.bio), mood: str(raw.mood), avatarUri: nullableStr(raw.avatarUri ?? raw.avatar_uri ?? raw.avatarUrl),
    auraColors: (() => { const colors = array(raw.auraColors ?? raw.aura_colors).filter((entry): entry is string => typeof entry === 'string'); return colors.length === 3 ? [colors[0], colors[1], colors[2]] as const : null; })(),
    theme: nullableStr(raw.theme) ?? undefined, fontFamily: nullableStr(raw.fontFamily ?? raw.font_family) ?? undefined,
    audioAura: nullableStr(preferences.audioAura) ?? undefined, hapticsLevel: nullableStr(preferences.hapticsLevel) ?? undefined, soundscape: nullableStr(preferences.soundscape) ?? undefined,
    hideOnlineStatus: typeof preferences.hideOnlineStatus === 'boolean' ? preferences.hideOnlineStatus : undefined,
    readReceipts: typeof preferences.readReceipts === 'boolean' ? preferences.readReceipts : undefined,
    hevraInvites: nullableStr(preferences.hevraInvites) ?? undefined, disableComments: typeof preferences.disableComments === 'boolean' ? preferences.disableComments : undefined,
    metricFreeMode: typeof preferences.metricFreeMode === 'boolean' ? preferences.metricFreeMode : undefined, dndEnabled: typeof preferences.dndEnabled === 'boolean' ? preferences.dndEnabled : undefined,
    dailySummaryOnly: typeof preferences.dailySummaryOnly === 'boolean' ? preferences.dailySummaryOnly : undefined, autoArchive: typeof preferences.autoArchive === 'boolean' ? preferences.autoArchive : undefined,
    saveToCameraRoll: typeof preferences.saveToCameraRoll === 'boolean' ? preferences.saveToCameraRoll : undefined,
  };
}
export function mapPrivacy(value: unknown): LocalPrivacy {
  const raw = record(value);
  return { isPrivate: bool(raw.isPrivate ?? raw.is_private), messageRequests: bool(raw.messageRequests ?? raw.message_requests, true), discoverable: bool(raw.discoverable, true) };
}
export function mapShelf(value: unknown): LocalShelf {
  const raw = record(value);
  return { id: str(raw.id), icon: str(raw.icon), position: number(raw.position), title: str(raw.title), detail: str(raw.detail) };
}
export function mapMoment(value: unknown): LocalMoment {
  const raw = record(value);
  const author = raw.author && typeof raw.author === 'object' ? raw.author as RecordValue : {};
  const type = str(raw.type, 'post');
  return {
    id: str(raw.id), authorProfileId: nullableStr(raw.authorProfileId ?? raw.author_profile_id ?? author.id), authorName: str(raw.authorName ?? raw.author_name ?? author.name),
    authorInitial: str(raw.authorInitial ?? raw.author_initial ?? author.initial ?? (typeof author.name === 'string' ? author.name.slice(0, 1) : '')), authorSubtitle: str(raw.authorSubtitle ?? raw.author_subtitle ?? author.subtitle),
    caption: str(raw.caption ?? raw.body), location: str(raw.location), music: str(raw.music), title: str(raw.title ?? raw.body), visibility: visibility(raw.visibility),
    createdAt: str(raw.createdAt ?? raw.created_at), expiresAt: nullableStr(raw.expiresAt ?? raw.expires_at), atmosphere: str(raw.atmosphere, 'sakin'),
    locationScope: str(raw.locationScope ?? raw.location_scope, 'nearby'), mediaLabel: nullableStr(raw.mediaLabel ?? raw.media_label), mediaUri: nullableStr(raw.mediaUri ?? raw.media_uri ?? raw.mediaUrl),
    type: type === 'moment' || type === 'hevra_post' ? type : 'post', clusterId: nullableStr(raw.clusterId ?? raw.cluster_id), lifecycle: raw.lifecycle === 'archived' ? 'archived' : 'active',
    musicUri: nullableStr(raw.musicUri ?? raw.music_uri), musicStart: typeof raw.musicStart === 'number' ? raw.musicStart : typeof raw.music_start === 'number' ? raw.music_start : null,
  };
}
export function mapComment(value: unknown): LocalComment {
  const raw = record(value);
  const author = raw.author && typeof raw.author === 'object' ? raw.author as RecordValue : {};
  return { id: str(raw.id), authorProfileId: nullableStr(raw.authorProfileId ?? raw.author_profile_id ?? author.id), authorName: str(raw.authorName ?? raw.author_name ?? author.name), body: str(raw.body), createdAt: str(raw.createdAt ?? raw.created_at), parentId: nullableStr(raw.parentId ?? raw.parent_id), reactionCount: number(raw.reactionCount ?? raw.reaction_count), reactedByMe: bool(raw.reactedByMe ?? raw.reacted_by_me ?? raw.liked) };
}
export function mapHevra(value: unknown): LocalHevra {
  const raw = record(value);
  return { id: str(raw.id), title: str(raw.title), label: str(raw.label), members: str(raw.members ?? (typeof raw.memberCount === 'number' ? `${raw.memberCount} kişi` : '')), description: str(raw.description), colorStart: str(raw.colorStart ?? raw.color_start), colorEnd: str(raw.colorEnd ?? raw.color_end), joined: bool(raw.joined) };
}
export function mapClusterPost(value: unknown): ClusterPost {
  const raw = record(value);
  const author = raw.author && typeof raw.author === 'object' ? raw.author as RecordValue : {};
  return { id: str(raw.id), clusterId: str(raw.clusterId ?? raw.cluster_id), authorProfileId: nullableStr(raw.authorProfileId ?? raw.author_profile_id ?? author.id), authorName: str(raw.authorName ?? raw.author_name ?? author.name), body: str(raw.body ?? raw.caption), atmosphere: str(raw.atmosphere, 'sakin'), createdAt: str(raw.createdAt ?? raw.created_at), mediaUri: nullableStr(raw.mediaUri ?? raw.media_uri ?? raw.mediaUrl), reactionCount: number(raw.reactionCount ?? raw.reaction_count), commentCount: number(raw.commentCount ?? raw.comment_count), reactedByMe: bool(raw.reactedByMe ?? raw.reacted_by_me) };
}
export function mapMessage(value: unknown): LocalMessage {
  const raw = record(value);
  const sender = raw.sender && typeof raw.sender === 'object' ? raw.sender as RecordValue : {};
  return { id: str(raw.id), senderProfileId: nullableStr(raw.senderProfileId ?? raw.sender_profile_id ?? raw.senderId ?? raw.sender_id), recipientProfileId: nullableStr(raw.recipientProfileId ?? raw.recipient_profile_id), senderName: bool(raw.isMine) ? 'sen' : str(raw.senderName ?? raw.sender_name ?? sender.name), body: str(raw.body), createdAt: str(raw.createdAt ?? raw.created_at), status: str(raw.status, raw.readAt ?? raw.read_at ? 'read' : 'sent'), reaction: nullableStr(raw.reaction) };
}
export function mapConversation(value: unknown): LocalConversation {
  const raw = record(value);
  return { id: str(raw.id), name: str(raw.name), initial: str(raw.initial), color: str(raw.color), message: str(raw.message ?? raw.lastMessage), time: str(raw.time ?? raw.lastMessageAt), unread: bool(raw.unread) };
}
export function mapNotification(value: unknown): LocalNotification {
  const raw = record(value);
  return { id: str(raw.id), actorProfileId: nullableStr(raw.actorProfileId ?? raw.actor_profile_id), title: str(raw.title ?? raw.kind), body: str(raw.body), createdAt: str(raw.createdAt ?? raw.created_at), isRead: Boolean(raw.readAt ?? raw.read_at) || bool(raw.isRead ?? raw.is_read) };
}

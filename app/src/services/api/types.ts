export type PageParams = {
  cursor?: string;
  limit?: number;
};

export type Page<T> = {
  items: T[];
  nextCursor: string | null;
};

export type SessionUser = {
  id: string;
  email: string;
  name?: string;
  username?: string;
};

export type AuthSession = {
  user: SessionUser;
  accessToken: string;
  refreshToken?: string;
};

export type LocalProfile = {
  id?: string;
  name: string;
  username: string;
  email?: string;
  bio: string;
  mood: string;
  avatarUri?: string | null;
  auraColors?: readonly [string, string, string] | null;
  theme?: string;
  fontFamily?: string;
  audioAura?: string;
  hapticsLevel?: string;
  soundscape?: string;
  hideOnlineStatus?: boolean;
  readReceipts?: boolean;
  hevraInvites?: string;
  disableComments?: boolean;
  metricFreeMode?: boolean;
  dndEnabled?: boolean;
  dailySummaryOnly?: boolean;
  autoArchive?: boolean;
  saveToCameraRoll?: boolean;
};

export type LocalPrivacy = {
  isPrivate: boolean;
  messageRequests: boolean;
  discoverable: boolean;
};

export type LocalShelf = {
  id: string;
  icon: string;
  position: number;
  title: string;
  detail: string;
};

export type MomentDraft = {
  atmosphere: string;
  caption: string;
  location?: string;
  locationScope: 'nearby' | 'district' | 'hidden';
  mediaLabel?: string;
  mediaUri?: string;
  music: string;
  musicUri?: string;
  musicStart?: number;
  visibility: 'nearby' | 'friends' | 'private';
  lifetime: 'tonight' | 'today' | 'keep';
};

export type LocalMoment = {
  id: string;
  authorProfileId?: string | null;
  authorName: string;
  authorInitial: string;
  authorSubtitle: string;
  caption: string;
  location: string;
  music: string;
  title: string;
  visibility: 'nearby' | 'friends' | 'private';
  createdAt: string;
  expiresAt: string | null;
  atmosphere: string;
  locationScope: string;
  mediaLabel?: string | null;
  mediaUri?: string | null;
  lifecycle: 'active' | 'archived';
  type: 'moment' | 'post' | 'hevra_post';
  clusterId?: string | null;
  musicUri?: string | null;
  musicStart?: number | null;
};

export type MomentFeedOptions = PageParams & {
  visibility?: string;
  authorId?: string;
  authorName?: string;
  types?: LocalMoment['type'][];
  includeArchived?: boolean;
};

export type LocalComment = {
  id: string;
  authorProfileId?: string | null;
  authorName: string;
  body: string;
  createdAt: string;
  parentId: string | null;
  reactionCount?: number;
  reactedByMe?: boolean;
};

export type LocalHevra = {
  id: string;
  title: string;
  label: string;
  members: string;
  description: string;
  colorStart: string;
  colorEnd: string;
  joined?: boolean;
};

export type ClusterPost = {
  id: string;
  clusterId: string;
  authorProfileId?: string | null;
  authorName: string;
  body: string;
  atmosphere: string;
  createdAt: string;
  mediaUri: string | null;
  reactionCount?: number;
  commentCount?: number;
  reactedByMe?: boolean;
};

export type LocalMessage = {
  id: string;
  senderProfileId?: string | null;
  recipientProfileId?: string | null;
  senderName: string;
  body: string;
  createdAt: string;
  status: string;
  reaction?: string | null;
};

export type LocalConversation = {
  id: string;
  name: string;
  initial: string;
  color: string;
  message: string;
  time: string;
  unread: boolean;
};

export type LocalNotification = {
  id: string;
  actorProfileId?: string | null;
  title: string;
  body: string;
  createdAt: string;
  isRead: boolean;
};

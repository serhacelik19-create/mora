import 'dotenv/config';
import express from 'express';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { config } from './config.js';
import { pool, query, transaction } from './db.js';
import { ApiError, asyncRoute, errorHandler, page, requireAuth, type AuthenticatedRequest } from './http.js';
import { sendPasswordReset } from './mail.js';
import { createOpaqueToken, hashPassword, hashToken, verifyPassword } from './security.js';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
const mediaDirectory = resolve(process.cwd(), config.MEDIA_STORAGE_PATH);
const imageFormats: Record<string, { extension: string; contentType: string }> = {
  'image/jpeg': { extension: 'jpg', contentType: 'image/jpeg' },
  'image/png': { extension: 'png', contentType: 'image/png' },
  'image/webp': { extension: 'webp', contentType: 'image/webp' },
  'image/heic': { extension: 'heic', contentType: 'image/heic' },
  'image/heif': { extension: 'heif', contentType: 'image/heif' },
};

// Development adapter: consumers persist only the returned URL, so this can be
// replaced by an S3-compatible object store later without changing API contracts.
app.use('/media', express.static(mediaDirectory, {
  fallthrough: false,
  immutable: true,
  maxAge: '30d',
  setHeaders: (res) => res.setHeader('X-Content-Type-Options', 'nosniff'),
}));
app.use(express.json({ limit: '1mb', strict: true }));
app.use((req, res, next) => {
  const origin = req.header('origin');
  if (origin && !config.clientOrigins.includes(origin)) return res.status(403).json({ error: { code: 'ORIGIN_DENIED', message: 'Bu istemci kaynağına izin verilmiyor.' } });
  if (origin) res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

const email = z.string().trim().toLowerCase().email().max(254);
const password = z.string().min(8).max(128).regex(/[a-z]/i).regex(/\d/);
const username = z.string().trim().toLowerCase().regex(/^[a-z0-9_]{3,24}$/);
const id = z.string().uuid();
const mediaUrl = z.string().url().max(2048).nullable().optional();
const profileShape = `id, email, username, name, bio, mood, avatar_url AS "avatarUrl",
  aura_colors AS "auraColors", theme, font_family AS "fontFamily", preferences,
  created_at AS "createdAt"`;

function momentAuthorShape() {
  return `json_build_object('id',p.id,'username',p.username,'name',p.name,
    'initial',left(p.name,1),'subtitle','', 'avatarUrl',p.avatar_url)`;
}

function actor(req: AuthenticatedRequest) {
  if (!req.actor) throw new ApiError(401, 'UNAUTHENTICATED', 'Oturum açmalısın.');
  return req.actor;
}

async function createSession(profileId: string) {
  const token = createOpaqueToken();
  await query('INSERT INTO sessions(profile_id, token_hash, expires_at) VALUES ($1, $2, now() + interval \'30 days\')', [profileId, hashToken(token)]);
  return token;
}

async function hevraMembership(profileId: string, hevraId: string) {
  const { rows } = await query<{ role: string }>('SELECT role FROM hevra_memberships WHERE hevra_id = $1 AND profile_id = $2', [hevraId, profileId]);
  return rows[0]?.role ?? null;
}

async function assertHevraReadable(profileId: string, hevraId: string) {
  const { rows } = await query<{ is_private: boolean; owner_id: string }>('SELECT is_private, owner_id FROM hevras WHERE id = $1', [hevraId]);
  const hevra = rows[0];
  if (!hevra) throw new ApiError(404, 'NOT_FOUND', 'HEVRA bulunamadı.');
  if (hevra.is_private && hevra.owner_id !== profileId && !(await hevraMembership(profileId, hevraId))) throw new ApiError(403, 'FORBIDDEN', 'Bu HEVRA’yı görme iznin yok.');
  return hevra;
}

async function assertHevraMember(profileId: string, hevraId: string) {
  await assertHevraReadable(profileId, hevraId);
  if (!(await hevraMembership(profileId, hevraId))) throw new ApiError(403, 'MEMBERSHIP_REQUIRED', 'Bu işlem için HEVRA’ya katılmalısın.');
}

app.get('/health', (_req, res) => res.json({ ok: true }));

app.post('/api/media/images', requireAuth, express.raw({
  type: (req) => Boolean(imageFormats[req.headers['content-type']?.split(';')[0].trim().toLowerCase() ?? '']),
  limit: '10mb',
}), asyncRoute(async (req, res) => {
  const contentType = req.headers['content-type']?.split(';')[0].trim().toLowerCase() ?? '';
  const format = imageFormats[contentType];
  if (!format) throw new ApiError(415, 'UNSUPPORTED_MEDIA', 'JPEG, PNG, WebP veya HEIC fotoğraf yüklemelisin.');
  if (!Buffer.isBuffer(req.body) || req.body.length === 0) throw new ApiError(400, 'EMPTY_MEDIA', 'Yüklenecek bir fotoğraf bulunamadı.');

  await mkdir(mediaDirectory, { recursive: true });
  const filename = `${randomUUID()}.${format.extension}`;
  await writeFile(resolve(mediaDirectory, filename), req.body, { flag: 'wx' });
  const origin = `${req.protocol}://${req.get('host')}`;
  res.status(201).json({ data: { url: `${origin}/media/${filename}`, contentType: format.contentType } });
}));

app.post('/auth/signup', asyncRoute(async (req, res) => {
  const input = z.object({ email, password, username, name: z.string().trim().min(1).max(80) }).parse(req.body);
  const result = await transaction(async (client) => {
    const { rows } = await client.query<{ id: string; email: string; username: string; name: string }>(
      'INSERT INTO profiles(email, username, name, password_hash) VALUES($1,$2,$3,$4) RETURNING id,email,username,name',
      [input.email, input.username, input.name, await hashPassword(input.password)],
    );
    const token = createOpaqueToken();
    await client.query('INSERT INTO sessions(profile_id, token_hash, expires_at) VALUES ($1,$2,now() + interval \'30 days\')', [rows[0].id, hashToken(token)]);
    return { user: rows[0], access_token: token };
  });
  res.status(201).json(result);
}));

app.post('/auth/signin', asyncRoute(async (req, res) => {
  const input = z.object({ email, password }).parse(req.body);
  const { rows } = await query<{ id: string; email: string; username: string; name: string; password_hash: string }>('SELECT id,email,username,name,password_hash FROM profiles WHERE email = $1', [input.email]);
  const profile = rows[0];
  if (!profile || !(await verifyPassword(input.password, profile.password_hash))) throw new ApiError(401, 'INVALID_CREDENTIALS', 'E-posta veya şifre hatalı.');
  const accessToken = await createSession(profile.id);
  res.json({ user: { id: profile.id, email: profile.email, username: profile.username, name: profile.name }, access_token: accessToken });
}));

app.post('/auth/signout', requireAuth, asyncRoute(async (req, res) => {
  const token = req.header('authorization')!.slice(7).trim();
  await query('UPDATE sessions SET revoked_at = now() WHERE token_hash = $1', [hashToken(token)]);
  res.sendStatus(204);
}));

app.post('/auth/password/reset-request', asyncRoute(async (req, res) => {
  const { email: address } = z.object({ email }).parse(req.body);
  const { rows } = await query<{ id: string; email: string }>('SELECT id,email FROM profiles WHERE email = $1', [address]);
  // Always return 202 so an attacker cannot enumerate accounts.
  if (rows[0]) {
    const token = createOpaqueToken();
    await transaction(async (client) => {
      await client.query('UPDATE password_reset_tokens SET used_at = now() WHERE profile_id = $1 AND used_at IS NULL', [rows[0].id]);
      await client.query('INSERT INTO password_reset_tokens(profile_id, token_hash, expires_at) VALUES($1,$2,now() + interval \'30 minutes\')', [rows[0].id, hashToken(token)]);
    });
    await sendPasswordReset(rows[0].email, token);
  }
  res.status(202).json({ message: 'Eğer hesap varsa sıfırlama bağlantısı gönderildi.' });
}));

app.post('/auth/password/reset', asyncRoute(async (req, res) => {
  const input = z.object({ email, token: z.string().min(20).max(200), password }).parse(req.body);
  await transaction(async (client) => {
    const found = await client.query<{ profile_id: string }>(
      `SELECT t.profile_id FROM password_reset_tokens t JOIN profiles p ON p.id=t.profile_id
       WHERE p.email=$1 AND t.token_hash=$2 AND t.used_at IS NULL AND t.expires_at > now() FOR UPDATE`, [input.email, hashToken(input.token)],
    );
    if (!found.rows[0]) throw new ApiError(400, 'INVALID_RESET_TOKEN', 'Sıfırlama bağlantısı geçersiz veya süresi dolmuş.');
    const profileId = found.rows[0].profile_id;
    await client.query('UPDATE profiles SET password_hash=$1, updated_at=now() WHERE id=$2', [await hashPassword(input.password), profileId]);
    await client.query('UPDATE password_reset_tokens SET used_at=now() WHERE profile_id=$1 AND used_at IS NULL', [profileId]);
    await client.query('UPDATE sessions SET revoked_at=now() WHERE profile_id=$1 AND revoked_at IS NULL', [profileId]);
  });
  res.sendStatus(204);
}));

app.get('/api/me', requireAuth, asyncRoute(async (req, res) => {
  const { rows } = await query(`SELECT ${profileShape} FROM profiles WHERE id=$1`, [actor(req).id]);
  res.json({ data: rows[0] });
}));

app.patch('/api/me', requireAuth, asyncRoute(async (req, res) => {
  const input = z.object({
    name: z.string().trim().min(1).max(80).optional(), bio: z.string().trim().max(500).optional(), avatarUrl: mediaUrl,
    mood: z.string().trim().max(120).optional(), auraColors: z.array(z.string().regex(/^#[0-9a-f]{6}$/i)).length(3).optional(),
    theme: z.string().trim().max(40).optional(), fontFamily: z.string().trim().max(80).optional(),
    audioAura: z.string().trim().max(80).optional(), hapticsLevel: z.string().trim().max(40).optional(), soundscape: z.string().trim().max(80).optional(),
    hideOnlineStatus: z.boolean().optional(), readReceipts: z.boolean().optional(), hevraInvites: z.string().trim().max(40).optional(),
    disableComments: z.boolean().optional(), metricFreeMode: z.boolean().optional(), dndEnabled: z.boolean().optional(),
    dailySummaryOnly: z.boolean().optional(), autoArchive: z.boolean().optional(), saveToCameraRoll: z.boolean().optional(),
  }).strict().parse(req.body);
  const preferences = Object.fromEntries(Object.entries({
    audioAura: input.audioAura, hapticsLevel: input.hapticsLevel, soundscape: input.soundscape,
    hideOnlineStatus: input.hideOnlineStatus, readReceipts: input.readReceipts, hevraInvites: input.hevraInvites,
    disableComments: input.disableComments, metricFreeMode: input.metricFreeMode, dndEnabled: input.dndEnabled,
    dailySummaryOnly: input.dailySummaryOnly, autoArchive: input.autoArchive, saveToCameraRoll: input.saveToCameraRoll,
  }).filter(([, value]) => value !== undefined));
  const { rows } = await query(
    `UPDATE profiles SET name=COALESCE($1,name), bio=COALESCE($2,bio), avatar_url=COALESCE($3,avatar_url),
       mood=COALESCE($4,mood), aura_colors=COALESCE($5::jsonb,aura_colors), theme=COALESCE($6,theme), font_family=COALESCE($7,font_family),
       preferences=preferences || $8::jsonb, updated_at=now() WHERE id=$9 RETURNING ${profileShape}`,
    [input.name ?? null, input.bio ?? null, input.avatarUrl ?? null, input.mood ?? null, input.auraColors ? JSON.stringify(input.auraColors) : null, input.theme ?? null, input.fontFamily ?? null, JSON.stringify(preferences), actor(req).id],
  );
  res.json({ data: rows[0] });
}));

app.get('/api/moments', requireAuth, asyncRoute(async (req, res) => {
  const { limit, cursor } = page(req);
  const filters = z.object({
    authorId: id.optional(),
    visibility: z.enum(['nearby', 'friends', 'private', 'public', 'followers']).optional(),
    types: z.string().max(64).optional(),
  }).parse(req.query);
  const requestedTypes = filters.types ? filters.types.split(',').filter((value) => value === 'moment' || value === 'post') : [];
  const requestedVisibility = filters.visibility === 'nearby' ? 'public'
    : filters.visibility === 'friends' ? 'followers'
      : filters.visibility ?? null;
  const { rows } = await query(
    `SELECT m.id,m.body,m.media_url AS "mediaUrl",m.media_label AS "mediaLabel",m.atmosphere,m.visibility,m.type,
      m.location,m.location_scope AS "locationScope",m.music,m.music_uri AS "musicUri",m.music_start AS "musicStart",
      m.expires_at AS "expiresAt",m.created_at AS "createdAt",
      ${momentAuthorShape()} author,
      (SELECT count(*)::int FROM moment_reactions r WHERE r.moment_id=m.id) AS "reactionCount",
      (SELECT count(*)::int FROM moment_comments c WHERE c.moment_id=m.id) AS "commentCount"
     FROM moments m JOIN profiles p ON p.id=m.author_id
     WHERE (m.visibility='public' OR m.author_id=$1)
       AND (m.expires_at IS NULL OR m.expires_at > now())
       AND NOT EXISTS(SELECT 1 FROM hidden_moments hm WHERE hm.moment_id=m.id AND hm.profile_id=$1)
       AND ($2::uuid IS NULL OR m.author_id=$2)
       AND ($3::text IS NULL OR m.visibility=$3)
       AND (cardinality($4::text[]) = 0 OR m.type = ANY($4::text[]))
       AND ($5::timestamptz IS NULL OR m.created_at < $5::timestamptz)
     ORDER BY m.created_at DESC,m.id DESC LIMIT $6`, [actor(req).id, filters.authorId ?? null, requestedVisibility, requestedTypes, cursor, limit + 1],
  );
  const next = rows.length > limit ? rows.pop() : undefined;
  res.json({ data: rows, page: { limit, nextCursor: next?.createdAt ?? null } });
}));

app.post('/api/moments', requireAuth, asyncRoute(async (req, res) => {
  const input = z.object({
    body: z.string().trim().max(2200).default(''), mediaUrl, mediaLabel: z.string().trim().max(160).nullable().optional(),
    atmosphere: z.string().trim().min(1).max(40).default('sakin'), visibility: z.enum(['public', 'followers', 'private']).default('public'),
    type: z.enum(['moment', 'post']).default('post'), expiresAt: z.string().datetime().nullable().optional(),
    location: z.string().trim().max(160).nullable().optional(), locationScope: z.enum(['nearby', 'district', 'hidden']).default('nearby'),
    music: z.string().trim().max(160).default(''), musicUri: mediaUrl, musicStart: z.number().min(0).max(86_400).nullable().optional(),
  }).parse(req.body);
  if (!input.body && !input.mediaUrl) throw new ApiError(400, 'INVALID_INPUT', 'Bir metin veya fotoğraf eklemelisin.');
  if (input.type === 'moment' && !input.expiresAt) throw new ApiError(400, 'MOMENT_EXPIRY_REQUIRED', 'An paylaşımları için bir bitiş zamanı gerekli.');
  const { rows } = await query(
    `INSERT INTO moments(author_id,body,media_url,media_label,atmosphere,visibility,type,expires_at,location,location_scope,music,music_uri,music_start)
     VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
     RETURNING id,body,media_url AS "mediaUrl",media_label AS "mediaLabel",atmosphere,visibility,type,
       location,location_scope AS "locationScope",music,music_uri AS "musicUri",music_start AS "musicStart",expires_at AS "expiresAt",created_at AS "createdAt"`,
    [actor(req).id, input.body, input.mediaUrl ?? null, input.mediaLabel ?? null, input.atmosphere, input.visibility, input.type, input.expiresAt ?? null, input.location ?? '', input.locationScope, input.music, input.musicUri ?? null, input.musicStart ?? null],
  );
  res.status(201).json({ data: { ...rows[0], author: { id: actor(req).id, name: actor(req).name, username: actor(req).username, initial: actor(req).name.slice(0, 1), subtitle: '' } } });
}));

app.delete('/api/moments/:momentId', requireAuth, asyncRoute(async (req, res) => {
  const momentId = id.parse(req.params.momentId);
  const result = await query('DELETE FROM moments WHERE id=$1 AND author_id=$2', [momentId, actor(req).id]);
  if (!result.rowCount) throw new ApiError(404, 'NOT_FOUND', 'Gönderi bulunamadı veya silme iznin yok.');
  res.sendStatus(204);
}));

app.get('/api/moments/:momentId/comments', requireAuth, asyncRoute(async (req, res) => {
  const momentId = id.parse(req.params.momentId);
  const { limit, cursor } = page(req);
  const { rows } = await query(
    `SELECT c.id,c.body,c.parent_id AS "parentId",c.created_at AS "createdAt",${momentAuthorShape()} author,
      (SELECT count(*)::int FROM comment_reactions r WHERE r.comment_id=c.id) AS "reactionCount",
      EXISTS(SELECT 1 FROM comment_reactions r WHERE r.comment_id=c.id AND r.profile_id=$1) AS liked
     FROM moment_comments c JOIN profiles p ON p.id=c.author_id WHERE c.moment_id=$2 AND ($3::timestamptz IS NULL OR c.created_at>$3::timestamptz)
     ORDER BY c.created_at ASC LIMIT $4`, [actor(req).id, momentId, cursor, limit + 1]);
  const next = rows.length > limit ? rows.pop() : undefined;
  res.json({ data: rows, page: { limit, nextCursor: next?.createdAt ?? null } });
}));

app.post('/api/moments/:momentId/comments', requireAuth, asyncRoute(async (req, res) => {
  const momentId = id.parse(req.params.momentId);
  const input = z.object({ body: z.string().trim().min(1).max(1200), parentId: id.nullable().optional() }).parse(req.body);
  const exists = await query('SELECT 1 FROM moments WHERE id=$1', [momentId]);
  if (!exists.rowCount) throw new ApiError(404, 'NOT_FOUND', 'Gönderi bulunamadı.');
  if (input.parentId) {
    const parent = await query('SELECT 1 FROM moment_comments WHERE id=$1 AND moment_id=$2', [input.parentId, momentId]);
    if (!parent.rowCount) throw new ApiError(400, 'INVALID_PARENT', 'Yanıtlanan yorum bu gönderiye ait değil.');
  }
  const { rows } = await query('INSERT INTO moment_comments(moment_id,author_id,parent_id,body) VALUES($1,$2,$3,$4) RETURNING id,body,parent_id AS "parentId",created_at AS "createdAt"', [momentId, actor(req).id, input.parentId ?? null, input.body]);
  res.status(201).json({ data: { ...rows[0], author: { id: actor(req).id, name: actor(req).name, username: actor(req).username, initial: actor(req).name.slice(0, 1), subtitle: '' }, liked: false, reactionCount: 0 } });
}));

app.get('/api/comments/:commentId/reaction', requireAuth, asyncRoute(async (req, res) => {
  const commentId = id.parse(req.params.commentId);
  const { rows } = await query<{ liked: boolean }>(
    `SELECT EXISTS(SELECT 1 FROM comment_reactions WHERE comment_id=$1 AND profile_id=$2) AS liked
     WHERE EXISTS(SELECT 1 FROM moment_comments WHERE id=$1)`, [commentId, actor(req).id],
  );
  if (!rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Yorum bulunamadı.');
  res.json({ liked: rows[0].liked });
}));

app.post('/api/comments/:commentId/reaction', requireAuth, asyncRoute(async (req, res) => {
  const commentId = id.parse(req.params.commentId);
  const existing = await query('SELECT 1 FROM moment_comments WHERE id=$1', [commentId]);
  if (!existing.rowCount) throw new ApiError(404, 'NOT_FOUND', 'Yorum bulunamadı.');
  const current = await query('SELECT 1 FROM comment_reactions WHERE comment_id=$1 AND profile_id=$2', [commentId, actor(req).id]);
  const liked = !current.rowCount;
  if (liked) await query('INSERT INTO comment_reactions(comment_id,profile_id) VALUES($1,$2)', [commentId, actor(req).id]);
  else await query('DELETE FROM comment_reactions WHERE comment_id=$1 AND profile_id=$2', [commentId, actor(req).id]);
  res.json({ liked });
}));

app.put('/api/moments/:momentId/reaction', requireAuth, asyncRoute(async (req, res) => {
  const momentId = id.parse(req.params.momentId);
  const input = z.object({ feeling: z.string().trim().max(32).nullable() }).parse(req.body);
  if (input.feeling) await query('INSERT INTO moment_reactions(moment_id,profile_id,feeling) VALUES($1,$2,$3) ON CONFLICT(moment_id,profile_id) DO UPDATE SET feeling=EXCLUDED.feeling,created_at=now()', [momentId, actor(req).id, input.feeling]);
  else await query('DELETE FROM moment_reactions WHERE moment_id=$1 AND profile_id=$2', [momentId, actor(req).id]);
  res.json({ data: { feeling: input.feeling } });
}));

app.get('/api/hevra', requireAuth, asyncRoute(async (req, res) => {
  const { limit, cursor } = page(req);
  const { rows } = await query(
    `SELECT h.id,h.title,h.description,h.label,h.color_start AS "colorStart",h.color_end AS "colorEnd",h.is_private AS "isPrivate",h.created_at AS "createdAt",
      EXISTS(SELECT 1 FROM hevra_memberships hm WHERE hm.hevra_id=h.id AND hm.profile_id=$1) AS joined,
      (SELECT count(*)::int FROM hevra_memberships hm WHERE hm.hevra_id=h.id) AS "memberCount"
     FROM hevras h WHERE (NOT h.is_private OR h.owner_id=$1 OR EXISTS(SELECT 1 FROM hevra_memberships hm WHERE hm.hevra_id=h.id AND hm.profile_id=$1))
       AND ($2::timestamptz IS NULL OR h.created_at<$2::timestamptz) ORDER BY h.created_at DESC,h.id DESC LIMIT $3`, [actor(req).id, cursor, limit + 1]);
  const next = rows.length > limit ? rows.pop() : undefined;
  res.json({ data: rows, page: { limit, nextCursor: next?.createdAt ?? null } });
}));

// This static path must be registered before /api/hevra/:hevraId.
app.get('/api/hevra/memberships', requireAuth, asyncRoute(async (req, res) => {
  const { rows } = await query<{ clusterId: string }>('SELECT hevra_id AS "clusterId" FROM hevra_memberships WHERE profile_id=$1 ORDER BY joined_at DESC', [actor(req).id]);
  res.json({ items: rows });
}));

app.get('/api/hevra/:hevraId', requireAuth, asyncRoute(async (req, res) => {
  const hevraId = id.parse(req.params.hevraId);
  await assertHevraReadable(actor(req).id, hevraId);
  const { rows } = await query(
    `SELECT h.id,h.title,h.description,h.label,h.color_start AS "colorStart",h.color_end AS "colorEnd",h.is_private AS "isPrivate",h.created_at AS "createdAt",
      EXISTS(SELECT 1 FROM hevra_memberships hm WHERE hm.hevra_id=h.id AND hm.profile_id=$1) AS joined,
      (SELECT count(*)::int FROM hevra_memberships hm WHERE hm.hevra_id=h.id) AS "memberCount"
     FROM hevras h WHERE h.id=$2`, [actor(req).id, hevraId],
  );
  res.json({ data: rows[0] });
}));

app.post('/api/hevra', requireAuth, asyncRoute(async (req, res) => {
  const input = z.object({ title: z.string().trim().min(2).max(80), description: z.string().trim().max(600).default(''), label: z.string().trim().max(80).default('ortak atmosfer'), colorStart: z.string().regex(/^#[0-9a-f]{6}$/i).default('#86bdc8'), colorEnd: z.string().regex(/^#[0-9a-f]{6}$/i).default('#4b6f91'), isPrivate: z.boolean().default(false) }).parse(req.body);
  const result = await transaction(async (client) => {
    const { rows } = await client.query<{ id: string }>('INSERT INTO hevras(owner_id,title,description,label,color_start,color_end,is_private) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id', [actor(req).id, input.title, input.description, input.label, input.colorStart, input.colorEnd, input.isPrivate]);
    await client.query('INSERT INTO hevra_memberships(hevra_id,profile_id,role) VALUES($1,$2,\'owner\')', [rows[0].id, actor(req).id]);
    return rows[0];
  });
  res.status(201).json({ data: result });
}));

app.post('/api/hevra/:hevraId/membership', requireAuth, asyncRoute(async (req, res) => {
  const hevraId = id.parse(req.params.hevraId);
  const { joined } = z.object({ joined: z.boolean() }).parse(req.body);
  const hevra = await assertHevraReadable(actor(req).id, hevraId);
  if (joined) await query('INSERT INTO hevra_memberships(hevra_id,profile_id) VALUES($1,$2) ON CONFLICT DO NOTHING', [hevraId, actor(req).id]);
  else {
    if (hevra.owner_id === actor(req).id) throw new ApiError(400, 'OWNER_CANNOT_LEAVE', 'HEVRA sahibi ayrılmadan önce sahipliği devretmeli.');
    await query('DELETE FROM hevra_memberships WHERE hevra_id=$1 AND profile_id=$2', [hevraId, actor(req).id]);
  }
  res.json({ joined });
}));

app.delete('/api/hevra/:hevraId', requireAuth, asyncRoute(async (req, res) => {
  const hevraId = id.parse(req.params.hevraId);
  const result = await query('DELETE FROM hevras WHERE id=$1 AND owner_id=$2', [hevraId, actor(req).id]);
  if (!result.rowCount) throw new ApiError(404, 'NOT_FOUND', 'HEVRA bulunamadı veya silme iznin yok.');
  res.sendStatus(204);
}));

app.get('/api/hevra/:hevraId/posts', requireAuth, asyncRoute(async (req, res) => {
  const hevraId = id.parse(req.params.hevraId); await assertHevraReadable(actor(req).id, hevraId);
  const { limit, cursor } = page(req);
  const { rows } = await query(
    `SELECT hp.id,hp.body,hp.atmosphere,hp.media_url AS "mediaUrl",hp.created_at AS "createdAt",json_build_object('id',p.id,'username',p.username,'name',p.name,'avatarUrl',p.avatar_url) author,
      (SELECT count(*)::int FROM hevra_comments hc WHERE hc.post_id=hp.id) AS "commentCount",(SELECT count(*)::int FROM hevra_post_reactions r WHERE r.post_id=hp.id) AS "reactionCount"
     FROM hevra_posts hp JOIN profiles p ON p.id=hp.author_id WHERE hp.hevra_id=$1 AND ($2::timestamptz IS NULL OR hp.created_at<$2::timestamptz) ORDER BY hp.created_at DESC,hp.id DESC LIMIT $3`, [hevraId, cursor, limit + 1]);
  const next = rows.length > limit ? rows.pop() : undefined; res.json({ data: rows, page: { limit, nextCursor: next?.createdAt ?? null } });
}));

app.post('/api/hevra/:hevraId/posts', requireAuth, asyncRoute(async (req, res) => {
  const hevraId = id.parse(req.params.hevraId); await assertHevraMember(actor(req).id, hevraId);
  const input = z.object({ body: z.string().trim().max(2200).default(''), atmosphere: z.string().trim().min(1).max(40).default('sakin'), mediaUri: mediaUrl }).parse(req.body);
  if (!input.body && !input.mediaUri) throw new ApiError(400, 'INVALID_INPUT', 'Bir metin veya fotoğraf eklemelisin.');
  const { rows } = await query('INSERT INTO hevra_posts(hevra_id,author_id,body,atmosphere,media_url) VALUES($1,$2,$3,$4,$5) RETURNING id,hevra_id AS "clusterId",body,atmosphere,media_url AS "mediaUrl",created_at AS "createdAt"', [hevraId, actor(req).id, input.body, input.atmosphere, input.mediaUri ?? null]);
  res.status(201).json({ data: { ...rows[0], author: { id: actor(req).id, name: actor(req).name, username: actor(req).username, initial: actor(req).name.slice(0, 1) }, reactionCount: 0, commentCount: 0, reactedByMe: false } });
}));

async function hevraPostForMember(profileId: string, postId: string) {
  const { rows } = await query<{ hevra_id: string; author_id: string }>('SELECT hevra_id,author_id FROM hevra_posts WHERE id=$1', [postId]);
  if (!rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Gönderi bulunamadı.');
  await assertHevraMember(profileId, rows[0].hevra_id);
  return rows[0];
}

app.delete('/api/hevra/posts/:postId', requireAuth, asyncRoute(async (req, res) => {
  const postId = id.parse(req.params.postId);
  const post = await hevraPostForMember(actor(req).id, postId);
  const role = await hevraMembership(actor(req).id, post.hevra_id);
  if (post.author_id !== actor(req).id && !['owner', 'moderator'].includes(role ?? '')) throw new ApiError(403, 'FORBIDDEN', 'Bu gönderiyi silme iznin yok.');
  await query('DELETE FROM hevra_posts WHERE id=$1', [postId]); res.sendStatus(204);
}));

app.get('/api/hevra/posts/:postId/comments', requireAuth, asyncRoute(async (req, res) => {
  const postId = id.parse(req.params.postId); await hevraPostForMember(actor(req).id, postId);
  const { limit, cursor } = page(req);
  const { rows } = await query(
    `SELECT c.id,c.body,c.parent_id AS "parentId",c.created_at AS "createdAt",json_build_object('id',p.id,'username',p.username,'name',p.name,'avatarUrl',p.avatar_url) author,
       EXISTS(SELECT 1 FROM hevra_comment_reactions r WHERE r.comment_id=c.id AND r.profile_id=$1) AS liked,
       (SELECT count(*)::int FROM hevra_comment_reactions r WHERE r.comment_id=c.id) AS "reactionCount"
     FROM hevra_comments c JOIN profiles p ON p.id=c.author_id WHERE c.post_id=$2 AND ($3::timestamptz IS NULL OR c.created_at>$3::timestamptz)
     ORDER BY c.created_at ASC LIMIT $4`, [actor(req).id, postId, cursor, limit + 1]);
  const next = rows.length > limit ? rows.pop() : undefined; res.json({ data: rows, page: { limit, nextCursor: next?.createdAt ?? null } });
}));

app.post('/api/hevra/posts/:postId/comments', requireAuth, asyncRoute(async (req, res) => {
  const postId = id.parse(req.params.postId); await hevraPostForMember(actor(req).id, postId);
  const input = z.object({ body: z.string().trim().min(1).max(1200), parentId: id.nullable().optional() }).parse(req.body);
  if (input.parentId) {
    const parent = await query('SELECT 1 FROM hevra_comments WHERE id=$1 AND post_id=$2', [input.parentId, postId]);
    if (!parent.rowCount) throw new ApiError(400, 'INVALID_PARENT', 'Yanıtlanan yorum bu gönderiye ait değil.');
  }
  const { rows } = await query('INSERT INTO hevra_comments(post_id,author_id,parent_id,body) VALUES($1,$2,$3,$4) RETURNING id,body,parent_id AS "parentId",created_at AS "createdAt"', [postId, actor(req).id, input.parentId ?? null, input.body]);
  res.status(201).json({ data: rows[0] });
}));

app.put('/api/hevra/posts/:postId/reaction', requireAuth, asyncRoute(async (req, res) => {
  const postId = id.parse(req.params.postId); await hevraPostForMember(actor(req).id, postId);
  const { feeling } = z.object({ feeling: z.string().trim().max(32).nullable() }).parse(req.body);
  if (feeling) await query('INSERT INTO hevra_post_reactions(post_id,profile_id,feeling) VALUES($1,$2,$3) ON CONFLICT(post_id,profile_id) DO UPDATE SET feeling=EXCLUDED.feeling,created_at=now()', [postId, actor(req).id, feeling]);
  else await query('DELETE FROM hevra_post_reactions WHERE post_id=$1 AND profile_id=$2', [postId, actor(req).id]);
  res.json({ data: { feeling } });
}));

app.post('/api/hevra/comments/:commentId/reaction', requireAuth, asyncRoute(async (req, res) => {
  const commentId = id.parse(req.params.commentId); const { liked } = z.object({ liked: z.boolean() }).parse(req.body);
  const { rows } = await query<{ hevra_id: string }>('SELECT hp.hevra_id FROM hevra_comments hc JOIN hevra_posts hp ON hp.id=hc.post_id WHERE hc.id=$1', [commentId]);
  if (!rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Yorum bulunamadı.'); await assertHevraMember(actor(req).id, rows[0].hevra_id);
  if (liked) await query('INSERT INTO hevra_comment_reactions(comment_id,profile_id) VALUES($1,$2) ON CONFLICT DO NOTHING', [commentId, actor(req).id]);
  else await query('DELETE FROM hevra_comment_reactions WHERE comment_id=$1 AND profile_id=$2', [commentId, actor(req).id]);
  res.json({ liked });
}));

app.get('/api/notifications', requireAuth, asyncRoute(async (req, res) => {
  const { limit, cursor } = page(req);
  const { rows } = await query('SELECT id,kind,entity_id AS "entityId",body,read_at AS "readAt",created_at AS "createdAt" FROM notifications WHERE profile_id=$1 AND ($2::timestamptz IS NULL OR created_at<$2::timestamptz) ORDER BY created_at DESC LIMIT $3', [actor(req).id, cursor, limit + 1]);
  const next = rows.length > limit ? rows.pop() : undefined; res.json({ data: rows, page: { limit, nextCursor: next?.createdAt ?? null } });
}));

app.patch('/api/notifications/:notificationId/read', requireAuth, asyncRoute(async (req, res) => {
  const notificationId = id.parse(req.params.notificationId);
  const result = await query('UPDATE notifications SET read_at=now() WHERE id=$1 AND profile_id=$2 AND read_at IS NULL', [notificationId, actor(req).id]);
  if (!result.rowCount) throw new ApiError(404, 'NOT_FOUND', 'Bildirim bulunamadı.'); res.sendStatus(204);
}));

app.get('/api/conversations/:conversationId/messages', requireAuth, asyncRoute(async (req, res) => {
  const conversationId = id.parse(req.params.conversationId);
  const member = await query('SELECT 1 FROM conversation_members WHERE conversation_id=$1 AND profile_id=$2', [conversationId, actor(req).id]);
  if (!member.rowCount) throw new ApiError(403, 'FORBIDDEN', 'Bu konuşmayı görme iznin yok.');
  const { limit, cursor } = page(req);
  const { rows } = await query(
    `SELECT m.id,m.body,m.sender_id AS "senderId",m.created_at AS "createdAt",m.read_at AS "readAt",
      json_build_object('id',p.id,'name',p.name,'username',p.username) sender,
      (m.sender_id=$1) AS "isMine",
      (SELECT mr.reaction FROM message_reactions mr WHERE mr.message_id=m.id AND mr.profile_id=$1) AS reaction
     FROM messages m JOIN profiles p ON p.id=m.sender_id
     WHERE m.conversation_id=$2 AND ($3::timestamptz IS NULL OR m.created_at<$3::timestamptz)
     ORDER BY m.created_at DESC LIMIT $4`, [actor(req).id, conversationId, cursor, limit + 1],
  );
  const next = rows.length > limit ? rows.pop() : undefined; res.json({ data: rows.reverse(), page: { limit, nextCursor: next?.createdAt ?? null } });
}));

app.post('/api/conversations/:conversationId/messages', requireAuth, asyncRoute(async (req, res) => {
  const conversationId = id.parse(req.params.conversationId); const { body } = z.object({ body: z.string().trim().min(1).max(4000) }).parse(req.body);
  const member = await query('SELECT 1 FROM conversation_members WHERE conversation_id=$1 AND profile_id=$2', [conversationId, actor(req).id]);
  if (!member.rowCount) throw new ApiError(403, 'FORBIDDEN', 'Bu konuşmaya mesaj gönderme iznin yok.');
  const { rows } = await query('INSERT INTO messages(conversation_id,sender_id,body) VALUES($1,$2,$3) RETURNING id,body,sender_id AS "senderId",created_at AS "createdAt"', [conversationId, actor(req).id, body]);
  res.status(201).json({ data: { ...rows[0], sender: { id: actor(req).id, name: actor(req).name, username: actor(req).username }, isMine: true, reaction: null } });
}));

app.get('/api/me/privacy', requireAuth, asyncRoute(async (req, res) => {
  const { rows } = await query('SELECT is_private AS "isPrivate",message_requests AS "messageRequests",discoverable FROM profiles WHERE id=$1', [actor(req).id]);
  res.json({ data: rows[0] });
}));

app.put('/api/me/privacy', requireAuth, asyncRoute(async (req, res) => {
  const input = z.object({ isPrivate: z.boolean(), messageRequests: z.boolean(), discoverable: z.boolean() }).parse(req.body);
  const { rows } = await query('UPDATE profiles SET is_private=$1,message_requests=$2,discoverable=$3,updated_at=now() WHERE id=$4 RETURNING is_private AS "isPrivate",message_requests AS "messageRequests",discoverable', [input.isPrivate, input.messageRequests, input.discoverable, actor(req).id]);
  res.json({ data: rows[0] });
}));

app.get('/api/me/shelves', requireAuth, asyncRoute(async (req, res) => {
  const { rows } = await query('SELECT id,icon,position,title,detail FROM profile_shelves WHERE profile_id=$1 ORDER BY position ASC', [actor(req).id]);
  res.json({ items: rows });
}));

app.put('/api/me/shelves', requireAuth, asyncRoute(async (req, res) => {
  const input = z.object({ shelves: z.array(z.object({ id: z.string().uuid().optional(), icon: z.string().trim().min(1).max(40), position: z.number().int().min(0).max(99), title: z.string().trim().min(1).max(80), detail: z.string().trim().max(240) })).max(20) }).parse(req.body);
  const rows = await transaction(async (client) => {
    await client.query('DELETE FROM profile_shelves WHERE profile_id=$1', [actor(req).id]);
    const stored: unknown[] = [];
    for (const shelf of input.shelves) {
      const insert = await client.query('INSERT INTO profile_shelves(id,profile_id,icon,position,title,detail) VALUES(COALESCE($1::uuid,gen_random_uuid()),$2,$3,$4,$5,$6) RETURNING id,icon,position,title,detail', [shelf.id ?? null, actor(req).id, shelf.icon, shelf.position, shelf.title, shelf.detail]);
      stored.push(insert.rows[0]);
    }
    return stored;
  });
  res.json({ items: rows });
}));

app.get('/api/drafts/composer', requireAuth, asyncRoute(async (req, res) => {
  const { rows } = await query<{ draft: unknown }>('SELECT draft FROM composer_drafts WHERE profile_id=$1', [actor(req).id]);
  res.json({ draft: rows[0]?.draft ?? null });
}));

app.put('/api/drafts/composer', requireAuth, asyncRoute(async (req, res) => {
  const draft = z.object({ atmosphere: z.string().max(40), caption: z.string().max(2200), location: z.string().max(160).optional(), locationScope: z.enum(['nearby', 'district', 'hidden']), mediaLabel: z.string().max(160).optional(), mediaUri: z.string().url().max(2048).optional(), music: z.string().max(160), musicUri: z.string().url().max(2048).optional(), musicStart: z.number().min(0).optional(), visibility: z.enum(['nearby', 'friends', 'private']), lifetime: z.enum(['tonight', 'today', 'keep']) }).parse(req.body);
  await query('INSERT INTO composer_drafts(profile_id,draft,updated_at) VALUES($1,$2::jsonb,now()) ON CONFLICT(profile_id) DO UPDATE SET draft=EXCLUDED.draft,updated_at=now()', [actor(req).id, JSON.stringify(draft)]);
  res.sendStatus(204);
}));

app.delete('/api/drafts/composer', requireAuth, asyncRoute(async (req, res) => {
  await query('DELETE FROM composer_drafts WHERE profile_id=$1', [actor(req).id]); res.sendStatus(204);
}));

// Static routes must be registered before /:momentId so Express does not treat
// "views" as a UUID parameter.
app.get('/api/moments/views', requireAuth, asyncRoute(async (req, res) => {
  const { rows } = await query<{ moment_id: string }>('SELECT moment_id FROM moment_views WHERE profile_id=$1 ORDER BY viewed_at DESC LIMIT 500', [actor(req).id]); res.json({ items: rows.map((row) => row.moment_id) });
}));

app.get('/api/moments/:momentId', requireAuth, asyncRoute(async (req, res) => {
  const momentId = id.parse(req.params.momentId);
  const { rows } = await query(`SELECT m.id,m.body,m.media_url AS "mediaUrl",m.media_label AS "mediaLabel",m.atmosphere,m.visibility,m.type,m.location,m.location_scope AS "locationScope",m.music,m.music_uri AS "musicUri",m.music_start AS "musicStart",m.expires_at AS "expiresAt",m.created_at AS "createdAt",${momentAuthorShape()} author FROM moments m JOIN profiles p ON p.id=m.author_id WHERE m.id=$1 AND (m.visibility='public' OR m.author_id=$2)`, [momentId, actor(req).id]);
  if (!rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Gönderi bulunamadı.'); res.json({ data: rows[0] });
}));

app.post('/api/moments/:momentId/hide', requireAuth, asyncRoute(async (req, res) => {
  const momentId = id.parse(req.params.momentId); await query('INSERT INTO hidden_moments(moment_id,profile_id) SELECT id,$2 FROM moments WHERE id=$1 ON CONFLICT DO NOTHING', [momentId, actor(req).id]); res.sendStatus(204);
}));

app.post('/api/moments/:momentId/view', requireAuth, asyncRoute(async (req, res) => {
  const momentId = id.parse(req.params.momentId); await query('INSERT INTO moment_views(moment_id,profile_id) SELECT id,$2 FROM moments WHERE id=$1 ON CONFLICT(moment_id,profile_id) DO UPDATE SET viewed_at=now()', [momentId, actor(req).id]); res.sendStatus(204);
}));

app.get('/api/moments/:momentId/viewers', requireAuth, asyncRoute(async (req, res) => {
  const momentId = id.parse(req.params.momentId); const owned = await query('SELECT 1 FROM moments WHERE id=$1 AND author_id=$2', [momentId, actor(req).id]);
  if (!owned.rowCount) throw new ApiError(403, 'FORBIDDEN', 'Görüntüleyenleri yalnızca gönderi sahibi görebilir.');
  const { rows } = await query<{ name: string }>('SELECT p.name FROM moment_views v JOIN profiles p ON p.id=v.profile_id WHERE v.moment_id=$1 ORDER BY v.viewed_at DESC LIMIT 100', [momentId]); res.json({ items: rows.map((row) => row.name) });
}));

app.get('/api/moments/:momentId/reaction', requireAuth, asyncRoute(async (req, res) => {
  const momentId = id.parse(req.params.momentId); const { rows } = await query<{ feeling: string }>('SELECT feeling FROM moment_reactions WHERE moment_id=$1 AND profile_id=$2', [momentId, actor(req).id]); res.json({ data: { feeling: rows[0]?.feeling ?? null } });
}));

app.get('/api/moments/:momentId/engagement', requireAuth, asyncRoute(async (req, res) => {
  const momentId = id.parse(req.params.momentId); const { rows } = await query<{ reactions: number; comments: number }>('SELECT (SELECT count(*)::int FROM moment_reactions WHERE moment_id=$1) reactions,(SELECT count(*)::int FROM moment_comments WHERE moment_id=$1) comments', [momentId]); res.json({ data: rows[0] });
}));

app.get('/api/conversations', requireAuth, asyncRoute(async (req, res) => {
  const { limit, cursor } = page(req);
  const { rows } = await query(
    `SELECT c.id,
      COALESCE((SELECT p.name FROM conversation_members cm2 JOIN profiles p ON p.id=cm2.profile_id WHERE cm2.conversation_id=c.id AND cm2.profile_id<>$1 LIMIT 1),'Mora sohbeti') name,
      COALESCE((SELECT left(p.name,1) FROM conversation_members cm2 JOIN profiles p ON p.id=cm2.profile_id WHERE cm2.conversation_id=c.id AND cm2.profile_id<>$1 LIMIT 1),'M') initial,
      '#8a78b2' color,
      COALESCE((SELECT body FROM messages WHERE conversation_id=c.id ORDER BY created_at DESC LIMIT 1),'') AS message,
      (SELECT created_at FROM messages WHERE conversation_id=c.id ORDER BY created_at DESC LIMIT 1) AS "lastMessageAt",
      EXISTS(SELECT 1 FROM messages m WHERE m.conversation_id=c.id AND m.sender_id<>$1 AND m.read_at IS NULL) unread
     FROM conversations c JOIN conversation_members cm ON cm.conversation_id=c.id
     WHERE cm.profile_id=$1 AND ($2::timestamptz IS NULL OR c.created_at<$2::timestamptz)
     ORDER BY "lastMessageAt" DESC NULLS LAST,c.id DESC LIMIT $3`, [actor(req).id, cursor, limit + 1]);
  const next = rows.length > limit ? rows.pop() as { lastMessageAt?: string } : undefined; res.json({ data: rows, page: { limit, nextCursor: next?.lastMessageAt ?? null } });
}));

app.delete('/api/conversations/:conversationId', requireAuth, asyncRoute(async (req, res) => {
  const conversationId = id.parse(req.params.conversationId);
  // Leaving is non-destructive: other members retain their conversation and messages.
  const result = await query('DELETE FROM conversation_members WHERE conversation_id=$1 AND profile_id=$2', [conversationId, actor(req).id]);
  if (!result.rowCount) throw new ApiError(404, 'NOT_FOUND', 'Konuşma bulunamadı.'); res.sendStatus(204);
}));

app.post('/api/conversations/:conversationId/read', requireAuth, asyncRoute(async (req, res) => {
  const conversationId = id.parse(req.params.conversationId);
  const member = await query('SELECT 1 FROM conversation_members WHERE conversation_id=$1 AND profile_id=$2', [conversationId, actor(req).id]);
  if (!member.rowCount) throw new ApiError(403, 'FORBIDDEN', 'Bu konuşmaya erişimin yok.');
  await query('UPDATE messages SET read_at=now() WHERE conversation_id=$1 AND sender_id<>$2 AND read_at IS NULL', [conversationId, actor(req).id]); res.sendStatus(204);
}));

app.delete('/api/messages/:messageId', requireAuth, asyncRoute(async (req, res) => {
  const messageId = id.parse(req.params.messageId);
  const result = await query('DELETE FROM messages WHERE id=$1 AND sender_id=$2', [messageId, actor(req).id]);
  if (!result.rowCount) throw new ApiError(404, 'NOT_FOUND', 'Mesaj bulunamadı veya silme iznin yok.'); res.sendStatus(204);
}));

app.post('/api/messages/:messageId/reaction', requireAuth, asyncRoute(async (req, res) => {
  const messageId = id.parse(req.params.messageId); const { reaction } = z.object({ reaction: z.string().trim().max(32).optional() }).parse(req.body);
  const member = await query('SELECT 1 FROM messages m JOIN conversation_members cm ON cm.conversation_id=m.conversation_id WHERE m.id=$1 AND cm.profile_id=$2', [messageId, actor(req).id]);
  if (!member.rowCount) throw new ApiError(403, 'FORBIDDEN', 'Bu mesaja erişimin yok.');
  if (reaction) await query('INSERT INTO message_reactions(message_id,profile_id,reaction) VALUES($1,$2,$3) ON CONFLICT(message_id,profile_id) DO UPDATE SET reaction=EXCLUDED.reaction,created_at=now()', [messageId, actor(req).id, reaction]);
  else await query('DELETE FROM message_reactions WHERE message_id=$1 AND profile_id=$2', [messageId, actor(req).id]);
  res.json({ reaction: reaction ?? null });
}));

app.post('/api/notifications/read', requireAuth, asyncRoute(async (req, res) => {
  await query('UPDATE notifications SET read_at=now() WHERE profile_id=$1 AND read_at IS NULL', [actor(req).id]); res.sendStatus(204);
}));

app.get('/api/search', requireAuth, asyncRoute(async (req, res) => {
  const term = z.string().trim().min(1).max(80).parse(req.query.q);
  const { limit } = page(req); const pattern = `%${term.replace(/[\\%_]/g, '\\$&')}%`;
  const [profiles, moments, hevras] = await Promise.all([
    query(`SELECT ${profileShape} FROM profiles WHERE discoverable AND (username ILIKE $1 ESCAPE '\\' OR name ILIKE $1 ESCAPE '\\') ORDER BY username LIMIT $2`, [pattern, limit]),
    query(`SELECT m.id,m.body,m.media_url AS "mediaUrl",m.atmosphere,m.visibility,m.created_at AS "createdAt",json_build_object('id',p.id,'username',p.username,'name',p.name) author FROM moments m JOIN profiles p ON p.id=m.author_id WHERE m.visibility='public' AND m.body ILIKE $1 ESCAPE '\\' ORDER BY m.created_at DESC LIMIT $2`, [pattern, limit]),
    query(`SELECT h.id,h.title,h.description,h.label,h.color_start AS "colorStart",h.color_end AS "colorEnd",(SELECT count(*)::int FROM hevra_memberships hm WHERE hm.hevra_id=h.id) AS "memberCount",EXISTS(SELECT 1 FROM hevra_memberships hm WHERE hm.hevra_id=h.id AND hm.profile_id=$3) joined FROM hevras h WHERE NOT h.is_private AND (h.title ILIKE $1 ESCAPE '\\' OR h.description ILIKE $1 ESCAPE '\\') ORDER BY h.created_at DESC LIMIT $2`, [pattern, limit, actor(req).id]),
  ]);
  res.json({ data: { profiles: profiles.rows, moments: moments.rows, hevras: hevras.rows, nextCursor: null } });
}));

app.use(errorHandler);
const server = app.listen(config.PORT, () => console.info(`Mora API listening on ${config.PORT}`));
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => server.close(() => void pool.end()));

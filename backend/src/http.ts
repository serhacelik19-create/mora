import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { query } from './db.js';
import { hashToken } from './security.js';

export class ApiError extends Error {
  constructor(readonly status: number, readonly code: string, message: string, readonly details?: unknown) {
    super(message);
  }
}

export type AuthenticatedRequest = Request & { actor?: { id: string; email: string; username: string; name: string } };

export async function requireAuth(req: AuthenticatedRequest, _res: Response, next: NextFunction) {
  try {
    const header = req.header('authorization');
    const token = header?.startsWith('Bearer ') ? header.slice(7).trim() : '';
    if (!token) throw new ApiError(401, 'UNAUTHENTICATED', 'Oturum açmalısın.');
    const { rows } = await query<{ id: string; email: string; username: string; name: string }>(
      `SELECT p.id, p.email, p.username, p.name
       FROM sessions s JOIN profiles p ON p.id = s.profile_id
       WHERE s.token_hash = $1 AND s.revoked_at IS NULL AND s.expires_at > now()`,
      [hashToken(token)],
    );
    if (!rows[0]) throw new ApiError(401, 'INVALID_SESSION', 'Oturumun geçerli değil.');
    req.actor = rows[0];
    next();
  } catch (error) { next(error); }
}

export function asyncRoute(fn: (req: AuthenticatedRequest, res: Response) => Promise<void>) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => void fn(req, res).catch(next);
}

export function errorHandler(error: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (error instanceof ZodError) return res.status(400).json({ error: { code: 'INVALID_INPUT', message: 'Gönderilen bilgiler geçerli değil.', details: error.flatten() } });
  if (error instanceof ApiError) return res.status(error.status).json({ error: { code: error.code, message: error.message, ...(error.details ? { details: error.details } : {}) } });
  if (typeof error === 'object' && error && 'code' in error && (error as { code?: string }).code === '23505') {
    return res.status(409).json({ error: { code: 'CONFLICT', message: 'Bu bilgi zaten kullanılıyor.' } });
  }
  console.error(error);
  return res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Beklenmeyen bir sunucu hatası oluştu.' } });
}

export function page(req: Request) {
  const raw = Number(req.query.limit ?? 20);
  return { limit: Number.isSafeInteger(raw) ? Math.min(Math.max(raw, 1), 50) : 20, cursor: typeof req.query.cursor === 'string' ? req.query.cursor : null };
}

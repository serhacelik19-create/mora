import * as SecureStore from 'expo-secure-store';
import { API_URL } from '../../config';

export const SESSION_STORAGE_KEY = 'mora_session';
const REQUEST_TIMEOUT_MS = 12_000;

type ApiErrorBody = { message?: unknown; error?: unknown };

export class ApiError extends Error {
  readonly status?: number;
  readonly code?: string;

  constructor(message: string, status?: number, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export function apiBaseUrl() {
  const url = API_URL.replace(/\/+$/, '');
  if (!url || !/^https?:\/\//i.test(url)) {
    throw new ApiError('Backend adresi yapılandırılmamış. EXPO_PUBLIC_API_URL değerini ayarla.');
  }
  return url;
}

export async function accessToken() {
  const raw = await SecureStore.getItemAsync(SESSION_STORAGE_KEY);
  if (!raw) return null;
  try {
    const session = JSON.parse(raw) as { access_token?: unknown; accessToken?: unknown };
    const token = session.accessToken ?? session.access_token;
    return typeof token === 'string' && token.trim() ? token : null;
  } catch {
    return null;
  }
}

async function parseBody(response: Response): Promise<unknown> {
  if (response.status === 204) return undefined;
  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) return undefined;
  try {
    return await response.json();
  } catch {
    return undefined;
  }
}

export type RequestOptions = Omit<RequestInit, 'body' | 'headers'> & {
  body?: unknown;
  headers?: Record<string, string>;
  authenticated?: boolean;
};

export function unwrapData<T>(value: unknown): T {
  if (value && typeof value === 'object' && !Array.isArray(value) && 'data' in value) return (value as { data: T }).data;
  return value as T;
}

/** The only HTTP gateway used by the mobile client. The server is authoritative. */
export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  const token = options.authenticated === false ? null : await accessToken();
  const hasBody = options.body !== undefined;
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(hasBody ? { 'Content-Type': 'application/json' } : {}),
    ...(options.headers ?? {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  try {
    const response = await fetch(`${apiBaseUrl()}${path.startsWith('/') ? path : `/${path}`}`, {
      method: options.method ?? 'GET',
      headers,
      body: hasBody ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    });
    const payload = await parseBody(response);
    if (!response.ok) {
      const errorBody = payload && typeof payload === 'object' ? payload as ApiErrorBody : undefined;
      const nestedError = errorBody?.error && typeof errorBody.error === 'object'
        ? errorBody.error as { message?: unknown; code?: unknown }
        : undefined;
      const message = typeof errorBody?.message === 'string'
        ? errorBody.message
        : typeof nestedError?.message === 'string'
          ? nestedError.message
        : typeof errorBody?.error === 'string'
          ? errorBody.error
          : `Sunucu isteği kabul etmedi (${response.status}).`;
      throw new ApiError(message, response.status, typeof nestedError?.code === 'string' ? nestedError.code : undefined);
    }
    return payload as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error instanceof Error && error.name === 'AbortError') {
      throw new ApiError('Sunucu yanıtı zaman aşımına uğradı.');
    }
    throw new ApiError('Sunucuya bağlanılamadı. Bağlantını kontrol edip yeniden dene.');
  } finally {
    clearTimeout(timeout);
  }
}

export function withPage(path: string, page: { cursor?: string; limit?: number } = {}) {
  const query = new URLSearchParams();
  if (page.cursor) query.set('cursor', page.cursor);
  if (page.limit) query.set('limit', String(Math.max(1, Math.min(100, Math.floor(page.limit)))));
  const value = query.toString();
  if (!value) return path;
  return `${path}${path.includes('?') ? '&' : '?'}${value}`;
}

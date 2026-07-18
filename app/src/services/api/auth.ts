import { request } from './client';
import type { AuthSession } from './types';

type AuthResponse = { user: { id: string; email: string; name?: string; username?: string }; accessToken?: string; access_token?: string; refreshToken?: string; refresh_token?: string };

function sessionFrom(response: AuthResponse): AuthSession {
  const accessToken = response.accessToken ?? response.access_token;
  if (!accessToken || !response.user?.id || !response.user.email) throw new Error('Sunucu geçerli bir oturum bilgisi döndürmedi.');
  return { user: response.user, accessToken, refreshToken: response.refreshToken ?? response.refresh_token };
}

export async function signUp(input: { email: string; password: string; name: string; username: string }) {
  return sessionFrom(await request<AuthResponse>('/auth/signup', { method: 'POST', body: input, authenticated: false }));
}
export async function signIn(input: { email: string; password: string }) {
  return sessionFrom(await request<AuthResponse>('/auth/signin', { method: 'POST', body: input, authenticated: false }));
}
export async function requestPasswordReset(input: { email: string; redirectUrl: string }) {
  await request<void>('/auth/password/reset-request', { method: 'POST', body: { email: input.email, redirect_url: input.redirectUrl }, authenticated: false });
}
export async function resetPassword(input: { email: string; token: string; password: string }) {
  await request<void>('/auth/password/reset', { method: 'POST', body: input, authenticated: false });
}
export async function signOutRemote() {
  await request<void>('/auth/signout', { method: 'POST' });
}

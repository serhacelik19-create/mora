import { config } from './config.js';

/** Replace with a transactional provider before production. Never log reset URLs in production. */
export async function sendPasswordReset(email: string, token: string): Promise<void> {
  const url = `${config.RESET_URL_SCHEME}?token=${encodeURIComponent(token)}&email=${encodeURIComponent(email)}`;
  if (config.NODE_ENV !== 'production') console.info(`[development] password reset for ${email}: ${url}`);
}

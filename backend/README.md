# Mora direct PostgreSQL API

This service is the authoritative backend for Mora. It connects directly to PostgreSQL; it does not use Supabase.

## Run

1. Copy `.env.example` to `.env` and set a unique `TOKEN_PEPPER` and PostgreSQL URL.
2. From `backend/`, run `npm install`, then `npm run migrate` and `npm run dev`.
3. Set the mobile app's `EXPO_PUBLIC_AUTH_MODE=remote` and `EXPO_PUBLIC_API_URL=http://<your-LAN-IP>:3000` (not `localhost` when testing on a physical device).

All errors use `{ "error": { "code", "message", "details?" } }`. Successful collection routes return `{ "data": [], "page": { "limit", "nextCursor" } }`.

The default mail adapter intentionally does not send email. Replace `sendPasswordReset` in `src/mail.ts` with a transactional provider before production; reset tokens are stored only as hashes.

## Media uploads

`POST /api/media/images` accepts authenticated JPEG, PNG, WebP and HEIC files up to 10 MB. Development uploads are stored under `backend/uploads/` and served from `/media/<id>`. This keeps PostgreSQL URL-based and lets the storage adapter be replaced with an S3-compatible object store before production.

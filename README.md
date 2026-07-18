# mora · v1.0

> **A mobile social product that rethinks social media around meaningful closeness, not endless content.**

**Mora v1.0** is a next-generation social space built around moments, nearby circles, and shared feelings. Instead of pushing users into an infinite, noisy feed, it gives space to short-lived moments, lasting stories, and intimate communities.

This is more than a UI concept: it is an end-to-end social product prototype where product thinking, mobile experience, secure session handling, and a direct PostgreSQL backend are designed together.

**Product principle:** *value the weight of a moment, not the speed of sharing.*

> Expo / React Native client + Express REST API + direct PostgreSQL. No Supabase. No SQLite.

## Why Mora is different

| Conventional social networks | Mora |
| --- | --- |
| Infinite, attention-fragmenting feeds | Context-aware, meaningful **moments** |
| A single post format | Ephemeral moments, lasting posts, and community content |
| Large anonymous audiences | Nearby circles and smaller shared spaces |
| Generic group structures | **HEVRA** — communities shaped by shared feeling or intent |
| Chasing engagement | Building conversation and collective memory |

## Product experience

- **Moments** — 24-hour posts that reinterpret the story format with a quieter, editorial tone.
- **Feed** — lasting stories expressed through imagery, short-form writing, place, and music.
- **HEVRA** — original community spaces where people gather around a topic, rhythm, or feeling.
- **Interaction** — reactions, comments, replies, and HEVRA-specific engagement.
- **Messages & notifications** — connected interaction flows powered by real user data.
- **Search & discovery** — separate discovery paths for people, content, and HEVRAs.

## Design direction

Mora’s visual language is built around soft transitions, editorial layouts, expressive typography, and a custom SVG icon system. The goal is not to look like another social network; it is to feel like a calm, refined, memorable digital place.

- Custom navigation and iconography
- Haptic feedback and fluid micro-interactions
- Content cards that give equal room to imagery, words, and atmosphere
- Mobile-first, accessible, modular screen architecture

## Engineering highlights

- **Real client–server separation:** the mobile app consumes a REST API; it has no local mock or SQLite fallback.
- **Direct PostgreSQL architecture:** migrations, foreign keys, ownership checks, and pagination are part of the backend.
- **Secure authentication:** SecureStore on device, hashed passwords, hashed reset tokens, and Bearer sessions.
- **Modular codebase:** independently structured UI modules, API services, and backend layers.
- **Honest failure states:** network or server failures never appear as fake success.

## Architecture

```text
Expo / React Native application
        │ HTTPS + Bearer token
        ▼
Express REST API  ─────►  PostgreSQL
        │
        └── auth · profiles · moments · posts · HEVRA · messages · notifications
```

| Layer | Technology |
| --- | --- |
| Mobile | Expo, React Native, Expo Router, TypeScript |
| API | Express, Zod, Node.js |
| Data | PostgreSQL (`pg`) |
| Session | SecureStore, hashed passwords and tokens |

## Project structure

```text
app/                   Active Mora mobile/API workspace
app/app/               Expo Router screens
app/src/modules/       UI modules
app/src/services/api/  Central authenticated REST client
backend/               PostgreSQL backend and migrations
backend/migrations/    Database schema migrations
```

## Quick start

### 1. Prepare PostgreSQL

Create an empty PostgreSQL database locally or on an accessible server.

### 2. Run the backend

```bash
cd backend
cp .env.example .env
npm install
npm run migrate
npm run dev
```

Set real values in `backend/.env`:

```env
DATABASE_URL=postgres://user:password@localhost:5432/mora
TOKEN_PEPPER=a-long-random-secret
CLIENT_ORIGINS=exp://127.0.0.1:8081,http://localhost:8081
```

### 3. Connect the mobile app

Create an `app/.env` file:

```env
EXPO_PUBLIC_API_URL=http://YOUR_LAN_IP_ADDRESS:3000
```

> Do not use `localhost` on a physical device. Use your computer’s reachable LAN IP address.

### 4. Start the app

```bash
cd app
npm install
npm start
```

Open the QR code with Expo Go, or use `i` for iOS and `a` for Android simulators.

## Development commands

| Location | Command | Purpose |
| --- | --- | --- |
| `app/` | `npm start` | Start Expo development server |
| `app/` | `npm run ios` | Run iOS locally |
| `app/` | `npm run android` | Run Android locally |
| `backend/` | `npm run dev` | Start backend in development mode |
| `backend/` | `npm run migrate` | Apply PostgreSQL migrations |
| `backend/` | `npm run build` | Compile the backend |

## API contract

The API base URL comes from `EXPO_PUBLIC_API_URL`. Errors follow one structure:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "A valid email address is required."
  }
}
```

Collection routes return cursor pagination:

```json
{
  "data": [],
  "page": { "limit": 20, "nextCursor": null }
}
```

## Security notes

- Never commit real `.env` files.
- Use a strong, unique `TOKEN_PEPPER` in production.
- Replace the development mail adapter in `backend/src/mail.ts` with a transactional email provider before release.
- Run the API behind HTTPS in production and keep `CLIENT_ORIGINS` restricted.

## Verification

```bash
# mobile
cd app
npx tsc --noEmit
npx expo-doctor

# backend
cd backend && npm run build
```

## Roadmap

### v1.1 — English language support

Mora will introduce English localization, making the experience accessible to a broader community while preserving its original tone and product language.

---

**Mora v1.0** — built to make digital sharing feel more human.

# FreeStream

FreeStream is an Expo React Native app that browses and plays videos through the Invidious API.

## Screenshots

|                                   Home Screen                                    |                                    Video Screen                                    |                                                             Video Screen with Comments                                                              |
| :------------------------------------------------------------------------------: | :--------------------------------------------------------------------------------: | :-------------------------------------------------------------------------------------------------------------------------------------------------: |
| <img src="./assets/screenshots/homescreen.jpeg" width="250" alt="Home Screen" /> | <img src="./assets/screenshots/videoscreen.jpeg" width="250" alt="Video Screen" /> | <img src="./assets/screenshots/videoscreen-with-comment-and-related-videos.jpeg" width="250" alt="Video Screen with Comments and Related Videos" /> |

## What it currently includes

- Trending and Popular feeds
- Search by keyword
- Video playback with quality selection
- Video description with expand/collapse
- Comments preview
- Related videos section
- Automatic Invidious instance fallback (self-hosted + public candidates)

## Tech stack

- Expo SDK 55
- React Native 0.83
- Expo Router
- `expo-video` for playback
- Axios for Invidious API requests
- Docker Compose for optional self-hosted Invidious backend

## Prerequisites

- Node.js 20+
- pnpm (recommended, lockfile is `pnpm-lock.yaml`)
- Docker + Docker Compose (for local Invidious)

## Local app setup

1. Install dependencies:

```bash
pnpm install
```

1. Create env file:

```bash
cp .env.example .env
```

1. Set `EXPO_PUBLIC_INVIDIOUS_URL` in `.env`:

- Physical phone on same Wi-Fi: `http://<your-lan-ip>:3000`
- Android emulator: `http://10.0.2.2:3000`
- iOS simulator on same host: `http://127.0.0.1:3000`

1. Start the app:

```bash
pnpm start
```

## Start self-hosted Invidious (optional but recommended)

Run from project root:

```bash
docker compose up -d
```

Services started:

- `invidious` on port `3000`
- `invidious-db` (Postgres 14)
- `companion` (Invidious companion service)

Stop services:

```bash
docker compose down
```

The database initialization script at `docker/init-invidious-db.sh` applies SQL files from `config/sql`.

## Useful scripts

- `pnpm start` - Start Expo dev server (configured with tunnel)
- `pnpm android` - Run Android build
- `pnpm ios` - Run iOS build
- `pnpm web` - Run web target
- `pnpm lint` - Run Expo lint

## Project structure

- `src/app` - Expo Router screens and layout
- `src/components` - Reusable UI components
- `src/services/invidiousApi.ts` - Invidious API client and instance fallback logic
- `docker-compose.yml` - Self-hosted Invidious stack
- `config/sql` - Database schema used by Invidious

## Notes and caveats

- For physical device testing, do not use `localhost`/`127.0.0.1` in `EXPO_PUBLIC_INVIDIOUS_URL`.
- If your configured instance fails, the app attempts fallback instances automatically.
- `reset-project` is still listed in `package.json`, but `scripts/reset-project.js` is not present in this repo.

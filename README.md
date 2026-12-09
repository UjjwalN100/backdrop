# Backdrop

Aesthetic Wallpaper Platform for **Web (Next.js)** and **Mobile (React Native / Expo)** built for **$0 cost**.

## Structure

- `packages/shared` — Shared TypeScript models, categories, and API helpers
- `apps/web` — Next.js App Router gallery, REST API, and passcode-protected Admin Studio (`/admin`)
- `apps/mobile` — React Native / Expo app (Explore, Favorites, Settings, Save to Photos)

## Running Locally

### 1. Start Backdrop Web & API
```bash
npm run dev:web
```
- Gallery: http://localhost:3000
- Admin Upload Studio: http://localhost:3000/admin (default passcode in `apps/web/.env.local`: `backdrop2026`)

### 2. Start Backdrop Mobile (Expo)
```bash
npm run dev:mobile
```
- Scan the QR code with **Expo Go** on your phone (or press `a` for Android emulator / `i` for iOS simulator).
- If testing on a physical phone over Wi-Fi, open the **Settings** tab inside the app and enter your computer's local IP (e.g., `http://192.168.1.10:3000`) if it isn't auto-detected.

## Free ($0) Deployment Later

- **Web + API:** Deploy `apps/web` on **Vercel (Free Tier)**.
- **Storage & DB:** Swap `apps/web/src/lib/catalog.ts` to use **Supabase Free Tier** (Postgres + Storage) or **Cloudinary Free Tier** when moving from local files to the cloud.

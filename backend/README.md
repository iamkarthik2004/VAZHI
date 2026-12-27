# VAZHI Backend

Core application logic, service integrations, native modules, and Expo runtime for VAZHI.

## Contents

- `mobile/src/contracts/` — Shared TypeScript interfaces (`views.ts`, `guidance.ts`, `interpretation.ts`).
- `mobile/src/core/` — Deterministic W1 panel pixel reader (`reader.ts`) and guidance/compile rules (`guidance.ts`).
- `mobile/src/data/` — Supabase authentication (`backend.ts`), SQLite offline routine store (`routines.ts`), ChatGPT OAuth/token/plan API client, and response validation.
- `mobile/src/device/` — Camera capture (`camera.tsx`), `contain` target box mapping (`geometry.ts`), and crop/JPEG decoding (`panelPhoto.ts`).
- `mobile/src/session/` — `VazhiApp.tsx` composition root and `scanner.ts` session controller.
- `mobile/modules/vazhi-chatgpt/` — Native Android Expo module for ChatGPT sign-in.
- `mobile/.env.example` — Environment variable template.

## Setup

1. Copy `mobile/.env.example` to `mobile/.env` and configure Supabase keys.
2. Run `npm install`, `npm run typecheck`, and `npm test` inside `mobile/`.

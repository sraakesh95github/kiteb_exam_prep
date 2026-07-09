# Exam Prep App

A mobile iOS exam prep app for IT certifications (AWS, CompTIA, etc.) with MCQ interface, instant answer feedback with per-choice reasoning, and certifications organized by type.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080, proxied at `/api`)
- `pnpm --filter @workspace/exam-prep run dev` — run the Expo app
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5 (port 8080, path `/api`)
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)
- Mobile: Expo (React Native), expo-router v6

## Where things live

- `artifacts/api-server/` — Express API server
- `artifacts/exam-prep/` — Expo mobile app
- `lib/db/` — Drizzle schema + migrations (`certification_types`, `certifications`, `questions`, `answer_choices`)
- `lib/api-spec/` — OpenAPI spec source of truth
- `lib/api-zod/` — Generated Zod validation schemas (from Orval)
- `lib/api-client-react/` — Generated React Query hooks (from Orval)

## Architecture decisions

- **Contract-first API**: OpenAPI spec → Orval → Zod schemas + React Query hooks. Never manually write fetch code.
- **Date serialization**: Drizzle returns `Date` objects; all route handlers call `ser()` (from `src/lib/serialize.ts`) before Zod `.parse()` to convert dates to ISO strings.
- **Seed on startup**: `seedIfEmpty()` in `app.ts` populates AWS SAA, AWS CP, CompTIA Security+, Certified Kubernetes Administrator on first run.
- **No tab bar on exam screen**: `exam/[certId]` is a fullScreenModal stack screen — Expo Router stack, not tab.

## Product

- **Certifications tab**: Browse certifications grouped by type (Cloud Computing, Cybersecurity, DevOps, etc.) with question counts.
- **Exam session**: One question at a time, single/multi-choice answers, instant reveal with color-coded feedback and per-choice reasoning.
- **Results screen**: Score, pass/fail badge, per-question breakdown, retake option.
- **Manage tab**: Add certification types, certifications, and questions (with dynamic choice inputs and correct-answer toggles).

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- Drizzle returns `createdAt` as `Date` — always `ser()` rows before Zod `.parse()` in route handlers.
- Orval zod config: `target` must be absolute path, `mode: "single"`, no `schemas` key.
- `lib/api-zod/src/index.ts` must only export `./generated/api` — no barrel re-exports.
- Do not run `pnpm dev` at the workspace root.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details

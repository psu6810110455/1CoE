# เกิดใหม่เป็น 1 ใน CoE

Full-Stack TypeScript Monorepo for the web game "เกิดใหม่เป็น 1 ใน CoE".

## Structure

- `apps/web` — React + Vite + TypeScript + Tailwind CSS + Lucide React (Feature-based Architecture)
- `apps/api` — Express + TypeScript (Modular Architecture)
- `packages/shared` — Shared TypeScript interfaces and Zod schemas (`@1coe/shared`)

## Quick Start

1. Copy environment templates:
   - `apps/api/.env.example` -> `apps/api/.env`
   - `apps/web/.env.example` -> `apps/web/.env`
2. Start local PostgreSQL & Redis:
   ```bash
   docker compose up -d
   ```
3. Install dependencies and run development servers:
   ```bash
   npm install
   npm run build -w @1coe/shared
   npm run dev
   ```

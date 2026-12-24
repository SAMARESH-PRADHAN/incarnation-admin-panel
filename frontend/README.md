# Incarnation Admin Panel

Admin panel for Incarnation built with TanStack Start, React 19, TypeScript, Tailwind CSS, shadcn/ui, and TanStack Query, backed by a Node.js/Express API, Neon Postgres (Drizzle ORM), and Neon Object Storage.

## Project Structure
- `frontend/` — TanStack Start admin panel (Vite `/api` proxy in development)
- `backend/` — Express + TypeScript + Drizzle ORM + Neon Postgres + Neon Object Storage

## Backend Setup (`backend/`)
1. Copy `backend/.env.example` to `backend/.env` and fill in your Neon Postgres and Neon Object Storage credentials.
2. Install dependencies and run migrations & seeds:
   ```bash
   cd backend
   bun install
   bun run db:migrate
   bun run db:seed
   bun run db:seed:demo # dev only
   bun run dev
   ```

## Frontend Setup (`frontend/`)
```bash
cd frontend
bun install
bun run dev
```

# DropVault

**Your Files. Your Links. Your Control.**

DropVault is a production-ready, security-first cloud file sharing SaaS platform. Users upload files privately to **AWS S3** via short-lived presigned URLs, generate cryptographically secure share links with expiration windows, bcrypt password gates, and atomic download caps, and track activity in a real-time analytics dashboard backed by **Supabase PostgreSQL** and **Row Level Security (RLS)**.

## Features

- **Interactive 3D Hero Landing Page** — Built with React Three Fiber, Three.js, Tailwind CSS, and Framer Motion.
- **Supabase Authentication** — Registration, login, logout, session persistence, email verification, password reset, and server-side JWT verification.
- **Private AWS S3 Uploads** — Direct browser-to-S3 presigned PUT uploads with drag-and-drop, multiple file queue, progress bars, cancellation, file type validation, and 50 MB / 1 GB configurable limits.
- **File Management** — Grid & list views, search, category filters, sorting, inline preview for images & PDFs, and safe dual deletion (S3 object + database record).
- **Secure Share Links** — 256-bit random tokens hashed with SHA-256 (raw tokens never stored), expiration presets (`1h`, `24h`, `7d`, `30d`, `never`, `custom`), optional bcrypt password protection, optional max downloads, enable/disable/revoke.
- **Public Download Page** — Token validation, password unlock flow, expired/revoked/limit-reached states, and atomic download counting with PostgreSQL row-level locking (`FOR UPDATE`).
- **Download Analytics** — Daily download trends, most downloaded files, and recent activity powered by Recharts.
- **Account Settings** — Edit profile, change password, view storage quota, and permanent account deletion (including S3 cleanup).

## Tech Stack

| Layer | Technologies |
| --- | --- |
| Frontend | React 18, Vite, TypeScript, Tailwind CSS, Framer Motion, Three.js, React Three Fiber, Lucide React, Recharts |
| Backend | Node.js, Express, TypeScript, Zod, Helmet, CORS, express-rate-limit, bcryptjs |
| Database & Auth | Supabase PostgreSQL, Supabase Auth, Row Level Security (RLS), SQL Migrations |
| Cloud Storage | AWS S3 (private bucket), AWS SDK v3 (`@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`) |
| Testing & DevOps | Vitest, Supertest, Docker, Docker Compose, GitHub Actions |

## Architecture

```mermaid
flowchart LR
  User["Browser (React + Vite)"] -->|1. Auth JWT| Express["Express API (TypeScript)"]
  User -->|Direct Upload/Download| S3["AWS S3 Private Bucket"]
  Express -->|Verify JWT & RLS DB| Supabase["Supabase Auth + PostgreSQL"]
  Express -->|Presign PUT/GET & Head/Delete| S3
```

## Project Structure

```text
DropVault/
├── client/                 # React + Vite + TypeScript frontend
│   └── src/
│       ├── components/     # Logo, 3D Hero, Modals, FileIcon, ProtectedRoute
│       ├── context/        # AuthContext, ToastContext
│       ├── layouts/        # DashboardLayout
│       ├── pages/          # Landing, Auth, Dashboard, Files, Shares, Analytics, Settings, PublicShare
│       ├── services/       # API client & Supabase client
│       ├── types/
│       └── utils/
├── server/                 # Node.js + Express + TypeScript backend
│   └── src/
│       ├── config/         # Env, Supabase, AWS S3 clients
│       ├── controllers/
│       ├── middleware/     # JWT auth, rate limiting, error handler
│       ├── routes/
│       ├── services/       # S3, File, Share, Analytics services
│       ├── types/
│       ├── utils/          # Crypto, file validation, errors
│       ├── validators/     # Zod schemas
│       └── __tests__/      # Vitest + Supertest suite
├── supabase/
│   └── migrations/         # 0001_initial_schema.sql
├── .github/workflows/      # CI workflow
├── .env.example
├── docker-compose.yml
└── README.md
```

## Quick Start

### 1. Install dependencies
```bash
npm run install:all
```

### 2. Configure environment variables
Copy `.env.example` into `server/.env` (backend variables) and `client/.env` (only `VITE_*` variables). Never put `AWS_SECRET_ACCESS_KEY` or `SUPABASE_SERVICE_ROLE_KEY` in `client/.env`.

### 3. Run Supabase migration
Open your Supabase Dashboard → SQL Editor → run `supabase/migrations/0001_initial_schema.sql`.

### 4. Configure AWS S3 private bucket
- Keep **Block all public access** enabled.
- Enable default encryption (`SSE-S3` AES-256).
- Configure CORS to allow `PUT` and `GET` from your frontend origin (`http://localhost:5173` in dev, your Vercel URL in prod).

### 5. Run locally
```bash
# Terminal 1: Backend API
npm run dev:server

# Terminal 2: Frontend
npm run dev:client
```

### 6. Run tests & builds
```bash
npm test
npm run build
```

## API Reference

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Service health and integration status |
| `POST` | `/api/auth/me` | Bearer JWT | Get verified user, profile & quota limits |
| `PATCH` | `/api/auth/profile` | Bearer JWT | Update display name |
| `DELETE` | `/api/auth/account` | Bearer JWT | Delete account and all S3 files |
| `POST` | `/api/files/upload-url` | Bearer JWT | Request presigned S3 PUT URL |
| `POST` | `/api/files/confirm-upload` | Bearer JWT | Verify S3 object and save metadata |
| `GET` | `/api/files` | Bearer JWT | List user files |
| `GET` | `/api/files/:id` | Bearer JWT | Get file metadata & short-lived preview URL |
| `DELETE` | `/api/files/:id` | Bearer JWT | Delete S3 object and DB record |
| `POST` | `/api/shares` | Bearer JWT | Create secure share link |
| `GET` | `/api/shares` | Bearer JWT | List user share links |
| `GET` | `/api/shares/:id` | Bearer JWT | Get share link details |
| `PATCH` | `/api/shares/:id` | Bearer JWT | Enable/revoke, update expiry/password/limit |
| `DELETE` | `/api/shares/:id` | Bearer JWT | Delete share link |
| `GET` | `/api/public/:token` | Public | Get share status & safe file metadata |
| `POST` | `/api/public/:token/verify` | Public | Verify password for protected link |
| `POST` | `/api/public/:token/download` | Public | Atomically record download & return presigned GET URL |
| `GET` | `/api/analytics/overview` | Bearer JWT | Storage, files, downloads, top files |
| `GET` | `/api/analytics/downloads` | Bearer JWT | Daily download series & recent activity |

## Deployment

- **Frontend (Vercel):** Set root directory to `client`, configure `VITE_API_URL`, `VITE_SUPABASE_URL`, and `VITE_SUPABASE_ANON_KEY`.
- **Backend (Render / AWS):** Set root directory to `server`, build command `npm run build`, start command `npm start`, and configure all server env vars from `.env.example`.
- **Docker:** Run `docker compose up --build` with a populated root `.env`.

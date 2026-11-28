<div align="center">
  <img src="assets/logo.svg" width="96" alt="Blurt logo">

  # Blurt
  *Personal thought capture with a calm paper-and-ink interface*

  [![CI](https://img.shields.io/github/actions/workflow/status/mohamed-helmy22020/Blurt/ci.yml?style=flat-square&label=CI)](https://github.com/mohamed-helmy22020/Blurt/actions)
  [![Node.js](https://img.shields.io/badge/Node.js-%3E%3D22-3c873a?style=flat-square)](https://nodejs.org)
  [![pnpm](https://img.shields.io/badge/pnpm-10-f69220?style=flat-square)](https://pnpm.io)

  [Preview](#preview) • [Features](#features) • [Project structure](#project-structure) • [Getting started](#getting-started) • [Configuration](#configuration) • [Deployment](#deployment)
</div>

Blurt is a local-first thought capture app. Jot down thoughts from a desktop capture window or the main app, keep them offline when needed, and sync them to your account when online. The interface uses a quiet "paper and ink" design focused on writing without distraction.

## Preview

<table>
  <tr>
    <td align="center"><strong>Landing</strong><br><img src="docs/images/landing.png" alt="Blurt landing page" width="480"></td>
    <td align="center"><strong>Login / Signup</strong><br><img src="docs/images/auth.png" alt="Blurt login and signup screen" width="480"></td>
  </tr>
  <tr>
    <td align="center"><strong>Thoughts</strong><br><img src="docs/images/thoughts.png" alt="Blurt thoughts home screen" width="480"></td>
    <td align="center"><strong>Settings</strong><br><img src="docs/images/settings.png" alt="Blurt settings screen" width="480"></td>
  </tr>
</table>

## Features

- **Quick capture** — global shortcut or tray action opens a mini capture window.
- **Local-first sync** — thoughts are saved locally and pushed to the server when signed in and online; queued thoughts sync on reconnect or sign-in.
- **Account isolation** — switching accounts clears the previous account's local data.
- **Desktop integration** — Tauri tray, configurable global shortcut, capture window close button, and hidden-on-close behavior.
- **Auth and reset** — email/password auth, session management, and password reset via email.
- **Export** — export thoughts as JSON, Markdown, or plain text.

## Project structure

```text
Blurt/
├── apps/
│   ├── desktop/        # Tauri desktop app (capture window, tray, settings)
│   └── web/            # Web/PWA client
├── packages/
│   ├── core/           # Shared types, store interface, search/export helpers
│   ├── native/         # Local store, keychain/storage backends, sync outbox
│   └── ui/             # Shared React components and design tokens
├── server/             # Express API: auth, thoughts, sync, password reset
└── docs/               # Release process and agent docs
```

## Getting started

### Prerequisites

- Node.js >= 22
- pnpm 10
- Rust toolchain (for the desktop app)
- MongoDB (local or remote)

### Install

```bash
pnpm install
```

### Configure environment

Copy the example env file and adjust values:

```bash
cp .env.example .env
```

All builds and the server read env files from the repository root. You can keep
development and production values separate with mode-specific files:

| File | Used by |
| --- | --- |
| `.env` | Fallback for every mode |
| `.env.development` | `pnpm dev`, `vite dev` |
| `.env.production` | `vite build`, `pnpm --filter @blurt/server start` with `NODE_ENV=production` |
| `.env.local` / `.env.production.local` | Local overrides (gitignored) |

Vite loads `.env`, `.env.local`, then the mode-specific file. The server loads
`.env.${NODE_ENV}` before `.env`. Real environment variables always take
precedence over file values.

```bash
cp .env.example .env.development
cp .env.production.example .env.production
```

> [!IMPORTANT]
> Set `JWT_SECRET`, `JWT_REFRESH_SECRET`, and SMTP credentials before running in production. The desktop and web builds bake in `VITE_API_BASE_URL` (or `API_BASE_URL`) from the repo-root env files.

### Run

Start MongoDB and the API server:

```bash
docker compose up -d mongo
pnpm --filter @blurt/server dev
```

Run the desktop app:

```bash
pnpm --filter @blurt/desktop dev
```

Run the web client:

```bash
pnpm --filter @blurt/web dev
```

### Development commands

```bash
pnpm lint        # lint all packages
pnpm typecheck   # typecheck all packages
pnpm test        # run tests
pnpm build       # build all packages
```

## Configuration

Key environment variables (see `.env.example`):

| Variable | Description |
| --- | --- |
| `PORT` | API server port (default `3000`) |
| `MONGO_URI` | MongoDB connection string |
| `JWT_SECRET` / `JWT_REFRESH_SECRET` | Token signing secrets |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_SECURE` | SMTP settings for password reset |
| `SMTP_USER` / `SMTP_PASS` / `MAIL_FROM` | SMTP credentials and sender |
| `CLIENT_ORIGIN` | Allowed CORS origin(s) |
| `API_BASE_URL` | Public API base URL |
| `VITE_API_BASE_URL` | API URL baked into desktop/web builds |

> [!NOTE]
> Rate limiting is enabled in development/test and disabled in production.

## Deployment

### Server with Docker Compose

Development uses the repo-root `.env`:

```bash
docker compose up -d
```

Production uses `.env.production` through the override file:

```bash
cp .env.production.example .env.production
# edit .env.production first
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d
```

> [!TIP]
> You can also run the server without Compose and supply secrets directly via
> environment variables: `NODE_ENV=production pnpm --filter @blurt/server start`.

### Desktop releases

Desktop artifacts (Linux AppImage and `.deb`) are built by the release workflow on version tags. See [docs/RELEASING.md](docs/RELEASING.md) for the release process.

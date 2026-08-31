# Development Setup

**Last Updated:** 2026-08-27

## Prerequisites

### Required Tools

| Tool | Install Command | Verification |
|------|-----------------|--------------|
| Node.js (LTS) | `winget install OpenJS.NodeJS.LTS` | `node --version` (expect >=18) |
| pnpm | `winget install pnpm` or `npm install -g pnpm` | `pnpm --version` |
| Git | `winget install Git.Git` | `git --version` |
| Docker | `winget install Docker.DockerDesktop` | `docker --version` |
| pmux (psmux) | `winget install psmux` | `pmux --version` |
| treehouse | `irm https://kunchenguid.github.io/treehouse/install.ps1 | iex` | `treehouse --version` |
| no-mistakes | `irm https://raw.githubusercontent.com/kunchenguid/no-mistakes/main/docs/install.ps1 | iex` | `no-mistakes --version` |
| gh-axi | `npm install -g gh-axi` | `gh-axi --version` |

### One-Line Installation

```powershell
winget install OpenJS.NodeJS.LTS
winget install Docker.DockerDesktop
winget install Git.Git
winget install psmux
irm https://kunchenguid.github.io/treehouse/install.ps1 | iex
irm https://raw.githubusercontent.com/kunchenguid/no-mistakes/main/docs/install.ps1 | iex
npm install -g gh-axi
```

### Infrastructure Tools (for deployment)

| Tool | Install Command | Verification |
|------|-----------------|--------------|
| AWS CLI | `winget install Amazon.AWSCLI` | `aws --version` |
| kubectl | `winget install Kubernetes.kubectl` | `kubectl version --client` |
| GitHub CLI | `winget install GitHub.cli` | `gh --version` |

## Local Development Setup

### 1. Clone the Repository

```bash
git clone https://github.com/jtestkc/BEAT-Match.git
cd BEAT-Match
```

### 2. Install Dependencies

```bash
npm install
```

This installs all workspace dependencies (frontend, backend, mobile, yt-api, shared).

### 3. Configure Environment Variables

Create a `.env.local` file in `packages/backend/`:

```env
# Backend environment variables
PORT=3001
NODE_ENV=development
JWT_SECRET=your-jwt-secret-change-in-production
JWT_EXPIRES_IN=7d
CORS_ORIGIN=http://localhost:3000
REDIS_HOST=localhost
REDIS_PORT=6379
PGHOST=localhost
PGPORT=5432
PGDATABASE=beatmatch
PGUSER=beatmatch
PGPASSWORD=your-password
YT_API_URL=http://localhost:3002
```

For the frontend, create `.env.local` in `packages/frontend/` (if needed):

```env
NEXT_PUBLIC_API_URL=http://localhost:3001
```

### 4. Start Development Servers

#### Option A: Start all workspaces

```bash
npm run dev --workspaces
```

#### Option B: Start individually

```bash
# Frontend (Next.js dev server)
cd packages/frontend && npm run dev

# Backend (Node.js + WebSocket)
cd packages/backend && npm run dev

# yt-api (YouTube search & stream)
cd packages/yt-api && npm run dev

# Mobile (Expo dev server)
cd packages/mobile && npm start
```

### 5. Access the Application

| Service | URL |
|---------|-----|
| Frontend | http://localhost:3000 |
| Backend (API) | http://localhost:3001 |
| Backend (WebSocket) | ws://localhost:3001/ws |
| yt-api | http://localhost:3002 |
| Mobile Expo | http://localhost:19000 (or scanned QR) |

### 6. Run with Docker Compose

```bash
docker-compose up -d
```

This starts the frontend, backend, and Redis in Docker containers.

## Package Manager Commands

| Command | Description |
|---------|-------------|
| `npm run dev --workspaces` | Start all dev servers |
| `npm run build --workspaces` | Build all packages |
| `npm test --workspaces` | Run all tests |
| `npm run lint --workspaces` | Lint all packages |
| `npm run -w @beat-match/frontend dev` | Start only frontend |
| `npm run -w @beat-match/backend dev` | Start only backend |
| `npm run -w @beat-match/yt-api dev` | Start only yt-api |

## Related Documents

- [Environment Variables](env-vars.md)
- [Agentic Workflow](workflow.md)
- [Testing Guide](testing.md)
- [Debugging Guide](debugging.md)
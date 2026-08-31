
 BEAT-Match Project - Agent Memory

 Project Overview

 BEAT-Match - Full-stack web/mobile application with AI agent integration.

 ### Tech Stack

 - Frontend: React, Next.js, TypeScript
 - Backend: Node.js, Express
 - Mobile: React Native / Expo
 - AI Backend: Laguna-S 2.1 API

 ### Key Directories

 ┌────────────────────┬────────────────────┐
 │ Directory          │ Purpose            │
 ├────────────────────┼────────────────────┤
 │ packages/frontend/ │ Next.js web app    │
 ├────────────────────┼────────────────────┤
 │ packages/backend/  │ Node.js API server │
 ├────────────────────┼────────────────────┤
 │ packages/mobile/   │ React Native app   │
 └────────────────────┴────────────────────┘

 ### Key Files

 ┌───────────────────────────────────────────┬──────────────────────────────────┐
 │ File                                      │ Purpose                          │
 ├───────────────────────────────────────────┼──────────────────────────────────┤
 │ packages/frontend/src/app/layout.tsx      │ Next.js root layout (app router) │
 ├───────────────────────────────────────────┼──────────────────────────────────┤
 │ packages/backend/server.js                │ API server entry point           │
 └───────────────────────────────────────────┴──────────────────────────────────┘

 ────────────────────────────────────────────────────────────────────────────────

 Self-Improvement & Learning

 This file is living documentation. As you work, you will encounter errors, edge cases, and new patterns. You are
 empowered to update this file to improve it for future agents.

 ────────────────────────────────────────────────────────────────────────────────

 Code Map (Quick File Lookup)

 ┌──────────────────────┬──────────────────────────────────────────┬──────────────────────────────────────────────────┐
 │ Feature / Module     │ File Path                                │ Purpose                                            │
 ├──────────────────────┼──────────────────────────────────────────┼──────────────────────────────────────────────────┤
 │ WS server & auth     │ packages/backend/src/wsServer.js        │ WebSocket transport, JWT handshake                   │
 ├──────────────────────┼──────────────────────────────────────────┼──────────────────────────────────────────────────┤
 │ WS message handlers  │ packages/backend/src/handlers.js        │ Sync, chat, WebRTC signaling, kick/mute              │
 ├──────────────────────┼──────────────────────────────────────────┼──────────────────────────────────────────────────┤
 │ Session store        │ packages/backend/src/sessionStore.js    │ In-memory sessions, Redis persistence                │
 ├──────────────────────┼──────────────────────────────────────────┼──────────────────────────────────────────────────┤
 │ Session routes       │ packages/backend/src/routes.js          │ REST API: spaces, invites, share cards, leaderboard  │
 ├──────────────────────┼──────────────────────────────────────────┼──────────────────────────────────────────────────┤
 │ Spark engine         │ packages/backend/src/sparkEngine.js     │ Blindfold/reveal/match phases                        │
 ├──────────────────────┼──────────────────────────────────────────┼──────────────────────────────────────────────────┤
 │ Cognitive profiles   │ packages/backend/src/cognitive.js        │ 5-axis taste scoring for Sparks matching             │
 ├──────────────────────┼──────────────────────────────────────────┼──────────────────────────────────────────────────┤
 │ Harmonic matching    │ packages/backend/src/harmonicMatch.js   │ Similarity scoring between cognitive profiles        │
 ├──────────────────────┼──────────────────────────────────────────┼──────────────────────────────────────────────────┤
 │ Golden Hour          │ packages/backend/src/goldenHour.js      │ Daily event scheduler & participation voting          │
 ├──────────────────────┼──────────────────────────────────────────┼──────────────────────────────────────────────────┤
 │ Song drops           │ packages/backend/src/songDrops.js       │ Token-based song share/drops                         │
 ├──────────────────────┼──────────────────────────────────────────┼──────────────────────────────────────────────────┤
 │ Leaderboard          │ packages/backend/src/leaderboard.js     │ Event tracking & ranking system                      │
 ├──────────────────────┼──────────────────────────────────────────┼──────────────────────────────────────────────────┤
 │ Authentication (JWT) │ packages/backend/src/auth.js            │ Login, register, token refresh, email verify          │
 ├──────────────────────┼──────────────────────────────────────────┼──────────────────────────────────────────────────┤
 │ YouTube IFrame API   │ packages/frontend/src/app/(app)/player/ │ YouTube player + WebRTC sync layer                   │
 ├──────────────────────┼──────────────────────────────────────────┼──────────────────────────────────────────────────┤
 │ Host studio          │ packages/frontend/src/app/(app)/host/   │ Create sessions, search tracks, share                 │
 ├──────────────────────┼──────────────────────────────────────────┼──────────────────────────────────────────────────┤
 │ Join flow            │ packages/frontend/src/app/(app)/join/   │ Enter session codes, resume last session              │
 ├──────────────────────┼──────────────────────────────────────────┼──────────────────────────────────────────────────┤
 │ Sparks UI (web)      │ packages/frontend/src/app/(app)/sparks/ │ Music dating quiz & match detail                      │
 ├──────────────────────┼──────────────────────────────────────────┼──────────────────────────────────────────────────┤
 │ Session provider     │ packages/mobile/src/components/SessionProvider.tsx │ WS client state, room create/join    │
 ├──────────────────────┼──────────────────────────────────────────┼──────────────────────────────────────────────────┤
 │ Mobile screens       │ packages/mobile/src/screens/            │ React Native screens                                  │
 ├──────────────────────┼──────────────────────────────────────────┼──────────────────────────────────────────────────┤
 │ Shared types         │ packages/shared/src/                    │ Common types, helpers, constants                      │
 ├──────────────────────┼──────────────────────────────────────────┼──────────────────────────────────────────────────┤
 │ Kubernetes manifests │ k8s/                                    │ YAML files for services                                │
 ├──────────────────────┼──────────────────────────────────────────┼──────────────────────────────────────────────────┤
 │ Terraform IaC        │ terraform/                              │ AWS resources                                        │
 ├──────────────────────┼──────────────────────────────────────────┼──────────────────────────────────────────────────┤
 │ Deployment scripts   │ scripts/                                │ backup.sh, health-check.sh                             │
 ├──────────────────────┼──────────────────────────────────────────┼──────────────────────────────────────────────────┤
 │ Documentation        │ docs/                                   │ Full project documentation                             │
 └──────────────────────┴──────────────────────────────────────────┴──────────────────────────────────────────────────┘

 ────────────────────────────────────────────────────────────────────────────────

 Documentation References

 ┌───────────────────────┬──────────────────────────────────────┐
 │ Topic                 │ Document                             │
 ├───────────────────────┼──────────────────────────────────────┤
 │ Architecture overview │ docs/architecture/overview.md        │
 ├───────────────────────┼──────────────────────────────────────┤
 │ Backend architecture  │ docs/architecture/backend.md         │
 ├───────────────────────┼──────────────────────────────────────┤
 │ Frontend architecture │ docs/architecture/frontend.md        │
 ├───────────────────────┼──────────────────────────────────────┤
 │ Mobile architecture   │ docs/architecture/mobile.md          │
 ├───────────────────────┼──────────────────────────────────────┤
 │ Database schema       │ docs/architecture/database.md        │
 ├───────────────────────┼──────────────────────────────────────┤
 │ Infrastructure        │ docs/architecture/infrastructure.md  │
 ├───────────────────────┼──────────────────────────────────────┤
 │ REST API reference    │ docs/api/rest-api.md                 │
 ├───────────────────────┼──────────────────────────────────────┤
 │ WebSocket protocol    │ docs/api/websocket.md                │
 ├───────────────────────┼──────────────────────────────────────┤
 │ Dev setup             │ docs/development/setup.md            │
 ├───────────────────────┼──────────────────────────────────────┤
 │ Environment variables │ docs/development/env-vars.md         │
 ├───────────────────────┼──────────────────────────────────────┤
 │ Testing guide         │ docs/development/testing.md          │
 ├───────────────────────┼──────────────────────────────────────┤
 │ Debugging guide       │ docs/development/debugging.md        │
 ├───────────────────────┼──────────────────────────────────────┤
 │ Production deployment │ docs/deployment/production.md        │
 ├───────────────────────┼──────────────────────────────────────┤
 │ Rollback procedures   │ docs/deployment/rollback.md          │
 ├───────────────────────┼──────────────────────────────────────┤
 │ Monitoring            │ docs/deployment/monitoring.md        │
 ├───────────────────────┼──────────────────────────────────────┤
 │ Backup strategy       │ docs/operations/backup.md            │
 ├───────────────────────┼──────────────────────────────────────┤
 │ Disaster recovery     │ docs/operations/recovery.md          │
 ├───────────────────────┼──────────────────────────────────────┤
 │ Cost optimization     │ docs/operations/cost-optimization.md │
 ├───────────────────────┼──────────────────────────────────────┤
 │ Changelog             │ docs/changelog.md                    │
 └───────────────────────┴──────────────────────────────────────┘

 ────────────────────────────────────────────────────────────────────────────────

 Environment Setup (Windows Native)

 ### Required Tools

 ┌────────────┬─────────────────────────────────────┬──────────────────────────┐
 │ Tool       │ Install Command                     │ Verification             │
 ├────────────┼─────────────────────────────────────┼──────────────────────────┤
 │ Git Bash   │ Download from git-scm.com           │ bash --version           │
 ├────────────┼─────────────────────────────────────┼──────────────────────────┤
 │ Node.js    │ winget install OpenJS.NodeJS.LTS    │ node --version           │
 ├────────────┼─────────────────────────────────────┼──────────────────────────┤
 │ Docker     │ winget install Docker.DockerDesktop │ docker --version         │
 ├────────────┼─────────────────────────────────────┼──────────────────────────┤
 │ kubectl    │ winget install Kubernetes.kubectl   │ kubectl version --client │
 ├────────────┼─────────────────────────────────────┼──────────────────────────┤
 │ GitHub CLI │ winget install GitHub.cli           │ gh --version             │
 └────────────┴─────────────────────────────────────┴──────────────────────────┘

 ────────────────────────────────────────────────────────────────────────────────

 GitHub Repository

 ┌────────────────┬───────────────────────────────────────────┐
 │ Property       │ Value                                     │
 ├────────────────┼───────────────────────────────────────────┤
 │ URL            │ https://github.com/jtestkc/BEAT-Match     │
 ├────────────────┼───────────────────────────────────────────┤
 │ Clone URL      │ https://github.com/jtestkc/BEAT-Match.git │
 ├────────────────┼───────────────────────────────────────────┤
 │ Default Branch │ master                                    │
 ├────────────────┼───────────────────────────────────────────┤
 │ Visibility     │ Private                                   │
 └────────────────┴───────────────────────────────────────────┘

 ### Git Best Practices

 1. Branch Naming: feature/*, bugfix/*, hotfix/*
 2. Commit Messages: Follow conventional commits

 ────────────────────────────────────────────────────────────────────────────────

 Docker Build Rules

 ### Architecture Compatibility

 - EC2 Instance: ARM64 (aarch64)
 - Local Machine: x86_64 (Windows/WSL2)
 - Always specify: --platform linux/arm64 when building for deployment

 ### .dockerignore Requirements

 - MUST include a .dockerignore file
 - Exclude: node_modules/, dist/, build/, .git/, *.log

 ────────────────────────────────────────────────────────────────────────────────

 Kubernetes Deployment (K3s on EC2)

 ### Infrastructure

 ┌──────────────────┬─────────────────────────────────────┐
 │ Component        │ Technology                          │
 ├──────────────────┼─────────────────────────────────────┤
 │ EC2 Instance     │ i-0506702392b01fefb (52.66.189.113) │
 ├──────────────────┼─────────────────────────────────────┤
 │ K8s Distribution │ K3s                                 │
 ├──────────────────┼─────────────────────────────────────┤
 │ Kubeconfig       │ /etc/rancher/k3s/k3s.yaml           │
 ├──────────────────┼─────────────────────────────────────┤
 │ Namespace        │ beat-match                          │
 └──────────────────┴─────────────────────────────────────┘

 ### Services

 ┌────────────┬───────────┬──────┬─────────────┬───────────────┐
 │ Service    │ Type      │ Port │ Target Port │ Purpose       │
 ├────────────┼───────────┼──────┼─────────────┼───────────────┤
 │ ws-gateway │ ClusterIP │ 80   │ 30080       │ Express API   │
 ├────────────┼───────────┼──────┼─────────────┼───────────────┤
 │ yt-api     │ ClusterIP │ 80   │ 4000        │ YouTube API   │
 ├────────────┼───────────┼──────┼─────────────┼───────────────┤
 │ redis      │ ClusterIP │ 6379 │ 6379        │ Session cache │
 ├────────────┼───────────┼──────┼─────────────┼───────────────┤
 │ postgres   │ ClusterIP │ 5432 │ 5432        │ PostgreSQL    │
 └────────────┴───────────┴──────┴─────────────┴───────────────┘

 ### Commands (via SSH)

 ```bash
   ssh -i "C:/Users/kcajay/.ssh/beat-match.pem" ubuntu@52.66.189.113 "kubectl apply -f k8s/ -n beat-match"
 ```

 ────────────────────────────────────────────────────────────────────────────────

 Environment Variables

 ┌────────────┬─────────────────┬──────────┐
 │ Service    │ Variable        │ Required │
 ├────────────┼─────────────────┼──────────┤
 │ ws-gateway │ JWT_SECRET      │ Yes      │
 ├────────────┼─────────────────┼──────────┤
 │ ws-gateway │ DATABASE_URL    │ Yes      │
 ├────────────┼─────────────────┼──────────┤
 │ yt-api     │ YOUTUBE_API_KEY │ Yes      │
 └────────────┴─────────────────┴──────────┘

 ────────────────────────────────────────────────────────────────────────────────

 Health Check Endpoints

 ┌────────────┬──────────┬──────────┐
 │ Service    │ Endpoint │ Expected │
 ├────────────┼──────────┼──────────┤
 │ ws-gateway │ /health  │ 200 OK   │
 ├────────────┼──────────┼──────────┤
 │ yt-api     │ /health  │ 200 OK   │
 └────────────┴──────────┴──────────┘

 ────────────────────────────────────────────────────────────────────────────────

 Deployment History

 2026-08-27: fix(deploy): deploy code fixes to production
 - Fix yt-api Docker image: add ip-address dependency for express-rate-limit@8.x compatibility
 - Fix Dockerfile: remove --omit=dev to ensure transitive dependencies are installed
 - Add .dockerignore for cleaner Docker builds
 - Update k8s deployment annotations (rollme bumps for force redeploy)
 - Add deployment scripts (deploy-to-k8s.sh, yt-health-check.js)
 - Generate root package-lock.json for reproducible Docker builds

 2026-08-28: feat(energy): Vibe Energy economy - Sprint 1 implementation
 - Backend: energy.js module with passive recharge, spend, grant APIs
 - Backend: DB schema changes (vibe_energy, last_recharge columns)
 - Backend: Route hooks for energy-gated song drops (/api/energy/*)
 - Mobile: VibeEnergyBar UI component with animation
 - Mobile: Tab reordering (Sparks first for Serial Position Effect)
 - Frontend: VibeEnergyBar CSS module
 - Tests: Unit tests for energy economy logic (16 tests passing)
 - Backend: Built and pushed ws-gateway Docker image (ARM64)
 - Backend: Built and pushed yt-api Docker image (ARM64)
 - Frontend: Built and deployed static export to S3 + CloudFront invalidation
 - K8s: Restarted deployments, verified health endpoints (all 200 OK)
 - K8s: Bumped ws-gateway replicas to 2 for HA
 - K8s: Fixed nginx config to use service DNS instead of hardcoded IPs

 ────────────────────────────────────────────────────────────────────────────────

 Personal Principles

 1. Prefer quality over development cost
 2. Reproduce bugs before fixing them
 3. Fix flaky tests you encounter
 4. Document decisions in code
 5. Keep AGENTS.md under 100KB

 ────────────────────────────────────────────────────────────────────────────────

 What to Ignore

 - node_modules/
 - dist/, build/
 - .next/
 - *.log, *.tmp
 - D:/match-project-tests/
 - D:/match-project-vibe-bar/

 ────────────────────────────────────────────────────────────────────────────────

 How to Use This File

 - Keep this file updated when project structure or goals change.
 - Use this as a reference for project setup, deployment, and troubleshooting.

 ────────────────────────────────────────────────────────────────────────────────

 Last Updated: 2026-08-28
 Status: Production Ready

 Notes:
- Corrected stale file paths in Key Files and Code Map tables (App.tsx → app/layout.tsx,
  index.ts → server.js; expanded code map to include Spark Engine, Cognitive Profiles,
  Harmonic Matching, Golden Hour, Song Drops, Leaderboard, and Routes modules).
- No Redux store — state is managed via React Context (SessionProvider, ThemeProvider).
- Chat is embedded inline in player/page.tsx and host/page.tsx, not a standalone component.
- Frontend uses Next.js App Router (src/app/(app)/) with TypeScript, not pages/.
- Test directories (match-project-tests, match-project-vibe-bar) have been cleaned up.
- Vibe Energy economy: Sprint 1 deployed to production. Energy recharges passively
  over 60 min, costs 10 energy to drop a song. Mobile UI includes animated bar
  with WebSocket integration hooks.
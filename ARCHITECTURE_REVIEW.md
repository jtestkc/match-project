# Architecture Review Board Assessment
## BEAT-Match: Sonic Social Ecosystem

**Date:** 2025
**Reviewing Board:** Principal Engineering Manager, Staff Front-End Engineer, Staff Back-End Engineer, Staff Full-Stack Engineer, Lead QA Architect, Principal DevOps/SRE Engineer
**Document Status:** APPROVED FOR ENGINEERING — WITH CRITICAL RECOMMENDATIONS

---

## 1. Business & Functional Context

**Core Goal:** Build a synchronized music-listening and social-discovery platform where users host/join real-time listening rooms (WebRTC + WebSocket sync) and engage in music-based matchmaking (Sparks) through a 5-axis cognitive profiling system.

**Target Users:** B2C consumers aged 18–35 — music lovers seeking social connection through shared listening experiences. Two primary modes: synchronous listening ("Spaces") and music-based dating ("Sparks").

**Primary Use Cases:**
1. Session creation & joining — Host creates a room, guests join via 8-char code, synchronized YouTube playback
2. Real-time sync — Play/pause/seek commands from host broadcast with <150ms latency via WebRTC data channels + WebSocket fallback
3. Music-based matchmaking — Users complete cognitive profiling quiz, system finds compatible matches via harmonic similarity
4. Spark interaction — Blindfolded reveal, vibe drops, extend/reject decisions
5. Leaderboard & community — Track plays, golden hour votes, spark matches
6. Cross-device continuity — Deep linking, session handoff, persistent auth tokens

**North Star Metric:** Session join latency < 500ms + WebRTC sync < 150ms

---

## 2. Current State & Legacy Constraints

### What Was Built
- Backend: Node.js + Express + ws + Redis + PostgreSQL (20 module files)
- Frontend: Next.js 14 SSG, GSAP, YouTube IFrame API, WebRTC
- Mobile: React Native 0.74 + Expo 51, WebSocket client
- yt-api: Express microservice (yt-search, ytmusic-api, Piped proxy)
- Infra: K3s ARM64 EC2, S3 + CloudFront, ECR, Terraform IaC

### Why It Falls Short (10 Pain Points)
1. JWT in query string leaks tokens in logs/history
2. Redis-only state — failure breaks cross-pod session recovery
3. In-memory cognitive profiles — Map() loses data on restart
4. Single Redis pod (StatefulSet replicas: 1) — total outage risk
5. JWT secret hardcoded as dev default
6. No S3 bucket configured — uploads return 501
7. Mobile parity gaps — 12 of 24 web routes missing
8. NTP server on UDP 123 — likely needs privileged mode
9. WebRTC only uses Google STUN — no TURN for symmetric NAT
10. Rate limiter per-IP, not per-user

### Non-Negotiable Constraints
- JWT auth for WS (browser cannot set headers)
- YouTube IFrame API for playback (DMCA)
- ARM64 deployment
- Graceful degradation when PG/Redis/S3 unavailable
- 5-axis cognitive model (lyrical_melodic, curator_shuffle, nostalgic_futuristic, hifi_lofi, energy_ambient)
- Existing shared TypeScript types

---

## 3. Deliverables

## A. High-Level Architecture Diagram (Textual)

Client layer → CloudFront CDN → Multi-pod ws-gateway cluster (Redis pub/sub cross-pod) + yt-api microservice → Redis 7 (session state) + PostgreSQL 16 (persistent data)

The ws-gateway pods share: in-memory session map (hot state), Redis (recovery + cross-pod), PostgreSQL (users, auth, profiles, matches, analytics). Frontend is pure S3 static export. yt-api handles YouTube search/metadata/proxy only.

## B. Perspective-Specific Recommendations

### Engineering Manager — Phased Delivery Roadmap

**MVP (Weeks 1–4): Perfect Sync Core**
- Harden sync latency (<150ms WebRTC, <200ms WS fallback)
- JWT-in-header for REST, keep query-param for WS
- Redis HA (Cluster or Sentinel, 3 replicas minimum)
- Cross-pod session recovery tested
- Mobile WebSocket + SessionProvider parity
- Success gate: 100 concurrent sessions, 0% drop rate, <100ms p95 sync

**V1 (Weeks 5–8): Discovery Engine**
- Cognitive profile persistence to PostgreSQL
- Sparks blindfold/reveal on mobile
- Golden Hour scheduled sessions
- Afterglow snapshot generation
- Success gate: 90% quiz completion, 25% match acceptance

**V1.5 (Weeks 9–12): Social Fabric**
- Vibe animals, streaks, Vibe Energy economy
- Song drops, invites, share cards
- Mobile host studio
- Success gate: 30% DAU return within 7 days

**Critical Risk Spike: WebRTC Mesh**
At N users = N(N-1)/2 peer connections. 12 listeners = 66 connections per host. Browser connection limits will be exceeded. Spike Janus Gateway or mediasoup SFU architecture. Test 8+ clients mesh vs SFU.

### Front-End & Full-Stack Engineers

**State Management:**
- Web: Zustand for session state, TanStack Query for REST, local state for UI
- Mobile: Extend SessionProvider, React Query for REST parity
- Shared: Extend @beat-match/shared with cognitive profile + spark state types

**API Contract:**
- Current REST + WS is correct
- Add WebSocket message envelope with requestId for optimistic updates
- Add profile-updated subscription over WebSocket

**Offline Handling:**
- Web: Extrapolate position using lastSyncTime + playbackRate during <500ms drops
- Mobile: Local sync queue (queue play/pause/seek, replay on reconnect)
- Both: Cache profile/matches in IndexedDB/expo-secure-store

### Back-End Engineers

**Service Decomposition:**
| Service | State | Current | Fix |
|---------|-------|---------|-----|
| Session Sync | Hot | ws-gateway + Redis | Keep |
| Spark Engine | Short | in-memory | Migrate to Redis |
| Cognitive Profiles | Long | in-memory Map | Migrate to PostgreSQL |
| Song Drops | 24h TTL | in-memory Map | Migrate to PostgreSQL |
| Golden Hour | Daily | in-memory | Migrate to PostgreSQL + cron |
| Leaderboard | Events | in-memory array | Migrate to PostgreSQL |

**Caching:** Redis cache-aside (1hr TTL), pipeline sync writes (10/s coalesced), PostgreSQL authoritative for durable data.

### QA Architect

**Testing Pyramid:** 75% unit (14 files), 20% integration (3 files), 5% contract (missing), 0% E2E (critical gap)

**Critical Gaps:**
- Tests commented out in CI (dev.yml)
- No E2E tests for session lifecycle, cross-pod handoff, WebRTC establishment
- No contract tests between frontend/backend WebSocket schema
- No mobile E2E (Detox/EarlGrey not configured)

**Contract Testing:**
- REST: Pact/OAS validation against shared types
- WS: Test all message types against zod validation schemas
- E2E: Playwright component tests asserting WS message send/receive

### DevOps/SRE Engineer

**CI/CD Critical Issues:**
1. Tests disabled in CI (commented out in dev.yml)
2. No test gate in deploy.yml before production
3. Gitleaks continue-on-error: true
4. No canary/blue-green (replicas: 1)
5. K8s manifests via SSH kubectl, not Terraform

**Observability Gap:**
- No Prometheus/Grafana metrics endpoint
- No structured JSON logs with correlation IDs
- No OpenTelemetry tracing
- SLOs not defined (need: WS roundtrip <50ms, join success >99.9%, WebRTC success >95%)

**Scaling:**
- ws-gateway HPA on CPU (wrong metric — scale on active connections)
- Redis single replica (critical — must be 3)
- PostgreSQL single replica (add read replicas at 10k DAU)

---

## C. Decision Log

| Decision | Chosen | Rejected | Reason |
|----------|--------|----------|--------|
| WS Auth | JWT in query param | JWT in cookie | Browsers cannot set WS headers |
| Sync | Dual-channel WS + WebRTC | Either alone | WS reliability, WebRTC latency |
| Session state | In-memory + Redis | Redis only | Hot path speed, cross-pod recovery |
| Persistence | PostgreSQL 16 | MongoDB | ACID for matching, existing schema |
| Infra | K3s on EC2 | ECS/Fargate | Existing ARM64 investment |
| Frontend | SSG export | SSR | Cheaper S3 hosting, infinite scale |
| Playback | YouTube IFrame | Self-hosted | DMCA, licensing |
| Cognitive profiles | Currently in-memory | Should be PostgreSQL | WRONG — must migrate |
| WS protocol | Raw JSON | Socket.IO | Simpler, validated by zod |
| Redis | Single replica | Cluster/Sentinel | Must change — SPOF |

---

## 4. Compliance & Budget

**Compliance:** GDPR (export/delete ✓, need consent mgmt), DMCA (takedown ✓, need auto-detection), SOC2 (no audit logs — add), Age verification (column exists, need <18 flow)

**Budget:** 5 engineers, ~$200-500/month AWS (K3s EC2 + S3/CF + ECR), YouTube free tier (10k/day), Piped free

---

## 5. Summary of Recommendations

**CRITICAL (before V1):**
1. Migrate cognitive profiles + spark state + song drops in-memory to PostgreSQL
2. Redis HA: 3-replica Cluster or Sentinel
3. Re-enable tests in CI + add E2E tests

**Important (V1):**
4. Spike WebRTC mesh vs SFU at 8+ clients
5. JWT token-in-header for REST
6. Custom HPA metric (active connections)
7. Terraform IaC for K8s manifests
8. Prometheus/Grafana + structured logging + OpenTelemetry
9. Add WebRTC TURN server

**Good for later:**
10. Mobile parity: host studio + player + settings

---

*Approved by the Architecture Review Board for Engineering. Critical items must be resolved before V1 release.*
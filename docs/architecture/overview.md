# Architecture Overview

**Last Updated:** 2026-08-27

## System Context

BEAT-Match is a full-stack web and mobile application that enables synchronized music listening sessions with real-time collaboration, music-based dating (Sparks), and social features. The system uses WebRTC for peer-to-peer data channels, WebSocket for signaling and real-time state sync, and PostgreSQL for persistent user data.

```mermaid
graph TB
    subgraph "Users"
        WEB[Web Browser]
        MOBILE[Mobile App]
    end

    subgraph "Frontend"
        FE[Next.js Web App<br/>React 18, TypeScript]
        MFE[React Native / Expo<br/>Mobile App]
    end

    subgraph "Backend (K3s on EC2)"
        WS[ws-gateway<br/>Node.js + Express<br/>WebSocket Server]
        YT[yt-api<br/>YouTube Search & Stream]
        REDIS[(Redis<br/>Session Cache)]
        PG[(PostgreSQL<br/>User Data)]
        GITEA[Gitea<br/>Self-hosted Git]
    end

    subgraph "AWS Cloud"
        S3[S3 Bucket<br/>Static Hosting]
        CF[CloudFront<br/>CDN]
        ECR[ECR<br/>Container Registry]
        CW[CloudWatch<br/>Monitoring]
    end

    subgraph "External APIs"
        YTAPI[YouTube Data API<br/>Piped Instances]
    end

    WEB --> CF
    CF --> S3
    MOBILE --> MFE
    FE --> WS
    MFE --> WS
    WS --> REDIS
    WS --> PG
    WS --> YT
    YT --> YTAPI
    ECR --> WS
    ECR --> YT
    CW --> WS
    CW --> YT

    subgraph "Agent Runtime"
        DSH[DeepSeek Harness]
    end
    DSH --> FE
    DSH --> WS
```

### Component Relationships

| Component | Communicates With | Protocol |
|-----------|-------------------|----------|
| Frontend | ws-gateway | WebSocket (/ws?token=<jwt>) |
| Frontend | yt-api | HTTP REST |
| Frontend | YouTube IFrame | JavaScript API |
| Mobile | ws-gateway | WebSocket (/ws?token=<jwt>) |
| Mobile | yt-api | HTTP REST |
| ws-gateway | Redis | TCP (ioredis) |
| ws-gateway | PostgreSQL | TCP (pg) |
| ws-gateway | yt-api | HTTP reverse proxy |
| ws-gateway | S3 | AWS SDK (optional) |

### Data Flow

1. **Session Creation**: Host browser sends WebSocket `create` message; ws-gateway creates session in Redis hash + in-memory store; returns session ID.
2. **Guest Join**: Guest sends `join` message; ws-gateway validates PIN; Redis session rehydration; server broadcasts `joined` and `state-init`; client connects to host via WebRTC P2P.
3. **Media Sync**: Host plays/pauses YouTube video; WebRTC data channel sends `sync` message; ws-gateway broadcasts to all session clients; clients synchronize playback.
4. **Sparks Dating**: User completes quiz; cognitive profile stored; harmonic matching computes similarity; spark created with blindfold/reveal/extension/decide phases.
5. **Chat**: Client sends `chat` message; ws-gateway validates and sanitizes; broadcasts to session members.

## Technology Stack

### By Layer

| Layer | Technology | Version | Purpose |
|-------|------------|---------|---------|
| **Frontend** | React | 18.3.1 | UI library |
| | Next.js | 14.2.5 | Web framework (App Router) |
| | TypeScript | 5.x | Type safety |
| | GSAP | 3.15.0 | Animation engine |
| | Lenis | 1.3.25 | Smooth scrolling |
| | OGL | 1.0.11 | WebGL graphics |
| **Backend** | Node.js | >=18.0.0 | Runtime |
| | Express | 4.21.0 | HTTP framework |
| | ws | 8.18.0 | WebSocket server |
| | ioredis | 5.4.1 | Redis client |
| | pg | 8.22.0 | PostgreSQL driver |
| | jsonwebtoken | 9.0.3 | JWT auth |
| | bcryptjs | 3.0.3 | Password hashing |
| | zod | 4.4.3 | Input validation |
| | helmet | 7.1.0 | Security headers |
| | multer-s3 | 2.10.0 | File uploads |
| | uuid | 10.0.0 | Session IDs |
| | validator | 13.12.0 | Input sanitization |
| **Mobile** | React Native | 0.74.0 | Mobile framework |
| | Expo | 51.0.0 | Build tooling |
| | expo-secure-store | 13.0.2 | Secure storage |
| | react-native-webview | 14.0.1 | WebView component |
| **yt-api** | Express | 4.21.0 | Microservice |
| | yt-search | 2.11.0 | YouTube search |
| | ytmusic-api | 5.3.1 | YouTube Music |
| | Piped API | - (proxies) | Stream extraction |
| **Agent** | DeepSeek Harness | - | AI agent runtime |
| | Laguna-S | 2.1 | AI backend |
| **Infrastructure** | K3s | - | Kubernetes distribution |
| | Terraform | >=1.0 | IaC |
| | AWS CLI | - | Cloud operations |
| | Docker | - | Containerization |

### Shared Types

The `@beat-match/shared` package exports TypeScript interfaces used across frontend, mobile, and backend:

- `User` - Client identity (clientId, username, isHost)
- `Session` - Listening session state
- `SessionState` - idle | playing | paused | buffering
- `WSMessage` / `ClientMessage` / `ServerMessage` - WebSocket protocol types

## Key Design Decisions

### 1. WebSocket for Real-Time Sync
The ws-gateway manages session state (video playback, user roster, chat) via WebSocket. This is more reliable than pure WebRTC data channels for state broadcast because WebSocket provides guaranteed delivery and cross-pod coordination via Redis pub/sub.

### 2. WebRTC for Peer-to-Peer Data Channels
WebRTC data channels (via `WebRTCManager` on the frontend) carry sync messages between peers with lower latency than relayed WebSocket. The WebSocket server acts as the signaling channel only.

### 3. JWT Authentication
JWT tokens are issued at login/register and passed as a query parameter (`?token=<jwt>`) during WebSocket upgrade. This is because browsers cannot set custom headers on WebSocket connections. Tokens expire after 7 days and can be refreshed via `POST /api/auth/refresh`.

### 4. Redis for Session Persistence and Cross-Pod Coordination
Session metadata is mirrored to Redis so other pods can rehydrate sessions when a client reconnects to a different pod, sessions survive pod restarts, and cross-pod broadcast works via Redis pub/sub with deduplication.

### 5. In-Memory Session Store with Redis Backing
Active sessions live in memory for fast access. Redis is used for persistence and cross-pod communication. The server degrades gracefully to in-memory-only mode when Redis is unavailable.

### 6. StatefulSets for Stateful Services
PostgreSQL and Redis run as Kubernetes StatefulSets with persistent volume claims, ensuring stable network identities and persistent storage.

### 7. ARM64 Architecture
The EC2 instance runs ARM64 (aarch64). Docker images are built with `--platform linux/arm64` via GitHub Actions buildx. x86_64 images will fail with `exec format error`.

### 8. Graceful Degradation
The backend starts even if PostgreSQL or Redis is unavailable, allowing local development without full infrastructure and preventing cascading failures in production.

### 9. YouTube IFrame API for Audio Playback
The frontend uses the YouTube IFrame API for audio/video playback rather than self-hosted audio files. The yt-api microservice proxies YouTube search and stream extraction through Piped instances.

### 10. S3 Upload with Graceful Fallback
File uploads to S3 are optional. If S3 is not configured, the backend returns 501 and continues in YouTube-only mode.

## Project Layout

```
BEAT-Match/
├── packages/
│   ├── backend/          # Node.js Express + WebSocket server
│   ├── frontend/         # Next.js web application
│   ├── mobile/           # React Native / Expo app
│   ├── shared/           # Shared TypeScript types
│   └── yt-api/           # YouTube search/stream microservice
├── k8s/                  # Kubernetes manifests (K3s)
├── terraform/            # AWS IaC (Terraform)
├── scripts/              # Deployment & utility scripts
├── .github/workflows/    # CI/CD pipelines
├── docs/                 # This documentation
├── AGENTS.md             # Agent memory
├── README.md
├── docker-compose.yml    # Local development compose
└── package.json          # Root workspace
```

## Related Documents

- [Backend Architecture](backend.md)
- [Frontend Architecture](frontend.md)
- [Mobile Architecture](mobile.md)
- [Database Architecture](database.md)
- [Infrastructure Architecture](infrastructure.md)
- [REST API Reference](../api/rest-api.md)
- [WebSocket Protocol](../api/websocket.md)
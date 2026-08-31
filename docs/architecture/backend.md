# Backend Architecture

**Last Updated:** 2026-08-27

## Overview

The backend (`packages/backend/`) is the core server for BEAT-Match, providing HTTP REST APIs and a real-time WebSocket sync layer. It is built on Node.js with Express and the `ws` library, with Redis for session persistence and cross-pod communication, and PostgreSQL for persistent user data.

## Directory Structure

```
packages/backend/
├── server.js              # Entry point: wires Express + WS + Redis + Postgres
├── ntp.js                 # NTP time server (UDP port 123)
├── s3-uploader.js         # S3 file upload integration (optional)
├── package.json
└── src/
    ├── config.js          # Environment-driven configuration
    ├── auth.js            # JWT authentication & authorization
    ├── routes.js          # REST API route registration
    ├── routes/
    │   ├── sparks.js      # Sparks REST routes
    │   └── goldenHour.js  # Golden Hour REST routes
    ├── handlers.js        # WebSocket message handlers
    ├── wsServer.js        # WebSocket server lifecycle (createWsServer)
    ├── sessionStore.js    # In-memory session registry
    ├── redis.js           # Redis integration (session + pub/sub)
    ├── db.js              # PostgreSQL schema & query helper
    ├── validation.js      # Zod schema validation for WS messages
    ├── logger.js          # Structured JSON logger
    ├── leaderboard.js     # Event tracking & leaderboard
    ├── cognitive.js       # Music preference profiles (5-axis)
    ├── harmonicMatch.js   # Similarity matching algorithm
    ├── sparkEngine.js     # Music dating engine
    ├── goldenHour.js      # Scheduled listening sessions
    ├── songDrops.js       # Song drop feature
    ├── invite.js          # Invite code system
    ├── moderation.js      # Reporting & blocking
    ├── privacy.js         # GDPR (delete/export data)
    ├── shareCards.js      # Social share card generation
    ├── stats.js           # User statistics (streaks)
    ├── sweeper.js         # Stale session cleanup
    ├── validation.js      # Zod message validation
    └── s3-uploader.js     # S3 upload module
```

## Server Entry Point (server.js)

The `server.js` file wires together all components:

1. Creates an Express app with helmet, CORS, and JSON body parsing
2. Registers all REST routes via `registerRoutes(app)`
3. Creates the HTTP server and attaches the WebSocket server via `createWsServer(server)`
4. On startup (`start()`):
   - Initializes S3 (optional, degrades gracefully)
   - Initializes PostgreSQL schema (`initDb()`)
   - Connects to Redis and recovers active sessions
   - Starts the NTP time server
   - Starts the session sweeper
   - Starts the Golden Hour scheduler
   - Listens on `config.server.port` (default 3001)
5. On shutdown (`shutdown()`):
   - Stops the sweeper
   - Closes the WebSocket server
   - Persists all active sessions to Redis
   - Sends a `reconnect` message to all connected clients

## REST API Endpoints

### Authentication

| Method | Path | Purpose | Auth | Rate Limit |
|--------|------|---------|------|------------|
| POST | /api/auth/register | User registration | No | 20/15min |
| POST | /api/auth/login | User login | No | 20/15min |
| POST | /api/auth/refresh | Refresh JWT token | Yes | Standard |
| GET | /api/auth/me | Get current user | Yes | Standard |
| DELETE | /api/auth/account | Delete account (GDPR) | Yes | Standard |
| GET | /api/auth/export | Export user data (GDPR) | Yes | Standard |
| POST | /api/auth/verify-email | Verify email address | Yes | Standard |
| POST | /api/auth/forgot-password | Request password reset | No | Standard |
| POST | /api/auth/reset-password | Reset password | No | Standard |

### Spaces (Listening Sessions)

| Method | Path | Purpose | Auth |
|--------|------|---------|------|
| GET | /api/spaces | List public sessions | No |
| GET | /api/spaces/:id | Get session details | No |
| POST | /api/spaces/:id/kick | Kick a user from session | Yes (host) |
| POST | /api/spaces/:id/mute | Mute/unmute a user | Yes (host) |
| POST | /api/spaces/:id/invite | Create invite code | Yes (host) |
| GET | /api/invite/:code | Resolve invite code | No |

### Sparks (Music Dating)

| Method | Path | Purpose | Auth |
|--------|------|---------|------|
| GET | /api/sparks/quiz | Get quiz axes | Yes |
| PUT | /api/sparks/quiz | Save cognitive profile | Yes |
| GET | /api/sparks/quiz/:userId | Get profile by user | Yes |
| GET | /api/sparks/matches | List harmonic matches | Yes |
| POST | /api/sparks/find-match | Find a match for target user | Yes |
| POST | /api/sparks/create | Create a spark | Yes |
| GET | /api/sparks/:id | Get spark state | Yes |
| POST | /api/sparks/:id/vibe | Submit a vibe drop | Yes |
| POST | /api/sparks/:id/decide | Submit extend/reject decision | Yes |

### Golden Hour

| Method | Path | Purpose | Auth |
|--------|------|---------|------|
| GET | /api/golden-hour | Get current golden hour state | No |
| POST | /api/golden-hour/vote | Vote pass/fail | Yes |

### Song Drops

| Method | Path | Purpose | Auth |
|--------|------|---------|------|
| POST | /api/song-drops | Create a song drop | Yes |
| GET | /api/song-drops/:token | Claim a song drop | Yes |
| GET | /api/song-drops/:token/status | Check drop status | No |

### Moderation

| Method | Path | Purpose | Auth |
|--------|------|---------|------|
| POST | /api/moderation/report | File a report | Yes |
| POST | /api/moderation/block | Block a user | Yes |
| DELETE | /api/moderation/block/:userId | Unblock a user | Yes |
| GET | /api/moderation/blocks | List blocked users | Yes |

### Other

| Method | Path | Purpose | Auth |
|--------|------|---------|------|
| GET | /health | Health check | No |
| GET | /ready | Readiness probe | No |
| POST | /api/upload | Upload file to S3 | Yes |
| GET | /api/diag | Diagnostics | No |
| GET | /api/leaderboard | Get leaderboard | No |
| GET | /api/share/:type/:id | Get share card | No |
| GET | /api/share/preview/:type/:id | Get share preview metadata | No |
| POST | /api/notifications/register | Register push endpoint | Yes |
| GET | /api/admin/stats | Admin stats dashboard | Yes (admin) |
| GET | /api/users/me/stats | Current user stats | Yes |

### YouTube Proxy

All requests to `config.youtube.proxyPath` (default: `/api/youtube/*`) are reverse-proxied to the yt-api microservice. This allows the frontend to access YouTube APIs through the backend without CORS issues.

## WebSocket Protocol

### Connection

WebSocket endpoint: `wss://<host>/ws?token=<jwt>`

The JWT token is required for authentication during the WebSocket upgrade handshake. Tokens are passed as a query parameter because browsers cannot set custom headers on WebSocket connections. Invalid or expired tokens receive HTTP 401 and the connection is rejected.

### Rate Limiting

Each IP address is limited to 20 WebSocket connections per 60 seconds. Exceeding this limit results in the connection being closed with code 1013.

### Message Flow

```
Client                    WebSocket Server (ws-gateway)     Redis        Other Pods
  |                              |                          |              |
  |--- create/join/rejoin ------>|                          |              |
  |                              |--- hset/hgetall ------->|              |
  |                              |<------ session data ----|              |
  |<-- joined/state-init --------|                          |              |
  |                              |--- publish ------------->|----> broadcast to other pods
  |                              |                          |              |
  |-- sync/chat/kick/etc ------->|                          |              |
  |                              |--- broadcast ----------> |              |
  |                              |   (local clients)      |              |
  |                              |--- publish ----------->|----> other pods
  |<-- sync/chat/etc ------------|                          |              |
  |<-- pub/sub broadcast ---------|<------ publish---------|              |
```

### WebSocket Message Types

See [WebSocket Protocol](../api/websocket.md) for the complete message reference.

## Session Management

### In-Memory Session Store

Active sessions are stored in a `Map` (`activeSessions`) in the `sessionStore.js` module. Each session contains:

- `id`: 8-character uppercase alphanumeric session ID
- `host`: ClientId of the host
- `pin`: Optional session PIN (4-8 digits)
- `maxUsers`: Maximum number of users (default 20, hard cap 20)
- `clients`: Map of clientId -> { ws, username, isHost }
- `videoId`: Currently playing YouTube video ID
- `videoTitle`: Title of the current video
- `currentState`: idle | playing | paused
- `currentPosition`: Playback position in seconds
- `lastSyncTime`: Timestamp of last sync

### Redis Persistence

Session metadata is persisted to Redis using:

- `session:<sessionId>`: Hash with session metadata (host, pin, maxUsers, videoId, videoTitle, currentState, currentPosition, lastSync, createdAt)
- `session:<sessionId>:users`: Hash of user roster entries
- TTL: 24 hours (configurable via `REDIS_SESSION_TTL`)

On startup, the server recovers sessions from Redis. When a client reconnects to a different pod, the session is rehydrated from Redis.

### Session Lifecycle

1. **Create**: Host sends `create` message → session created → session data stored in Redis
2. **Join**: Guest sends `join` message → session rehydrated from Redis if needed → client added to session → `joined` and `state-init` messages sent
3. **Sync**: Host sends `sync` message → playback state updated → broadcast to all clients → persisted to Redis
4. **Rejoin**: Client reconnects with same clientId → pending leave timeout cancelled → client re-added to session
5. **Leave**: Client disconnects → 3-second debounce → if no reconnect, client removed → if host leaves, first remaining client promoted to host
6. **Sweep**: Sessions with no clients for 5+ minutes are cleaned up by the sweeper

## Authentication & Authorization

### JWT Flow

1. **Registration**: `POST /api/auth/register` with username, email, password → server validates input → checks for existing user → hashes password with bcrypt (12 rounds) → creates user in PostgreSQL → issues JWT
2. **Login**: `POST /api/auth/login` with username, password → server looks up user → compares bcrypt hash → issues JWT
3. **Token**: JWT payload includes `sub` (user UUID), `username`, `role`. Expires in 7 days.
4. **Auth Middleware**: For protected routes, the `Authorization: Bearer <token>` header is validated. For WebSocket, the token is passed as a `?token=` query parameter during the upgrade handshake.
5. **Refresh**: `POST /api/auth/refresh` issues a new JWT for the authenticated user.

### Password Policy

- Minimum 8 characters, maximum 128
- Bcrypt hashing with 12 salt rounds
- Username: 2-30 characters, alphanumeric + underscores/dots/hyphens

## Database Schema

See [Database Architecture](database.md) for the complete schema.

### Tables (Quick Reference)

| Table | Purpose |
|-------|---------|
| users | User accounts with bcrypt password_hash |
| cognitive_profiles | 5-axis music preference profiles |
| matches | Spark match results between users |
| messages | Private messages between matched users |
| spaces | Listening session metadata |
| space_participants | Session participant roster |
| golden_hour_votes | Golden Hour voting records |
| songs | YouTube song catalog |
| dmca_log | DMCA takedown records |

## Cross-Pod Communication

When running multiple ws-gateway pods, Redis pub/sub is used for cross-pod message broadcast:

- Channel: `session-broadcast:<sessionId>`
- Local broadcasts are tagged with a signature to prevent double-delivery
- Signatures are purged after 10 seconds
- Addressable messages (offer/answer/ice-candidate/request_sync) are delivered to specific clients

## Logging

The structured logger (`logger.js`) emits:

- **Production**: One JSON object per line with `ts`, `level`, `msg` fields
- **Development**: Human-readable format with timestamp and uppercase level tag

Log levels: `error` (0), `warn` (1), `info` (2), `debug` (3). Configurable via `LOG_LEVEL` env var.

## Related Documents

- [Architecture Overview](overview.md)
- [Database Architecture](database.md)
- [REST API Reference](../api/rest-api.md)
- [WebSocket Protocol](../api/websocket.md)
- [Development Setup](../development/setup.md)
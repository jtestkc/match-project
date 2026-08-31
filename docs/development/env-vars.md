# Environment Variables Reference

**Last Updated:** 2026-08-27

> **Note:** This document is partially generated from source code. Manual edits are respected but may be overwritten by automated updates via npm run docs:update.

## Overview

Environment variables for all BEAT-Match services.

## Backend (ws-gateway)

Source: packages/backend/src/config.js, auth.js, db.js, s3-uploader.js

### Server Configuration

| Variable | Type | Default | Required | Description |
|----------|------|---------|----------|-------------|
| PORT | number | 3001 | No | Server listen port |
| HOST | string | 0.0.0.0 | No | Server bind address |
| NODE_ENV | string | development | No | Node environment |

### CORS Configuration

| Variable | Type | Default | Required | Description |
|----------|------|---------|----------|-------------|
| CORS_ORIGIN | string | * | No | CORS allowed origins |

### Redis Configuration

| Variable | Type | Default | Required | Description |
|----------|------|---------|----------|-------------|
| REDIS_URL | string | (none) | Yes | Redis connection URL |
| REDIS_HOST | string | localhost | No | Redis host address |
| REDIS_PORT | number | 6379 | No | Redis port |
| REDIS_SESSION_TTL | number | 86400 | No | Redis session TTL in seconds |

### YouTube Proxy Configuration

| Variable | Type | Default | Required | Description |
|----------|------|---------|----------|-------------|
| YT_API_URL | string | http://localhost:3002 | No | yt-api service URL |

### Session Configuration

| Variable | Type | Default | Required | Description |
|----------|------|---------|----------|-------------|
| MAX_USERS_PER_SESSION | number | 20 | No | Maximum users per Space session |
| LEAVE_DEBOUNCE_MS | number | 3000 | No | Leave debounce delay in milliseconds |

### Input Limits

| Variable | Type | Default | Required | Description |
|----------|------|---------|----------|-------------|
| USERNAME_MAX | number | 30 | No | Maximum username length |
| PIN_MIN | number | 4 | No | Minimum PIN length |
| PIN_MAX | number | 8 | No | Maximum PIN length |
| MESSAGE_MAX | number | 1000 | No | Maximum message length in characters |
| VIDEO_ID_MAX | number | 50 | No | Maximum video ID length (internal) |
| VIDEO_TITLE_MAX | number | 200 | No | Maximum video title length (internal) |
| CLIENT_ID_MAX | number | 64 | No | Maximum client ID length (internal) |

### Rate Limiting

| Variable | Type | Default | Required | Description |
|----------|------|---------|----------|-------------|
| RATE_LIMIT_WINDOW_MS | number | 900000 | No | Rate limit window in milliseconds |
| RATE_LIMIT_API | number | 100 | No | API rate limit (requests per window) |
| RATE_LIMIT_UPLOAD | number | 10 | No | Upload rate limit (requests per window) |
| RATE_LIMIT_DIAG | number | 5 | No | Diagnostics rate limit (requests per window) |
| RATE_LIMIT_YOUTUBE_WINDOW_MS | number | 60000 | No | YouTube API rate limit window in ms |
| RATE_LIMIT_YOUTUBE | number | 30 | No | YouTube API rate limit (requests per window) |
| WS_RATE_LIMIT_MAX | number | 20 | No | WebSocket rate limit per IP address |
| WS_RATE_LIMIT_WINDOW_MS | number | 60000 | No | WebSocket rate limit window in ms |

### Heartbeat Configuration

| Variable | Type | Default | Required | Description |
|----------|------|---------|----------|-------------|
| HEARTBEAT_INTERVAL_MS | number | 3000 | No | Heartbeat interval in milliseconds |

### Logging Configuration

| Variable | Type | Default | Required | Description |
|----------|------|---------|----------|-------------|
| LOG_LEVEL | string | info | No | Log verbosity level |

### Auth Configuration

| Variable | Type | Default | Required | Description |
|----------|------|---------|----------|-------------|
| JWT_SECRET | string | (dev fallback) | No | JWT signing secret key |
| JWT_EXPIRES_IN | string | 7d | No | JWT token expiration duration |

### PostgreSQL Configuration

| Variable | Type | Default | Required | Description |
|----------|------|---------|----------|-------------|
| PGHOST | string | localhost | No | PostgreSQL host |
| PGPORT | number | 5432 | No | PostgreSQL port |
| PGDATABASE | string | beatmatch | No | PostgreSQL database name |
| PGUSER | string | beatmatch | No | PostgreSQL user |
| PGPASSWORD | string | (empty) | No | PostgreSQL password |
| DATABASE_URL | string | (none) | Yes | PostgreSQL connection string |

### AWS S3 Configuration

| Variable | Type | Default | Required | Description |
|----------|------|---------|----------|-------------|
| S3_BUCKET_NAME | string | beat-match-uploads | No | S3 bucket name for uploads |
| AWS_REGION | string | eu-north-1 | No | AWS region |
| S3_UPLOAD_ENABLED | boolean | false | No | Enable S3 file uploads |

### NTP Configuration

| Variable | Type | Default | Required | Description |
|----------|------|---------|----------|-------------|
| NTP_ENABLED | boolean | true | No | Enable NTP time synchronization |
| NTP_SERVER | string | pool.ntp.org | No | NTP server hostname |

### DMCA Configuration

| Variable | Type | Default | Required | Description |
|----------|------|---------|----------|-------------|
| DMCA_ENABLED | boolean | true | No | Enable DMCA takedown endpoint |

### Kubernetes Configuration

| Variable | Type | Default | Required | Description |
|----------|------|---------|----------|-------------|
| HOSTNAME | string | (auto) | No | Pod hostname (Kubernetes) |

## yt-api Service

Source: packages/yt-api/server.js

| Variable | Type | Default | Required | Description |
|----------|------|---------|----------|-------------|
| PORT | number | 3002 | No | yt-api server listen port |
| RATE_LIMIT_WINDOW_MS | number | 900000 | No | Rate limit window in milliseconds |
| RATE_LIMIT_API | number | 100 | No | API rate limit (requests per window) |
| RATE_LIMIT_YOUTUBE_WINDOW_MS | number | 60000 | No | YouTube API rate limit window in ms |
| RATE_LIMIT_YOUTUBE | number | 30 | No | YouTube API rate limit (requests per window) |
| RATE_LIMIT_STREAM | number | 20 | No | Stream rate limit (requests per window) |
| PIPED_INSTANCE | string | https://piped.kavin.rocks | No | Piped proxy instance URL |
| YOUTUBE_API_KEY | string | (none) | Yes | YouTube Data API v3 key |

## Mobile App

Source: packages/mobile/src/config.ts

| Variable | Type | Default | Required | Description |
|----------|------|---------|----------|-------------|
| EXPO_PUBLIC_WS_URL | string | wss://beatmatch.com/ws | No | Production WebSocket URL for mobile |
| EXPO_PUBLIC_API_URL | string | https://beatmatch.com/api | No | Production API base URL for mobile |

## Frontend

Source: packages/frontend/src/lib/api.ts, lib/session.ts

| Variable | Type | Default | Required | Description |
|----------|------|---------|----------|-------------|
| NEXT_PUBLIC_API_URL | string | http://localhost:3001 | No | Frontend API base URL |
| NEXT_PUBLIC_WS_URL | string | ws://localhost:3001 | No | Frontend WebSocket URL |

## Configuration Priority

Environment variables take precedence over config file values. Kubernetes secrets and Docker environment variables provide runtime configuration at deployment time.

## Related Documents

- [Setup Guide](setup.md)
- [Backend Architecture](../architecture/backend.md)
- [API Reference](../api/rest-api.md)

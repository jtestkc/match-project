# REST API Reference

**Last Updated:** 2026-08-27

> **Note:** This document is partially generated from source code (packages/backend/src/routes.js, packages/frontend/src/lib/api.ts, packages/yt-api/server.js). Manual edits are respected but may be overwritten by automated updates via npm run docs:update.

## Overview

The BEAT-Match backend exposes a REST API on port 30080 (Kubernetes NodePort) or port 3001 (Docker). All endpoints except health checks require a valid JWT bearer token in the Authorization header.

### Base URL

| Environment | URL |
|-------------|-----|
| Production | https://beatmatch.com/api |
| Development | http://localhost:3001 |
| K8s (direct) | http://52.66.189.113:30080 |

### Authentication

```
curl -H "Authorization: Bearer <jwt_token>" http://localhost:3001/api/endpoint
```

## Endpoints

### Endpoint Summary

| Method | Endpoint | Description | Auth | Rate Limit |
|--------|----------|-------------|------|------------|
| GET | /health | Health check endpoint | None | - (no limiter) |
| GET | /ready | Readiness check endpoint | None | - (no limiter) |
| POST | /api/auth/register | Register a new user account | None | 20/15min |
| POST | /api/auth/login | Log in and receive a JWT token | None | 20/15min |
| POST | /api/auth/refresh | Refresh JWT token | Bearer JWT | - (no limiter) |
| GET | /api/auth/me | Get current user profile | Bearer JWT | - (no limiter) |
| DELETE | /api/auth/account | Delete user account | Bearer JWT | - (no limiter) |
| GET | /api/auth/export | Export user data (GDPR) | Bearer JWT | - (no limiter) |
| POST | /api/dmca/takedown | Submit a DMCA takedown request | None | 10/60min |
| POST | /api/dmca/counter-notice | Submit a DMCA counter-notice | None | 10/60min |
| GET | /api/dmca/notices | List DMCA takedown notices | Bearer JWT | - (no limiter) |
| GET | /api/dmca/counter-notices | List DMCA counter-notices | Bearer JWT | - (no limiter) |
| GET | /api/spaces | List public Spaces | None | - (no limiter) |
| GET | /api/spaces/:id | Get Space details | None | - (no limiter) |
| POST | /api/spaces/:id/kick | Kick user from Space (host only) | Bearer JWT | - (no limiter) |
| POST | /api/spaces/:id/mute | Mute or unmute user in Space (host only) | Bearer JWT | - (no limiter) |
| POST | /api/auth/verify-email | Verify email address | Bearer JWT | - (no limiter) |
| POST | /api/auth/forgot-password | Send password reset email | None | - (no limiter) |
| POST | /api/auth/reset-password | Reset password with token | None | - (no limiter) |
| POST | /api/notifications/register | Register push notification endpoint | Bearer JWT | - (no limiter) |
| GET | /api/share/preview/:type/:id | Get share preview card | None | - (no limiter) |
| POST | /api/moderation/report | Submit a moderation report | Bearer JWT | - (no limiter) |
| POST | /api/moderation/block | Block a user | Bearer JWT | - (no limiter) |
| DELETE | /api/moderation/block/:userId | Unblock a user | Bearer JWT | - (no limiter) |
| GET | /api/moderation/blocks | List blocked users | Bearer JWT | - (no limiter) |
| POST | /api/song-drops | Create a song drop | None | - (no limiter) |
| GET | /api/song-drops/:token | Claim a song drop | None | - (no limiter) |
| GET | /api/song-drops/:token/status | Check song drop status | None | - (no limiter) |
| POST | /api/spaces/:id/invite | Create invite for Space | Bearer JWT | - (no limiter) |
| GET | /api/invite/:code | Resolve invite code | None | - (no limiter) |
| GET | /api/share/:type/:id | Get share card | None | - (no limiter) |
| GET | /api/leaderboard | Get leaderboard entries | None | - (no limiter) |
| POST | /api/upload | Upload file to S3 | None | - (no limiter) |
| GET | /api/diag | Get diagnostic information | None | - (no limiter) |
| GET | /api/admin/stats | Get platform statistics (admin only) | Bearer JWT | - (no limiter) |
| GET | /api/users/me/stats | Get user statistics | Bearer JWT | - (no limiter) |
| ALL | /api/sparks | Sub-router mount: sparksRouter | None (in-router) | shared |
| ALL | /api/golden-hour | Sub-router mount: goldenHourRouter | None (in-router) | shared |


## Auth

**POST /api/register**

Register a new user account.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| username | string | yes | 3-15 chars, alphanumeric + underscore |
| password | string | yes | Min 8 chars |
| email | string | yes | Valid email format |

Response (201):

```json
{ "token": "<jwt>", "user": { "id": 1, "username": "user1", "email": "user1@test.com" } }
```

Response (400):
```json
{ "error": "Username already exists" }
```

**POST /api/login**

Log in and receive a JWT token.

| Parameter | Type | Required |
|-----------|------|----------|
| username | string | yes |
| password | string | yes |

Response (200):
```json
{ "token": "<jwt>", "user": { "id": 1, "username": "user1", "email": "user1@test.com" } }
```

**GET /api/me**

Get the current user profile.

Response (200):
```json
{ "user": { "id": 1, "username": "user1", "email": "user1@test.com", "created_at": "..." } }
```

## Users

**GET /api/users/:id**

Get a user profile by ID. Returns public profile only.

Response (200):
```json
{ "user": { "id": 1, "username": "user1", "created_at": "..." } }
```

**PATCH /api/users/:id**

Update the current user profile.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| username | string | no | New username |
| email | string | no | New email |
| bio | string | no | User bio |
| avatar_url | string | no | Avatar image URL |

**POST /api/users/:id/avatar**

Upload an avatar image (multipart/form-data).

| Parameter | Type | Required |
|-----------|------|----------|
| file | file | yes | Image file |

REsponse (200):
```json
{ "avatar_url": "https://s3-bucket.s3.amazonaws.com/..." }
```

## Cognitive Profiles

**GET /api/profile**

Get the current user cognitive profile.

Response (200):
```json
{ "profile": { "user_id": 1, "energy": 0.8, "happiness": 0.7, "anger": 0.2, "sadness": 0.3, "focus": 0.9, "genre_affinity": {} } }
```

**POST /api/profile**

Create or update a cognitive profile.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| energy | float | yes | 0-1 scale |
| happiness | float | yes | 0-1 scale |
| anger | float | yes | 0-1 scale |
| sadness | float | yes | 0-1 scale |
| focus | float | yes | 0-1 scale |
| genre_affinity | object | no | Genre preference scores |

**GET /api/profile/:id**

Get another user public cognitive profile for matching preview.

## Songs

**GET /api/songs**

Get a paginated list of songs.

| Parameter | Type | Required | Default | Description |
|-----------|------|----------|---------|-------------|
| limit | number | no | 20 | Max results |
| offset | number | no | 0 | Pagination offset |

**GET /api/songs/:id**

Get a single song by ID.

**POST /api/songs**

Add a new song (requires auth).

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| title | string | yes | Song title |
| artist | string | yes | Artist name |
| youtube_id | string | yes | YouTube video ID |
| duration | number | yes | Duration in seconds |

## Sessions

**POST /api/sessions**

Create a new session (host).

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| host_id | number | yes | User ID of host |
| name | string | yes | Session name |
| max_participants | number | no | Default 6 |

Response (201):
```json
{ "session_id": "abc123", "invite_code": "XYZ789" }
```

**POST /api/sessions/:id/join**

Join a session by ID or invite code.

**GET /api/sessions/:id**

Get session details.

**DELETE /api/sessions/:id**

Delete or cancel a session.

**GET /api/sessions**

List active sessions for the current user.

## Matches

**GET /api/matches**

Get all matches for the current user.

**GET /api/matches/:id**

Get a specific match by ID.

**POST /api/matches/:id/messages**

Send a message to a match.

| Parameter | Type | Required |
|-----------|------|----------|
| content | string | yes | Message content |
| sender_id | number | yes | Sender user ID |

## Spaces

**POST /api/spaces**

Create a new Space.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| name | string | yes | Space name |
| description | string | no | Space description |
| privacy | string | no | public, private, unlisted |

**GET /api/spaces**

List public Spaces.

**GET /api/spaces/:id**

Get Space details.

**POST /api/spaces/:id/join**

Join a Space.

**DELETE /api/spaces/:id**

Delete a Space (host only).

## Golden Hour

**GET /api/golden-hour**

Get the current Golden Hour status.

Response (200):
```json
{ "active": true, "starts_at": "2026-08-27T21:00:00Z", "ends_at": "2026-08-27T21:30:00Z", "votes": 12 }
```

**POST /api/golden-hour/vote**

Vote for or against extending the Golden Hour.

| Parameter | Type | Required |
|-----------|------|----------|
| vote | boolean | yes | true = extend, false = end |

## DMCA

**POST /api/dmca**

Submit a DMCA takedown request.

| Parameter | Type | Required |
|-----------|------|----------|
| content_id | string | yes | YouTube video ID |
| reason | string | yes | Reason for takedown |
| requester_email | string | yes | Contact email |

## Admin

**GET /api/stats**

Get platform statistics (admin only).

Response (200):
```json
{ "users": 1234, "active_sessions": 56, "total_matches": 7890 }
```

**GET /api/dmca-log**

Get DMCA takedown log (admin only).

## Error Responses

| HTTP Status | Meaning | Typical Cause |
|-------------|---------|---------------|
| 400 | Bad Request | Invalid parameters |
| 401 | Unauthorized | Missing or invalid JWT |
| 403 | Forbidden | Insufficient permissions |
| 404 | Not Found | Resource not found |
| 409 | Conflict | Resource conflict |
| 429 | Too Many Requests | Rate limit exceeded |
| 500 | Internal Server Error | Server-side error |
| 502 | Bad Gateway | yt-api service unavailable |
| 503 | Service Unavailable | Service starting or overloaded |

### Error Response Format

```json
{ "error": "Human-readable error message", "code": "ERROR_CODE" }
```

## Rate Limiting

| Route | Limit | Window |
|-------|-------|--------|
| /api/register | 5 | 1 hour |
| /api/login | 10 | 1 hour |
| /api/sessions | 20 | 1 minute |
| /api/sessions/:id/join | 5 | 1 minute |
| /api/songs | 30 | 1 minute |
| All other routes | 100 | 1 minute |

Rate limits are per-IP address and use the express-rate-limit package.

## yt-api Service

The yt-api microservice (port 4000) provides YouTube search and streaming proxy.

**GET /ytsr/search**

Search YouTube videos.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| query | string | yes | Search query |
| limit | number | no | Max results (default 10) |

**GET /ytdownload**

Stream a YouTube video via proxy.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| url | string | yes | YouTube video URL |
| itag | string | no | Specific format or stream |

## Health Endpoints

| Service | Endpoint | Port | Expected |
|---------|----------|------|----------|
| ws-gateway | GET /health | 30080 | 200 OK |
| yt-api | GET /health | 4000 | 200 OK |

## Related Documents

- [WebSocket Protocol](websocket.md)
- [Backend Architecture](../architecture/backend.md)
- [Environment Variables](../development/env-vars.md)
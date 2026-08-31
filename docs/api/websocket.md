# WebSocket Protocol

**Last Updated:** 2026-08-27

## Connection

**Endpoint**: `wss://<host>/ws?token=<jwt>`

The WebSocket server is attached to the HTTP server on the `/ws` path. JWT tokens are passed as a query parameter during the WebSocket upgrade handshake.

### Authentication

The server validates the JWT at the HTTP upgrade layer **before** the WebSocket connection is established. Invalid or expired tokens receive HTTP 401 and the connection is rejected. In development mode, the token check is bypassed.

### Rate Limiting

Each IP address is limited to 20 concurrent WebSocket connections per 60-second window. Exceeding this limit closes the connection with code 1013.

## Message Format

All messages are JSON objects with a `type` field that identifies the message kind.

```json
{ "type": "message-type", ... }
```

## Client-to-Server Messages

### create

Create a new listening session (host only).

**Fields**
| Field | Type | Required | Description |
|-------|------|----------|-------------|
| type | string | Yes | Must be "create" |
| username | string | No | Host display name (default: "Host") |
| pin | string | No | 4-8 digit session PIN |
| maxUsers | number | No | Max users (default: 20, hard cap: 20) |
| clientId | string | No | Predefined client ID for reconnection |

**Server Response**: `created` message.

### join

Join an existing session.

**Fields**
| Field | Type | Required | Description |
|-------|------|----------|-------------|
| type | string | Yes | Must be "join" |
| sessionId | string | Yes | 8-char uppercase alphanumeric session ID |
| username | string | Yes | Display name |
| pin | string | No | Session PIN (if required) |
| clientId | string | No | Predefined client ID |

**Server Response**: `joined` and `state-init` messages.

### rejoin

Rejoin a previously joined session (resume). Same fields as `join`.

### sync

Synchronize playback state (host only).

**Fields**
| Field | Type | Required | Description |
|-------|------|----------|-------------|
| type | string | Yes | Must be "sync" |
| command | string | No | play, pause, seek, next, heartbeat, skipforward, skipback |
| videoId | string | No | YouTube video ID (max 50 chars) |
| videoTitle | string | No | Video title (max 200 chars) |
| position | number | No | Playback position in seconds |
| state | string | No | "playing" or "paused" |
| startTime | number | No | Sync start time (ms epoch) |

**Server Response**: `sync` message broadcast to all session members.

### offer

WebRTC offer for peer connection setup.

**Fields**
| Field | Type | Required | Description |
|-------|------|----------|-------------|
| type | string | Yes | Must be "offer" |
| target | string | Yes | Target client ID |
| offer | object | No | SDP offer |
| clientId | string | No | Sender client ID |

### answer

WebRTC answer for peer connection setup. Same structure as `offer` with `answer` instead.

### ice-candidate

WebRTC ICE candidate for NAT traversal.

**Fields**
| Field | Type | Required | Description |
|-------|------|----------|-------------|
| type | string | Yes | Must be "ice-candidate" |
| target | string | Yes | Target client ID |
| candidate | object | No | ICE candidate |
| clientId | string | No | Sender client ID |

### chat

Send a chat message to the session.

**Fields**
| Field | Type | Required | Description |
|-------|------|----------|-------------|
| type | string | Yes | Must be "chat" |
| message | string | Yes | Message text (max 1000 chars) |
| username | string | No | Sender name |
| clientId | string | No | Sender client ID |

**Server Response**: `chat` message broadcast to all session members.

### transfer_host

Transfer host privileges to another user (host only).

**Fields**
| Field | Type | Required | Description |
|-------|------|----------|-------------|
| type | string | Yes | Must be "transfer_host" |
| newHostClientId | string | Yes | Client ID of new host |
| clientId | string | No | Sender client ID |

**Server Response**: `host_transferred` message broadcast.

### kick

Kick a user from the session (host only).

**Fields**
| Field | Type | Required | Description |
|-------|------|----------|-------------|
| type | string | Yes | Must be "kick" |
| targetClientId | string | Yes | Client ID to kick |
| clientId | string | No | Sender client ID |

**Server Response**: `user_kicked` broadcast + `kicked` to target.

### mute

Mute or unmute a user (host only).

**Fields**
| Field | Type | Required | Description |
|-------|------|----------|-------------|
| type | string | Yes | Must be "mute" |
| targetClientId | string | Yes | Client ID to mute/unmute |
| muted | boolean | No | true to mute (default), false to unmute |
| clientId | string | No | Sender client ID |

**Server Response**: `user_muted` broadcast + `muted` to target.

### ready

Signal readiness to the session.

**Fields**
| Field | Type | Required | Description |
|-------|------|----------|-------------|
| type | string | Yes | Must be "ready" |
| username | string | No | Ready user name |
| clientId | string | No | Sender client ID |

**Server Response**: `ready` message broadcast.

### request_sync

Request a sync state from a specific peer.

**Fields**
| Field | Type | Required | Description |
|-------|------|----------|-------------|
| type | string | Yes | Must be "request_sync" |
| target | string | No | Target client ID |
| clientId | string | No | Sender client ID |

**Server Response**: Forwarded to target client.

### disconnect

Gracefully close the WebSocket connection.

**Fields**
| Field | Type | Required | Description |
|-------|------|----------|-------------|
| type | string | Yes | Must be "disconnect" |

---

## Server-to-Client Messages

### created

Sent to the host after session creation.

**Fields**
| Field | Type | Description |
|-------|------|-------------|
| type | string | "created" |
| sessionId | string | New session ID |
| clientId | string | Host client ID |
| role | string | "host" |
| username | string | Host username |
| pin | string | Session PIN (or null) |
| maxUsers | number | Max users |
| users | array | List of users |

### joined

Sent to a client after joining a session.

**Fields**
| Field | Type | Description |
|-------|------|-------------|
| type | string | "joined" |
| sessionId | string | Session ID |
| clientId | string | Client identifier |
| role | string | host or guest |
| username | string | Display name |
| isHost | boolean | Whether this client is host |
| users | array | All users in session |
| videoId | string | Current video (or null) |
| videoTitle | string | Current title (or null) |
| currentState | string | idle, playing, paused |
| position | number | Current playback position |
| pin | string | Session PIN (or null) |
| maxUsers | number | Max users |

### state-init

Sent to a joining client with the authoritative session state.

**Fields**
| Field | Type | Description |
|-------|------|-------------|
| type | string | "state-init" |
| payload | object | Contains videoId, videoTitle, currentState, currentPosition, host, serverTimestamp |

### sync

Sent when playback state changes (broadcast to all session members).

**Fields**
| Field | Type | Description |
|-------|------|-------------|
| type | string | "sync" |
| command | string | play, pause, seek, next, heartbeat, skipforward, skipback |
| videoId | string | Video ID |
| videoTitle | string | Video title |
| position | number | Playback position |
| startTime | number | Sync start time |
| state | string | playing or paused |
| timestamp | number | Server timestamp (ms) |

### user_joined

Sent to existing clients when a new user joins.

**Fields**
| Field | Type | Description |
|-------|------|-------------|
| type | string | "user_joined" |
| username | string | New user name |
| users | array | Updated user list |

### user_left

Sent when a user leaves the session.

**Fields**
| Field | Type | Description |
|-------|------|-------------|
| type | string | "user_left" |
| clientId | string | Departed client ID |
| username | string | Departed user name |
| users | array | Updated user list |

### host_transferred

**Fields**
| Field | Type | Description |
|-------|------|-------------|
| type | string | "host_transferred" |
| newHost | string | New host username |
| newHostClientId | string | New host client ID |
| users | array | Updated user list |

### promoted_to_host

| Field | Type | Description |
|-------|------|-------------|
| type | string | "promoted_to_host" |
| sessionId | string | Session ID |

### user_kicked

| Field | Type | Description |
|-------|------|-------------|
| type | string | "user_kicked" |
| targetClientId | string | Kicked client ID |
| username | string | Kicked user name |
| users | array | Updated user list |

### kicked

| Field | Type | Description |
|-------|------|-------------|
| type | string | "kicked" |
| reason | string | Kick reason |

### muted

| Field | Type | Description |
|-------|------|-------------|
| type | string | "muted" |
| muted | boolean | Mute state |

### user_muted

| Field | Type | Description |
|-------|------|-------------|
| type | string | "user_muted" |
| targetClientId | string | Muted client ID |
| muted | boolean | Mute state |

### ready

| Field | Type | Description |
|-------|------|-------------|
| type | string | "ready" |
| userId | string | User ID |
| username | string | User name |

### request_sync

| Field | Type | Description |
|-------|------|-------------|
| type | string | "request_sync" |
| target | string | Target client ID |
| sender | string | Sender client ID |

### error

| Field | Type | Description |
|-------|------|-------------|
| type | string | "error" |
| message | string | Error message |

### reconnect

| Field | Type | Description |
|-------|------|-------------|
| type | string | "reconnect" |
| reconnect_after | number | Wait time in ms (default 5000) |
 message | string | Human-readable message |


## Message Flow Examples

### Session Creation (Host)

```
1. Client -> Server: { type: "create", username: "host", pin: "1234" }
2. Server -> Client: { type: "created", sessionId: "ABCD1234", role: "host", ... }
```

### Guest Joining

```
1. Client -> Server: { type: "join", sessionId: "ABCD1234", username: "guest", pin: "1234" }
2. Server -> Client: { type: "joined", sessionId, videoId, videoTitle, users, ... }
3. Server -> Client: { type: "state-init", payload: { videoId, videoTitle, currentState, ... } }
4. Server -> Existing Clients: { type: "user_joined", username, users }
```

### Playback Sync (Host plays video)

```
1. Host -> Server: { type: "sync", command: "play", videoId: "dQw4w9WgXcQ", position: 0 }
2. Server -> All: { type: "sync", command: "play", videoId, position, state: "playing", timestamp }
```

### Heartbeat (Host)

```
1. Host -> Server: { type: "sync", command: "heartbeat", position: 15.2 }
2. Server -> All: { type: "sync", command: "heartbeat", position: 15.2, state: "playing", timestamp }
```

### Chat Message

```
1. Client -> Server: { type: "chat", message: "Hello everyone!", username: "user" }
2. Server -> All: { type: "chat", message, username, timestamp }
```

---

## Validation

All messages are validated using Zod schemas before processing. See `packages/backend/src/validation.js` for the complete schema definitions.

Session IDs must match regex: /^[A-Z0-9]{8}$/
Client IDs must match regex: /^[w-]+$/ (max 64 chars)
Usernames must match regex: /^[ws.-]+$/ (max 30 chars)
PINs must match regex: /^d{4,8}$/

## Cross-Pod Communication

When multiple ws-gateway pods are running, Redis pub/sub is used for cross-pod broadcast:

1. Local broadcast: The originating pod sends the message to local clients in the session
2. The message is also published to Redis channel `session-broadcast:<sessionId>`
3. Other pods receive the pub/sub message and deliver to their local clients
4. A deduplication mechanism (using message signatures with 10-second TTL) prevents double-delivery on single-pod deployments

## Related Documents

- [REST API Reference](rest-api.md)
- [Backend Architecture](../architecture/backend.md)
- [Frontend Architecture](../architecture/frontend.md)
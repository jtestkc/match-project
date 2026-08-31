# Database Architecture

**Last Updated:** 2026-08-27

> **Note:** This document is partially generated from source code. Manual edits are respected but may be overwritten by automated updates via npm run docs:update.

## Overview

The BEAT-Match backend uses PostgreSQL 16 as its primary data store on K3s (EC2 52.66.189.113). 10Gi EBS gp3 volume for persistent storage.

### Connection

| Parameter | Value |
|-----------|-------|
| Host | postgres (K8s service) |
| Port | 5432 |
| Database | beat_match |
| User | postgres |
| SSL | None (internal) |
| Image | postgres:16-alpine |

## Schema

The database schema is defined in packages/backend/src/db.js using raw SQL. Tables are created on server startup via initDb().

### Tables

#### users

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | SERIAL | PK | Auto-increment user ID |
| username | VARCHAR(15) | UNIQUE NOT NULL | Username |
| password_hash | VARCHAR(255) | NOT NULL | bcrypt hashed password |
| email | VARCHAR(255) | UNIQUE NOT NULL | User email |
| bio | TEXT | | User biography |
| avatar_url | TEXT | | Avatar S3 URL |
| created_at | TIMESTAMP | DEFAULT now() | Creation timestamp |
| updated_at | TIMESTAMP | DEFAULT now() | Last update |
| last_seen | TIMESTAMP | | Last seen online |
| is_verified | BOOLEAN | DEFAULT false | Email verified |

#### cognitive_profiles

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| user_id | INTEGER | PK,FK | User ID |
| energy | REAL | NOT NULL | Energy level (0-1) |
| happiness | REAL | NOT NULL | Happiness level (0-1) |
| anger | REAL | NOT NULL | Anger level (0-1) |
| sadness | REAL | NOT NULL | Sadness level (0-1) |
| focus | REAL | NOT NULL | Focus level (0-1) |
| genre_affinity | JSONB | | Genre preference scores |

#### matches

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | SERIAL | PK | Match ID |
| user_a_id | INTEGER | FK | First user |
| user_b_id | INTEGER | FK | Second user |
| session_id | VARCHAR(64) | FK | Associated session |
| created_at | TIMESTAMP | DEFAULT now() | Match creation time |
| status | VARCHAR(20) | DEFAULT active | Match status |

#### messages

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | SERIAL | PK | Message ID |
| match_id | INTEGER | FK | Associated match |
| sender_id | INTEGER | FK | Sender |
| content | TEXT | NOT NULL | Message text |
| created_at | TIMESTAMP | DEFAULT now() | Sent timestamp |
| read | BOOLEAN | DEFAULT false | Read status |

#### spaces

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | SERIAL | PK | Space ID |
| host_id | INTEGER | FK | Space host |
| name | VARCHAR(100) | NOT NULL | Space name |
| description | TEXT | | Space description |
| privacy | VARCHAR(20) | DEFAULT public | public, private, unlisted |
| invite_code | VARCHAR(10) | UNIQUE | Invite code |
| is_active | BOOLEAN | DEFAULT true | Active status |
| created_at | TIMESTAMP | DEFAULT now() | Creation time |

#### space_participants

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | SERIAL | PK | Participant ID |
| space_id | INTEGER | FK | Space ID |
| user_id | INTEGER | FK | User ID |
| joined_at | TIMESTAMP | DEFAULT now() | Join time |
| role | VARCHAR(20) | DEFAULT member | host, member, moderator |

#### golden_hour_votes

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | SERIAL | PK | Vote ID |
| user_id | INTEGER | FK | Voter |
| vote | BOOLEAN | NOT NULL | true=extend, false=end |
| created_at | TIMESTAMP | DEFAULT now() | Vote time |

#### songs

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | SERIAL | PK | Song ID |
| youtube_id | VARCHAR(20) | UNIQUE | YouTube video ID |
| title | VARCHAR(200) | NOT NULL | Song title |
| artist | VARCHAR(200) | NOT NULL | Artist name |
| duration | INTEGER | NOT NULL | Duration in seconds |
| created_at | TIMESTAMP | DEFAULT now() | Creation time |
| claim_by | INTEGER | FK | User who claimed |
| claimed_at | TIMESTAMP | | Claim timestamp |

#### dmca_log

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | SERIAL | PK | Log ID |
| content_id | VARCHAR(100) | NOT NULL | Content ID |
| reason | TEXT | NOT NULL | Takedown reason |
| requester_email | VARCHAR(255) | NOT NULL | Requester email |
| created_at | TIMESTAMP | DEFAULT now() | Request time |
| resolved | BOOLEAN | DEFAULT false | Resolution status |

## Database Management

### Backup

Daily PostgreSQL dumps stored in S3 at beat-match-frontend-485153814294/backups/

### Restore

Restores via kubectl exec into postgres-0 pod.

### Access

```
ssh -i 'C:/Users/kcajay/.ssh/beat-match.pem' ubuntu@52.66.189.113
kubectl exec -n beat-match postgres-0 -- psql -U postgres -d beat_match -c 'SELECT 1'
```

## Related Documents

- [Backend Architecture](../architecture/backend.md)
- [Infrastructure](../architecture/infrastructure.md)
- [Backup Strategy](../operations/backup.md)
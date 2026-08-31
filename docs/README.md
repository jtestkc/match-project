# BEAT-Match Documentation

**Last Updated:** 2026-08-27

Welcome to the BEAT-Match project documentation. This comprehensive guide covers architecture, APIs, development workflows, deployment procedures, and operations.

## Table of Contents

### Architecture
- [System Overview](architecture/overview.md)
- [Backend Architecture](architecture/backend.md)
- [Frontend Architecture](architecture/frontend.md)
- [Mobile Architecture](architecture/mobile.md)
- [Database Schema](architecture/database.md)
- [Infrastructure](architecture/infrastructure.md)

### API Reference
- [REST API](api/rest-api.md)
- [WebSocket Protocol](api/websocket.md)

### Development
- [Setup Guide](development/setup.md)
- [Environment Variables](development/env-vars.md)
- [Agentic Workflow](development/workflow.md)
- [Testing Guide](development/testing.md)
- [Debugging Guide](development/debugging.md)

### Deployment
- [Production Deployment](deployment/production.md)
- [Rollback Procedures](deployment/rollback.md)
- [Monitoring](deployment/monitoring.md)

### Operations
- [Backup Strategy](operations/backup.md)
- [Disaster Recovery](operations/recovery.md)
- [Cost Optimization](operations/cost-optimization.md)

### Changelog
- [Changelog](changelog.md)

## Quick Start

### Prerequisites

| Tool | Version |
|------|---------|
| Node.js | >= 20.x |
| npm | >= 10.x |
| Docker | >= 24.x |
| Docker Compose | >= 2.20 |
| Kubernetes CLI | >= 1.28 |
| AWS CLI | >= 2.x |

### Setup

Install dependencies:

npm install

Set up environment:

cp .env.example .env
Edit .env with your values

Start development servers:

npm run dev

See the [Setup Guide](development/setup.md) for detailed instructions.

## Architecture Summary

### High-Level Architecture

- Frontend: Next.js 14.2.5 App Router, React 18, TypeScript, GSAP animations
- Backend: Node.js + Express, WebSocket server (ws), JWT auth, Redis session store, PostgreSQL
- Mobile: React Native 0.74 + Expo 51, custom WebSocket client with reconnection
- yt-api: Separate Express microservice for YouTube search and stream proxy
- Infrastructure: K3s on ARM64 EC2 (ap-south-1), Terraform-managed AWS resources

### Deployment Stack

| Layer | Technology |
|-------|-----------|
| Compute | K3s Kubernetes on EC2 (ARM64) |
| Container Registry | AWS ECR |
| Database | PostgreSQL 16 (StatefulSet, 10Gi EBS) |
| Cache | Redis 7 (StatefulSet, 5Gi EBS, AOF persistence) |
| Static Assets | S3 + CloudFront |
| Monitoring | AWS CloudWatch |

## Key Features

| Feature | Description |
|---------|-------------|
| Music Dating Engine | Spark phases: blindfold, reveal, extension, vibe drops |
| Cognitive Profiling | 5-axis music preference profiles for matching |
| Harmonic Matching | Similarity algorithm for music compatibility |
| Golden Hour | Daily voting and matchmaking window |
| WebRTC Data Channels | Peer-to-peer data for synchronized features |
| S3 Uploads | Image and file uploads to S3 |
| DMCA Compliance | Takedown request handling |
| Song Drops | Interactive song sharing and claiming |
| Invites | Referral and invite system |
| Share Cards | Open Graph shareable content |
| Moderation | User reporting and moderation tools |
| Privacy/GDPR | User data export and deletion |

## Documentation Structure

docs/
  README.md              - This file (documentation index)
  changelog.md           - Version history
  architecture/
    overview.md          - High-level architecture diagram
    backend.md           - Backend module reference
    frontend.md          - Frontend app architecture
    mobile.md            - Mobile app architecture
    database.md          - Database schema and design
    infrastructure.md    - AWS, K3s, networking, Terraform
  api/
    rest-api.md          - REST endpoints documentation
    websocket.md         - WebSocket protocol reference
  development/
    setup.md             - Local development setup
    workflow.md          - Agentic workflow guide
    testing.md           - Testing strategy and commands
    debugging.md         - Debugging guide
    env-vars.md          - Environment variables reference
  deployment/
    production.md        - Production deployment guide
    rollback.md          - Rollback procedures
    monitoring.md        - Monitoring and alerting
  operations/
    backup.md            - Backup strategy
    recovery.md          - Disaster recovery
    cost-optimization.md - Cost management

---

For questions or issues, refer to the [GitHub repository](https://github.com/jtestkc/BEAT-Match).
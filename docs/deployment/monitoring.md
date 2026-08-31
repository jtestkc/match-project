# Monitoring and Alerting

**Last Updated:** 2026-08-27

## Overview

BEAT-Match uses AWS CloudWatch for monitoring and alerting, with Kubernetes health probes for pod lifecycle management.

## CloudWatch Dashboard

| Property | Value |
|----------|-------|
| Name | beat-match-production |
| Region | ap-south-1 |

### Open Dashboard

```bash
aws cloudwatch get-dashboard --dashboard-name beat-match-production --region ap-south-1
```

## Metrics

### ws-gateway

| Metric | Threshold | Period | Action |
|--------|-----------|--------|--------|
| CPU > 80% | 80% | 5 min | HPA scales pods up |
| 5xx errors > 5% | 5% | 5 min | Alert |
| Memory > 85% | 85% | 5 min | HPA consideration |

### K3s Cluster

| Metric | Threshold | Period |
|--------|-----------|--------|
| Node CPU > 80% | 80% | 5 min |
| Node Memory > 85% | 85% | 5 min |

## CloudWatch Alarms

| Alarm Name | Metric | Threshold | Action |
|-----------|--------|-----------|--------|
| Billing-Alarm-5USD | EstimatedCharges | > 5 USD | SNS |
| Billing-Alarm-10USD | EstimatedCharges | > 10 USD | SNS + Email |
| Billing-Alarm-20USD | EstimatedCharges | > 20 USD | SNS + Email + SMS |

## Logs

### ws-gateway Logs

```bash
# K8s pod logs
ssh -i 'C:/Users/kcajay/.ssh/beat-match.pem' ubuntu@52.66.189.113 "kubectl logs -n beat-match deploy/ws-gateway --tail 100"

# Follow logs in real-time
ssh -i 'C:/Users/kcajay/.ssh/beat-match.pem' ubuntu@52.66.189.113 "kubectl logs -n beat-match deploy/ws-gateway --tail 100 -f"

# Logs from a specific time range
ssh -i 'C:/Users/kcajay/.ssh/beat-match.pem' ubuntu@52.66.189.113 "kubectl logs -n beat-match deploy/ws-gateway --since=1h"
```

### Pod Logs for All Services

```bash
ssh -i 'C:/Users/kcajay/.ssh/beat-match.pem' ubuntu@52.66.189.113 "kubectl logs -n beat-match -l app=ws-gateway --tail 50"
ssh -i 'C:/Users/kcajay/.ssh/beat-match.pem' ubuntu@52.66.189.113 "kubectl logs -n beat-match -l app=yt-api --tail 50"
ssh -i 'C:/Users/kcajay/.ssh/beat-match.pem' ubuntu@52.66.189.113 "kubectl logs -n beat-match -l app=redis --tail 50"
ssh -i 'C:/Users/kcajay/.ssh/beat-match.pem' ubuntu@52.66.189.113 "kubectl logs -n beat-match -l app=postgres --tail 50"
```

## Health Check Endpoints

| Service | Endpoint | Port | Expected Response |
|---------|----------|------|----------|
| ws-gateway | GET /health | 30080 | { status: healthy } |
| ws-gateway | GET /ready | 30080 | { status: ready } |
| yt-api | GET /health | 4000 | { status: healthy } |
| Redis | redis-cli ping | 6379 | PONG |
| PostgreSQL | pg_isready | 5432 | accepting connections |

### Verification Commands

```bash
ssh -i 'C:/Users/kcajay/.ssh/beat-match.pem' ubuntu@52.66.189.113 "kubectl exec -n beat-match deploy/ws-gateway -- curl -s http://localhost:30080/health"
ssh -i 'C:/Users/kcajay/.ssh/beat-match.pem' ubuntu@52.66.189.113 "kubectl exec -n beat-match deploy/yt-api -- curl -s http://localhost:4000/health"
```

## Kubernetes Probes

| Component | Liveness | Readiness |
|-----------|----------|-----------|
| ws-gateway | GET /health, port 30080, 15s delay, 30s interval | GET /health, port 30080, 10s delay, 15s interval |
| yt-api | GET /health, port 4000, 15s delay, 30s interval | GET /health, port 4000, 10s delay, 15s interval |
| postgres | pg_isready, port 5432, 20s delay, 15s interval | pg_isready, port 5432, 10s delay, 10s interval |
| redis | redis-cli ping, port 6379, 10s delay, 30s interval | redis-cli ping, port 6379, 5s delay, 10s interval |

## Logging Format

The backend uses a structured JSON logger (logger.js).

- Production: One JSON object per line with ts, level, msg fields
- Development: Human-readable format

Log levels: error (0), warn (1), info (2), debug (3).

### Example Logs

```json
{"ts":"2026-08-27T12:00:00.000Z","level":"info","msg":"server listening","port":30080}
{"ts":"2026-08-27T12:00:01.000Z","level":"warn","msg":"redis unavailable","error":"Connection refused"}
```

### Log Level Configuration

Set LOG_LEVEL environment variable to control verbosity:
- error: Only errors
- warn: Warnings and errors (production default)
- info: Info, warnings, and errors
- debug: Everything (development default)

## Pod Troubleshooting

```bash
# Check pod status
ssh -i 'C:/Users/kcajay/.ssh/beat-match.pem' ubuntu@52.66.189.113 "kubectl get pods -n beat-match"

# Describe pod for detailed errors
ssh -i 'C:/Users/kcajay/.ssh/beat-match.pem' ubuntu@52.66.189.113 "kubectl describe pod -n beat-match <pod-name>"

# Watch pods in real-time
ssh -i 'C:/Users/kcajay/.ssh/beat-match.pem' ubuntu@52.66.189.113 "kubectl get pods -n beat-match -w"

# Check container events
ssh -i 'C:/Users/kcajay/.ssh/beat-match.pem' ubuntu@52.66.189.113 "kubectl describe deployment/ws-gateway -n beat-match"
```

## Related Documents

- [Production Deployment Guide](production.md)
- [Rollback Procedures](rollback.md)
- [Infrastructure Architecture](../architecture/infrastructure.md)
- [Debugging Guide](../development/debugging.md)
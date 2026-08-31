# Debugging Guide

**Last Updated:** 2026-08-27

## Overview

This guide covers debugging techniques for the BEAT-Match application across all layers: frontend, backend, mobile, and infrastructure.

## Backend Debugging

### Starting with Debug Logging

```bash
cd packages/backend
LOG_LEVEL=debug npm run dev
```

### Health Check Endpoints

```bash
curl http://localhost:3001/health
```

### Checking Kubernetes Pods

```bash
# Via SSH to EC2
ssh -i "C:/Users/kcajay/.ssh/beat-match.pem" ubuntu@52.66.189.113 "kubectl get pods -n beat-match"

# Check pod logs
ssh -i "C:/Users/kcajay/.ssh/beat-match.pem" ubuntu@52.66.189.113 "kubectl logs -n beat-match deploy/ws-gateway --tail 100"

# Describe a pod (for detailed errors)
ssh -i "C:/Users/kcajay/.ssh/beat-match.pem" ubuntu@52.66.189.113 "kubectl describe pod -n beat-match <pod-name>"

# Watch pods in real-time
ssh -i "C:/Users/kcajay/.ssh/beat-match.pem" ubuntu@52.66.189.113 "kubectl get pods -n beat-match -w"
```

### Common Backend Issues

| Symptom | Diagnosis | Fix |
|--------|-----------|-----|
| WebSocket connection refused | Server not running or wrong port | Check PORT env, verify server started |
| 401 on protected routes | Missing or invalid JWT | Check token in localStorage/sessionStorage |
| Session not found | Session expired or wrong ID | Verify session ID, check Redis |
| Redis connection error | Redis not running | Check REDIS_URL, start Redis locally |
| PostgreSQL error | DB not running or wrong config | Check PGHOST, PGDATABASE, PGUSER, PGPASSWORD |
| 502 Bad Gateway (yt-api) | yt-api not running or proxy misconfigured | Check YT_API_URL, verify yt-api is up |
| exec format error | x86_64 image on ARM64 node | Rebuild image with --platform linux/arm64 |
| CORS error | CORS_ORIGIN not set correctly | Check CORS_ORIGIN env var |

## Frontend Debugging

### Browser Developer Tools

1. Open DevTools (F12)
2. Network tab: Monitor API calls and WebSocket connections
3. Console: Check for JavaScript errors
4. Application tab: Check localStorage and sessionStorage for tokens

### WebSocket Debugging

In the browser console:
```javascript
performance.getEntriesByType('resource').filter(r => r.name.startsWith('ws'))
```

### CORS Issues

1. Check that CORS_ORIGIN is set to your frontend URL
2. For localhost development, set CORS_ORIGIN=http://localhost:3000
3. For production, set CORS_ORIGIN=https://beatmatch.app

## Mobile Debugging

### Expo DevTools

```bash
cd packages/mobile && npm start
```

### Viewing Logs

```bash
npx react-native log-android
npx expo logs android
```

## Infrastructure Debugging

### SSH to EC2

```bash
ssh -i "C:/Users/kcajay/.ssh/beat-match.pem" ubuntu@52.66.189.113
```

### Check K3s Status

```bash
sudo systemctl status k3s
sudo journalctl -u k3s -n 100 --no-pager
```

### Check Redis

```bash
ssh -i key.pem ubuntu@52.66.189.113 "kubectl exec -n beat-match deploy/redis -- redis-cli ping"
```

### Check PostgreSQL

```bash
ssh -i key.pem ubuntu@52.66.189.113 "kubectl exec -n beat-match postgres-0 -- psql -U postgres -c 'SELECT 1'"
```

## Debugging Checklist

- [ ] Check environment variables are set correctly
- [ ] Check service health endpoints return 200
- [ ] Check pod/service status in K8s
- [ ] Check for architecture mismatch (ARM64 vs x86_64)
- [ ] Check JWT_SECRET is the same across pods
- [ ] Check CORS_ORIGIN matches frontend URL
- [ ] Check Redis connectivity from the pod
- [ ] Check PostgreSQL connectivity from the pod
- [ ] Check ECR authentication if image pull fails

## Related Documents

- [Development Setup](setup.md)
- [Testing Guide](testing.md)
- [Agentic Workflow](workflow.md)
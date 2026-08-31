# Production Deployment Guide

**Last Updated:** 2026-08-27

## Infrastructure Overview

| Component | Provider | Details |
|-----------|----------|---------|
| Frontend Hosting | AWS S3 + CloudFront | Static site CDN (ap-south-1) |
| Backend | K3s Kubernetes on EC2 | ARM64 (52.66.189.113) |
| Container Registry | AWS ECR | 485153814294.dkr.ecr.ap-south-1.amazonaws.com |
| Database | PostgreSQL 16 (K3s StatefulSet) | 10Gi EBS gp3 |
| Cache | Redis 7 (K3s StatefulSet) | 5Gi EBS gp3 |
| Monitoring | AWS CloudWatch | beat-match-production dashboard |
| IaC | Terraform | AWS resources |

## AWS Account Details

| Property | Value |
|----------|-------|
| Account ID | 485153814294 |
| Region | ap-south-1 |
| EC2 Instance | i-0506702392b01fefb |
| EC2 Public IP | 52.66.189.113 |
| SSH User | ubuntu |
| SSH Key | C:/Users/kcajay/.ssh/beat-match.pem |

## Deployment Commands

### Frontend (Next.js Static Export)

Build and deploy the frontend:

```bash
npm run -w @beat-match/frontend build
aws s3 sync packages/frontend/out s3://beat-match-frontend-485153814294 --delete --exclude apk/* --cache-control public,max-age=0,s-maxage=86400
aws cloudfront create-invalidation --distribution-id EFRNPIXP0E2HW --paths /*
```

### Backend (ws-gateway Docker Image)

```bash
aws ecr get-login-password --region ap-south-1 | docker login --username AWS --password-stdin 485153814294.dkr.ecr.ap-south-1.amazonaws.com
docker buildx build --platform linux/arm64 --push -t 485153814294.dkr.ecr.ap-south-1.amazonaws.com/beat-match-ws-gateway:latest -f packages/backend/Dockerfile .
```

### yt-api (Docker Image)

```bash
docker buildx build --platform linux/arm64 --push -t 485153814294.dkr.ecr.ap-south-1.amazonaws.com/beat-match-yt-api:latest -f packages/yt-api/Dockerfile .
```

### Kubernetes Deployment

```bash
ssh -i "C:/Users/kcajay/.ssh/beat-match.pem" ubuntu@52.66.189.113 "kubectl apply -f k8s/ -n beat-match"
ssh -i "C:/Users/kcajay/.ssh/beat-match.pem" ubuntu@52.66.189.113 "kubectl rollout status deployment/ws-gateway -n beat-match"
```

## Deployment Flow

The deploy.yml GitHub Actions workflow automates:
1. Frontend build and S3 sync
2. CloudFront cache invalidation
3. Docker image builds for ARM64 (ws-gateway and yt-api)
4. SSM command to EC2 for K8s manifest deployment
5. Rollout status verification

## Kustomization

The kustomization.yaml in k8s/ includes:
- Namespace definition
- Redis (PVC, Service, StatefulSet)
- ws-gateway (Service, Deployment, HPA, PDB)
- yt-api (Service, Deployment)
- PostgreSQL (Secret, Service, StatefulSet)
- Gitea (Secret, Service, StatefulSet)
- ECR refresh cronjob with RBAC
- PodDisruptionBudgets for ws-gateway and Redis

## Verification

### Health Checks

```bash
kubectl exec -n beat-match deploy/ws-gateway -- curl -s http://localhost:30080/health
kubectl exec -n beat-match deploy/yt-api -- curl -s http://localhost:4000/health
kubectl exec -n beat-match deploy/redis -- redis-cli ping
kubectl exec -n beat-match postgres-0 -- pg_isready -h postgres
```

### Smoke Test

```bash
ssh -i "C:/Users/kcajay/.ssh/beat-match.pem" ubuntu@52.66.189.113
cd k8s && ./smoke-test.sh
```

The smoke test verifies: all pods running, services responding, health endpoints return 200.

## Deployment Checklist

- [ ] Build and push Docker images for ARM64
- [ ] Update Kubernetes manifests if needed
- [ ] Run kubectl apply -f k8s/ -n beat-match
- [ ] Wait for rollout to complete
- [ ] Run health checks on all services
- [ ] Run smoke tests
- [ ] Verify WebSocket connections work
- [ ] Tag the release with timestamp

## Related Documents

- [Rollback Procedures](rollback.md)
- [Monitoring](monitoring.md)
- [Infrastructure Architecture](../architecture/infrastructure.md)
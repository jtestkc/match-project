# Disaster Recovery

**Last Updated:** 2026-08-27

## Overview

This document describes disaster recovery procedures for BEAT-Match, including PostgreSQL database restore, Redis data recovery, and frontend rollback.

## PostgreSQL Recovery

### Restore from S3 Backup

```bash
aws s3 cp s3://beat-match-frontend-485153814294/backups/backup.sql ./backup.sql
ssh -i "C:/Users/kcajay/.ssh/beat-match.pem" ubuntu@52.66.189.113 "kubectl exec -n beat-match postgres-0 -- psql -U postgres beat_match < backup.sql"
```

### Recovery Steps

1. Identify the most recent backup before the incident
2. Download the backup from S3
3. Access the PostgreSQL pod via SSH
4. Restore the database using psql
5. Verify data integrity
6. Restart the ws-gateway pod if needed

## Redis Recovery

Redis uses AOF persistence. To recover:

```bash
ssh -i "C:/Users/kcajay/.ssh/beat-match.pem" ubuntu@52.66.189.113 "kubectl scale statefulset/redis --replicas=0 -n beat-match"
ssh -i "C:/Users/kcajay/.ssh/beat-match.pem" ubuntu@52.66.189.113 "kubectl scale statefulset/redis --replicas=1 -n beat-match"
```

## Frontend Recovery

```bash
aws s3api list-object-versions --bucket beat-match-frontend-485153814294 --region ap-south-1
aws s3 cp --bucket beat-match-frontend-485153814294 --key index.html --version-id <VER> index.html
aws s3 cp index.html s3://beat-match-frontend-485153814294/index.html
aws cloudfront create-invalidation --distribution-id EFRNPIXP0E2HW --paths "/*" --region ap-south-1
```

## Full System Recovery

If the entire K3s cluster is lost:

1. Launch new EC2 instance (t4g, ARM64, ap-south-1)
2. Install K3s using: curl -sfL https://get.k3s.io | sh -
3. Restore S3 frontend by syncing from S3 bucket
4. Restore PostgreSQL using backup from S3
5. Apply K8s manifests: kubectl apply -f k8s/ -n beat-match
6. Verify with smoke tests
7. Update DNS to point to new EC2 IP if needed

## Recovery Time Objectives (RTO)

| Component | RTO | RPO |
|-----------|-----|-----|
| PostgreSQL | 1 hour | 24 hours |
| Redis | 5 minutes | 1 second (AOF) |
| Frontend (S3) | 10 minutes | 0 (versioning) |
| Full cluster | 2 hours | 24 hours |

## Recovery Verification

```bash
ssh -i "C:/Users/kcajay/.ssh/beat-match.pem" ubuntu@52.66.189.113
kubectl get pods -n beat-match
kubectl exec -n beat-match deploy/ws-gateway -- curl -s http://localhost:30080/health
`./smoke-test.sh
```

## Related Documents

- [Backup Strategy](backup.md)
- [Production Deployment](../deployment/production.md)
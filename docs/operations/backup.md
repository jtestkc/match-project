# Backup Strategy

**Last Updated:** 2026-08-27

## Overview

BEAT-Match uses a combination of PostgreSQL backups to S3, Redis AOF persistence, and S3 bucket versioning for frontend assets. This document describes the backup procedures and retention policies.

## PostgreSQL Backups

### Backup Script

The backup script is located at scripts/backup.sh:

```bash
kubectl exec -n beat-match postgres-0 -- pg_dump -U postgres beat_match > backup.sql
aws s3 cp backup.sql s3://beat-match-frontend-485153814294/backups/
```

### Backup Schedule

- Frequency: Daily at 2 AM UTC
- Retention: All backups retained in S3 bucket
- Location: s3://beat-match-frontend-485153814294/backups/
- Schedule: Cron job on EC2 (Sunday 2 AM UTC)

### Backup Process

1. Execute pg_dump inside the postgres-0 pod
2. Stream output to a local .sql file
3. Upload to S3 with server-side encryption
4. Verify upload success

### Backup Verification

```bash
# List available backups in S3
aws s3 ls s3://beat-match-frontend-485153814294/backups/ --region ap-south-1

# Download and verify a backup
aws s3 cp s3://beat-match-frontend-485153814294/backups/backup.sql ./restore-check.sql
```

## Redis Persistence

Redis uses AOF (Append Only File) persistence with RDB snapshots:

| Persistence Type | Schedule | Purpose |
|---------------|----------|---------|
| AOF | After every write | Full write log for recovery |
| RDB | Every 900s (1 change) or 300s (10 changes) | Point-in-time snapshots |

Redis data is stored in a 5Gi PVC (ebs-gp3 storage class).

## S3 Frontend Versioning

- S3 versioning is enabled on the frontend bucket
- Old versions are retained for 90 days
- Logs transition to Glacier after 30 days

## ECR Image Retention

- ECR lifecycle policy keeps the last 10 images per repository
- Older images are automatically deleted
- Reduces container registry storage costs

## Backup Checklist

- [ ] PostgreSQL backups running daily at 2 AM UTC
- [ ] Backup files uploaded to S3 with encryption
- [ ] S3 bucket versioning enabled for frontend assets
- [ ] Redis AOF persistence enabled
- [ ] Redis RDB snapshots configured
- [ ] ECR lifecycle policy configured
- [ ] S3 lifecycle policy for logs and old versions

## Related Documents

- [Disaster Recovery](recovery.md)
- [Production Deployment](../deployment/production.md)
- [Infrastructure Architecture](../architecture/infrastructure.md)
- [Monitoring](../deployment/monitoring.md)
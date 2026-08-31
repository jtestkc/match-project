# Rollback Procedures

**Last Updated:** 2026-08-27

## Overview

Rollback procedures for the BEAT-Match application. Rollbacks can be performed for backend (ws-gateway), yt-api, and frontend (S3/CloudFront).

## Prerequisites

- SSH access to EC2 (52.66.189.113) with beat-match.pem key
- AWS CLI configured with permissions
- kubectl access via SSH

## Rollback ws-gateway (K8s)

```bash
# Rollback to previous deployment
ssh -i "C:/Users/kcajay/.ssh/beat-match.pem" ubuntu@52.66.189.113 "kubectl rollout undo deployment/ws-gateway -n beat-match"
ssh -i "C:/Users/kcajay/.ssh/beat-match.pem" ubuntu@52.66.189.113 "kubectl rollout status deployment/ws-gateway -n beat-match"
```

### Rollback to Specific Revision

```bash
# List rollout history
ssh -i "C:/Users/kcajay/.ssh/beat-match.pem" ubuntu@52.66.189.113 "kubectl rollout history deployment/ws-gateway -n beat-match"
# Rollback to specific revision
ssh -i "C:/Users/kcajay/.ssh/beat-match.pem" ubuntu@52.66.189.113 "kubectl rollout undo deployment/ws-gateway -n beat-match --to-revision=2"
```

### Rollback by Image Tag

```bash
# Set a specific image
ssh -i "C:/Users/kcajay/.ssh/beat-match.pem" ubuntu@52.66.189.113 "kubectl set image deployment/ws-gateway ws-gateway=485153814294.dkr.ecr.ap-south-1.amazonaws.com/beat-match-ws-gateway:<sha> -n beat-match"
ssh -i "C:/Users/kcajay/.ssh/beat-match.pem" ubuntu@52.66.189.113 "kubectl rollout status deployment/ws-gateway -n beat-match"
```

## Rollback yt-api (K8s)

```bash
ssh -i "C:/Users/kcajay/.ssh/beat-match.pem" ubuntu@52.66.189.113 "kubectl rollout undo deployment/yt-api -n beat-match"
ssh -i "C:/Users/kcajay/.ssh/beat-match.pem" ubuntu@52.66.189.113 "kubectl rollout status deployment/yt-api -n beat-match"
```

## Rollback Frontend (S3 + CloudFront)

Frontend is served from S3 via CloudFront with versioning enabled.

### Via S3 Versioning

```bash
# List versions
aws s3api list-object-versions --bucket beat-match-frontend-485153814294 --region ap-south-1
# Restore previous version
aws s3 sync ./previous-build/ s3://beat-match-frontend-485153814294 --delete --region ap-south-1
# Invalidate CloudFront
aws cloudfront create-invalidation --distribution-id EFRNPIXP0E2HW --paths "/*" --region ap-south-1
```

## Rollback Decision Tree

```mermaid
graph TD
    A[Issue Detected] --> B{Is it the backend?}
    B -- Yes --> C[kubectl rollout undo ws-gateway]
    B -- No --> D{Is it yt-api?}
    D -- Yes --> E[kubectl rollout undo yt-api]
    D -- No --> F{Is it the frontend?}
    F -- Yes --> G[Restore S3 version]
    F -- No --> H[Check database migration]
    H --> I[Restore from backup]
    C --> J[Verify health]
    E --> J
    G --> J
    J --> K{Health OK?}
    K -- Yes --> L[Issue resolved]
    K -- No --> M[Rollback database backup]
```

## Rollback Troubleshooting

| Issue | Diagnosis | Resolution |
|-------|-----------|-----------|
| Rollback fails with no previous rollout | No revision history | Deploy specific image tag manually |
| Pod stuck in CrashLoopBackOff | Image architecture mismatch or missing env vars | Check pod logs, verify ARM64 image |
| Health check fails after rollback | Old code incompatible with new DB schema | Rollback DB migration or deploy compatible version |
| S3 rollback fails | Version not found or permissions issue | Check S3 versioning and IAM permissions |

## Related Documents

- [Production Deployment Guide](production.md)
- [Monitoring](monitoring.md)
- [Disaster Recovery](../operations/recovery.md)
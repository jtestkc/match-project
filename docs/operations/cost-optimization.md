# Cost Optimization

**Last Updated:** 2026-08-27

## Overview

BEAT-Match infrastructure is hosted on AWS in the ap-south-1 region. This document describes current cost optimization measures and recommendations.

## Current Infrastructure

| Component | Service | Configuration | Notes |
 |-----------|---------|---------------|-------|
| Frontend | S3 + CloudFront | PriceClass_100 | Serves from 3+ edge locations |
| Backend | EC2 t4g | K3s single-node | ARM64, cost-effective |
| Database | PostgreSQL StatefulSet | 10Gi EBS gp3 | PVC, delete on termination disabled |
| Cache | Redis StatefulSet | 5Gi EBS gp3 | AOF persistence enabled |
| ECR | Private Registry | Keep last 10 images | Lifecycle policy |


## Cost Breakdown

| Service | Monthly Estimate | Notes |
|---------|-----------------|-------|
| EC2 (t4g) | $15-25 | Single instance, ARM64 |
 | EBS (gp3) | $2-4 | 10Gi + 5Gi volumes |
| S3 | $1-3 | Static assets, infrequent access |
| CloudFront | $5-15 | PriceClass_100, low traffic |
| ECR | $0-2 | 10 image retention |
| CloudWatch | $1-3 | Basic metrics + billing alarm |
| Total | $25-50 | Variable based on traffic |


## Optimization Measures

### S3 Lifecycle

- Logs transition to Glacier after 30 days
- Old S3 object versions expire after 90 days

### ECR Image Retention

- Lifecycle policy keeps only the last 10 images per repository
- Reduces storage costs for container images

### CloudFront Price Class

- PriceClass_100: Serves from 3 edge locations in US, Canada, and Europe
- Suitable for low-to-moderate global traffic
- Can be upgraded to PriceClass_200 or PriceClass_All as traffic grows


### Kubernetes HPA

- ws-gateway HPA scales between 2-5 pods based on CPU (70% threshold)
- Reduces costs during low-traffic periods

## Cost Recommendations

### Short-Term

1. **AWS Budgets**: Set alerts at $5, $10, and $20 monthly
2. **Reserved EC2**: Purchase reserved instance for the t4g.micro if usage is consistent
3. **CloudFront Optimization**: Ensure caching headers are set correctly (max-age=86400 for static assets)

### Medium-Term

1. **Spot Instance for EC2**: Use spot instances for non-production environments
2. **S3 Intelligent-Tiering**: Consider Intelligent-Tiering for less-frequently-accessed objects
3. **Database Scaling**: Consider downsizing EBS volumes if usage is low

### Long-Term

1. **Serverless Migration**: Consider migrating ws-gateway to AWS Lambda for intermittent workloads
2. **Multi-region**: Deploy to multiple regions for redundancy (with cost implications)
3. **RDS Migration**: Consider migrating PostgreSQL to Amazon RDS for managed backups


## Monitoring Costs

### AWS Budgets Setup

```bash
aws budgets create-budget --account-id 485153814294 --budget file://budget.json --region ap-south-1
```

budget.json:

```json
{
  "BudgetName": "beat-match-monthly-budget",
  "BudgetLimit": { "Amount": "20", "Unit": "USD" },
  "CostFilters": {},
  "CostTypes": { "IncludeTax": true, "IncludeSubscription": true },
  "Notification": {
    "NotificationType": "ACTUAL",
    "ComparisonType": "GreaterThan",
    "Threshold": 50,
    "ThresholdType": "PERCENTAGE"
  }
}
```

## Related Documents

- [Backup Strategy](backup.md)
- [Production Deployment](../deployment/production.md)
- [Infrastructure Architecture](../architecture/infrastructure.md)
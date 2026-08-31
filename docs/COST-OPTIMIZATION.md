# BEAT-Match Cost Optimization

## Free Tier Optimization
- EC2: 750 hrs/month t3.micro
- S3: 5GB standard + 15GB transfer
- CloudFront: 1TB transfer
- ECR: 500MB storage

## Applied Strategies
1. S3 Lifecycle: Logs→Glacier(30d), Old versions→Expire(90d), Backups→Glacier(60d)
2. CloudFront: PriceClass_100, compression enabled
3. ECR: Lifecycle policy keeps last 10 images
4. EC2: Single t3.micro instance

## Monthly Budget
- Target: <$5 USD/month
- Billing alarm: $5 USD

## Commands
```bash
./scripts/cost-report.sh            # Monthly cost report
./scripts/cleanup-ecr.sh            # Clean old ECR images
aws s3api get-bucket-lifecycle-configuration --bucket beat-match-frontend-485153814294  # Verify lifecycle
```
# BEAT-Match Monitoring & Observability

## Health Check Script
Location: scripts/health-check.sh
Tests frontend and API endpoints via CloudFront URL.

## CloudWatch Dashboard
Dashboard name: beat-match-production
Metrics monitored: Billing, S3 objects, CloudFront requests.

## CloudWatch Alarms
1. Billing Alarm ($5 USD threshold)
2. S3 Bucket Size
3. CloudFront 5xx Errors

## Logging Strategy
1. Application logs to CloudWatch Logs
2. EC2 system logs via CloudWatch Agent
3. ALB access logs to S3

## Alert Notifications
- Slack channel #devops-alerts
- Email notifications for critical issues
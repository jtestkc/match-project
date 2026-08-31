# BEAT-Match Backup Strategy

## Backup Components
1. Terraform state (stored in S3 bucket)
2. S3 object listings (content manifests)
3. ECR image inventories
4. Configuration files in project

## Backup Schedule
- **Weekly**: Full backup of all components
- **Daily**: Critical metadata backup
- **On deployment**: Pre-deploy snapshot

## Storage Locations
1. Primary: s3://beat-match-frontend-485153814294/backups/
2. Secondary: Local filesystem (development only)

## Backup Script
Location: scripts/backup.sh
Usage: ./scripts/backup.sh

## Restore Procedure
1. List available backups:
   aws s3 ls s3://beat-match-frontend-485153814294/backups/

2. Download backup:
   aws s3 cp s3://beat-match-frontend-485153814294/backups/[timestamp] /tmp/restore/ --recursive

3. Restore S3 content:
   aws s3 sync /tmp/restore/ s3://beat-match-frontend-485153814294/

## Automation
Add to crontab (weekly Sunday at 2 AM):
0 2 * * 0 /home/ec2-user/backup.sh

## Verification
Check backups exist:
aws s3 ls s3://beat-match-frontend-485153814294/backups/ --recursive
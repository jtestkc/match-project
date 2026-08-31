#!/bin/bash
# BEAT-Match Complete Backup Script

BACKUP_DATE=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="/tmp/beat-match-backup-$BACKUP_DATE"

echo "Starting backup at $BACKUP_DATE..."
mkdir -p $BACKUP_DIR

# Backup S3 contents manifest
aws s3 ls s3://beat-match-frontend-485153814294/ --recursive > $BACKUP_DIR/s3-manifest.txt

# Backup Terraform state
aws s3 cp s3://beat-match-frontend-485153814294/terraform/state.tfstate $BACKUP_DIR/ 2>/dev/null || echo 'No terraform state'

# PostgreSQL database backup
if [ -n "$DB_HOST" ] && [ -n "$DB_USER" ] && [ -n "$DB_NAME" ]; then
  echo "Backing up PostgreSQL..."
  PGPASSWORD=$DB_PASSWORD pg_dump -h $DB_HOST -U $DB_USER $DB_NAME > $BACKUP_DIR/database.sql
  echo "Database backup completed"
else
  echo "DB credentials not set, skipping database backup"
fi

# ECR image inventory
for repo in beat-match/ws-gateway beat-match/yt-api; do
  aws ecr list-images --repository-name $repo --region ap-south-1 --query 'imageIds[*].imageTag' > $BACKUP_DIR/ecr-$repo.txt 2>/dev/null || echo "No images in $repo"
done

# Upload to S3
aws s3 sync $BACKUP_DIR/ s3://beat-match-frontend-485153814294/backups/$BACKUP_DATE/

# Cleanup
rm -rf $BACKUP_DIR

echo "Backup completed: $BACKUP_DATE"
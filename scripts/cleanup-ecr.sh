#!/bin/bash
# ECR Image Cleanup Script for BEAT-Match
REPOSITORIES=("beat-match/ws-gateway" "beat-match/yt-api")
for repo in "${REPOSITORIES[@]}"; do
  echo "Cleaning up $repo..."
  aws ecr list-images --repository-name $repo --region ap-south-1 --query 'imageIds[?imageTag!=`latest`]' --output json | jq -r '.[].imageDigest' | head -10
  # Delete old images here
  # aws ecr batch-delete-image --repository-name $repo --image-ids imageDigest=$IMAGE 2>/dev/null
done

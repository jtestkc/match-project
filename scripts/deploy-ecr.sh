#!/bin/bash
# Versioned ECR Deployment Script

COMMIT_SHA=$(git rev-parse --short HEAD 2>/dev/null || echo "latest")
ECR_URI="485153814294.dkr.ecr.ap-south-1.amazonaws.com"

echo "Starting deployment with commit SHA: $COMMIT_SHA"

# Build and push ws-gateway
echo "Building ws-gateway..."
docker build -t beat-match/ws-gateway . -f packages/backend/Dockerfile
docker tag beat-match/ws-gateway:latest $ECR_URI/beat-match/ws-gateway:latest
docker tag beat-match/ws-gateway:latest $ECR_URI/beat-match/ws-gateway:$COMMIT_SHA
docker push $ECR_URI/beat-match/ws-gateway:latest
docker push $ECR_URI/beat-match/ws-gateway:$COMMIT_SHA

# Build and push yt-api
echo "Building yt-api..."
docker build -t beat-match/yt-api . -f packages/yt-api/Dockerfile 2>/dev/null || true
docker tag beat-match/yt-api:latest $ECR_URI/beat-match/yt-api:latest
docker tag beat-match/yt-api:latest $ECR_URI/beat-match/yt-api:$COMMIT_SHA
docker push $ECR_URI/beat-match/yt-api:latest
docker push $ECR_URI/beat-match/yt-api:$COMMIT_SHA

echo "✅ Deployment complete. Tags: latest, $COMMIT_SHA"
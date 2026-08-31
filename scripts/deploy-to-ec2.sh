#!/bin/bash
# BEAT-Match Backend Deployment Script
# Run this script ON your EC2 instance after SSH

echo "=== BEAT-Match Backend Deployment ==="

# Authenticate with ECR
echo "1. Authenticating with ECR..."
aws ecr get-login-password --region ap-south-1 | docker login --username AWS --password-stdin 485153814294.dkr.ecr.ap-south-1.amazonaws.com

# Pull latest images
echo "2. Pulling latest images..."
docker pull 485153814294.dkr.ecr.ap-south-1.amazonaws.com/beat-match/ws-gateway:latest
docker pull 485153814294.dkr.ecr.ap-south-1.amazonaws.com/beat-match/yt-api:latest

# Verify images
echo "3. Verifying images:"
docker images | grep beat-match

# Start containers
echo "4. Starting containers..."
docker-compose up -d

# Verify containers
echo "5. Container status:"
docker ps -a

# Check logs
echo "6. ws-gateway logs:"
docker logs ws-gateway --tail 50

echo "7. yt-api logs:"
docker logs yt-api --tail 50

echo ""
echo "=== Deployment Complete ==="
echo "Test endpoints:"
echo "curl http://localhost:3000/health"
echo "curl http://localhost:3001/health"

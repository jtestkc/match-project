#!/bin/bash
set -e
cd /home/ubuntu/beat-match-deploy
mkdir -p /home/ubuntu/beat-match-deploy
cd /home/ubuntu/beat-match-deploy
tar -xzf /home/ubuntu/beat-match-deploy.tar.gz
aws ecr get-login-password --region ap-south-1 | docker login --username AWS --password-stdin 485153814294.dkr.ecr.ap-south-1.amazonaws.com
TAG=$(date +%Y%m%d-%H%M%S)
echo "Building with tag: $TAG"
docker build -t beat-match-ws-gateway:$TAG -t beat-match-ws-gateway:latest -f packages/backend/Dockerfile .
docker tag beat-match-ws-gateway:$TAG 485153814294.dkr.ecr.ap-south-1.amazonaws.com/beat-match-ws-gateway:$TAG
docker tag beat-match-ws-gateway:latest 485153814294.dkr.ecr.ap-south-1.amazonaws.com/beat-match-ws-gateway:latest
docker push 485153814294.dkr.ecr.ap-south-1.amazonaws.com/beat-match-ws-gateway:$TAG
docker push 485153814294.dkr.ecr.ap-south-1.amazonaws.com/beat-match-ws-gateway:latest
echo "DONE TAG=$TAG"

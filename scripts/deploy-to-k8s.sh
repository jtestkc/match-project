#!/bin/bash
set -e

echo "=== Step 1: Refresh ECR credentials ==="
TOKEN=$(aws ecr get-login-password --region ap-south-1)
sudo kubectl create secret docker-registry ecr-cred \
  --docker-server=485153814294.dkr.ecr.ap-south-1.amazonaws.com \
  --docker-username=AWS \
  --docker-password="$TOKEN" \
  --namespace=beat-match \
  --dry-run=client -o yaml | sudo kubectl apply -f -

echo "=== Step 2: Restart ws-gateway deployment ==="
sudo kubectl rollout restart deployment/ws-gateway -n beat-match

echo "=== Step 3: Restart yt-api deployment ==="
sudo kubectl rollout restart deployment/yt-api -n beat-match

echo "=== Step 4: Wait for ws-gateway rollout ==="
sudo kubectl rollout status deployment/ws-gateway -n beat-match --watch --timeout=180s

echo "=== Step 5: Wait for yt-api rollout ==="
sudo kubectl rollout status deployment/yt-api -n beat-match --watch --timeout=180s

echo "=== Step 6: Check pods ==="
sudo kubectl get pods -n beat-match -o wide

echo "=== Step 7: Check services ==="
sudo kubectl get services -n beat-match

echo "=== DEPLOY COMPLETE ==="
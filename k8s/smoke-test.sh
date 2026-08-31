#!/bin/sh
echo "=== WS-GATEWAY Health ==="
sudo KUBECONFIG=/etc/rancher/k3s/k3s.yaml kubectl exec -n beat-match debug-tools -- curl -s http://ws-gateway:80/health
echo ""
echo "=== YT-API Health ==="
sudo KUBECONFIG=/etc/rancher/k3s/k3s.yaml kubectl exec -n beat-match debug-tools -- curl -s http://yt-api:80/health
echo ""
echo "=== WS-GATEWAY WebSocket Upgrade ==="
sudo KUBECONFIG=/etc/rancher/k3s/k3s.yaml kubectl exec -n beat-match debug-tools -- curl -s -o /dev/null -w "%{http_code}" -H "Connection: Upgrade" -H "Upgrade: websocket" -H "Sec-WebSocket-Version: 13" -H "Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==" http://ws-gateway:80/ws
echo ""

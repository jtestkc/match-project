#!/bin/bash
# BEAT-Match Health Check Script
DOMAIN="https://d1dbep2flte1d0.cloudfront.net"
ENDPOINTS=("" "/health" "/api/health" "/api/spaces" "/api/auth/status" "/api/energy" "/api/energy/recharge")
FAILURES=0
TIMESTAMP=$(date "+%Y-%m-%d %H:%M:%S")
echo "$TIMESTAMP - BEAT-Match Health Check"
echo "================================"
for endpoint in "${ENDPOINTS[@]}"; do
  STATUS=$(curl -s -o /dev/null -w "%{http_code}" "$DOMAIN$endpoint" 2>/dev/null || echo "000")
  if [[ "$STATUS" == "200" ]] || [[ "$STATUS" == "101" ]] || [[ "$STATUS" == "401" ]]; then
    echo "PASS: $endpoint -> $STATUS"
  else
    echo "FAIL: $endpoint -> $STATUS"
    FAILURES=$((FAILURES + 1))
  fi
done
echo ""
# Verify backend /health endpoint via kubectl (more accurate than CloudFront)
WS_HEALTH=$(ssh -i "C:/Users/kcajay/.ssh/beat-match.pem" ubuntu@52.66.189.113 "kubectl exec -n beat-match deploy/ws-gateway -- node -e \"const http=require('http');const req=http.get({hostname:'localhost',port:30080,path:'/health'},(res)=>{let d='';res.on('data',c=>d+=c);res.on('end',()=>console.log(res.statusCode+d))});req.on('error',()=>console.log('000'))\" 2>/dev/null" 2>/dev/null)
if echo "$WS_HEALTH" | grep -q "200"; then
  echo "PASS: ws-gateway /health -> $WS_HEALTH"
else
  echo "FAIL: ws-gateway /health -> $WS_HEALTH"
  FAILURES=$((FAILURES + 1))
fi
if [ $FAILURES -eq 0 ]; then
  echo "All services healthy"
else
  echo "FAILURES DETECTED: $FAILURES"
fi
echo "------------------------------"
exit $FAILURES
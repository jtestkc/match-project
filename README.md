
# BEAT-Match

[![CI](https://github.com/jtestkc/BEAT-Match/actions/workflows/ci.yml/badge.svg)](https://github.com/jtestkc/BEAT-Match/actions/workflows/ci.yml)

**BEAT-Match** - Full-stack web/mobile application with AI agent integration using DeepSent Harness.

## Architecture

| Component | Technology |
|-----------|------------|
| Frontend | React, Next.js, TypeScript |
| Backend | Node.js, Express |
| Mobile | React Native / Expo |
| Agent Runtime | DeepSent Harness |
| AI Backend | Laguna-S 2.1 API |

## Infrastructure

| Component | Technology |
|-----------|------------|
| Frontend | AWS S3 + CloudFront |
| Backend | K3s Kubernetes on EC2 (52.66.189.113) |
| Container Registry | AWS ECR (485153814294.dkr.ecr.ap-south-1.amazonaws.com) |
| Monitoring | CloudWatch |
| IaC | Terraform |

## Services

| Service | Docker Port | K8s Port | Purpose |
|---------|-------------|----------|---------|
| Frontend | 3000 | S3/CF | Next.js web app |
| ws-gateway | 3001 | 30080 | Express API server |
| yt-api | 3002 | 4000 | YouTube API service |

## Development

```bash
# Install dependencies
npm install

# Run development servers
cd packages/frontend && npm run dev
cd packages/backend && npm run dev
cd packages/mobile && npm run android

# Build all packages
npm run build

# Run tests
npm test
```

## Deployment

See `AGENTS.md` for complete deployment instructions.

### Quick Deploy

```bash
# SSH to EC2
ssh -i "C:\Users\kcajay\.ssh\beat-match.pem" ubuntu@52.66.189.113

# Deploy to K8s
kubectl apply -f k8s/
kubectl rollout status deployment/ws-gateway -n beat-match

# Run smoke tests
cd k8s && ./smoke-test.sh
```

## Project Structure

```
BEAT-Match/
├── .github/workflows/     # CI/CD pipeline
├── packages/              # Application code
│   ├── frontend/          # Next.js web app
│   ├── backend/           # Node.js API server
│   ├── mobile/            # React Native app
│   ├── shared/            # Shared utilities
│   └── yt-api/            # YouTube API service
├── k8s/                   # Kubernetes manifests (K3s)
├── terraform/             # AWS infrastructure (IaC)
├── scripts/               # Deployment scripts
├── docs/                  # Documentation
├── AGENTS.md              # Agent instructions
└── docker-compose.yml     # Docker configuration
```

## License

Private - All rights reserved.


# Infrastructure Architecture

**Last Updated:** 2026-08-27

## Overview

BEAT-Match infrastructure is hosted on AWS in the ap-south-1 region, with a K3s Kubernetes cluster running on an EC2 instance (ARM64). Infrastructure is managed via Terraform for AWS resources and Kubernetes manifests for cluster resources.

## AWS Resources

### Account Information

| Property | Value |
|----------|-------|
| AWS Account ID | 485153814294 |
| Region | ap-south-1 |
| EC2 Instance | i-0506702392b01fefb (52.66.189.113) |
| Instance Type | ARM64 (aarch64) |
| SSH Key Path | C:/Users/kcajay/.ssh/beat-match.pem |
| SSH User | ubuntu |

### AWS Services

| Service | Name / ID | Purpose |
|---------|-----------|---------|
| S3 Bucket | beat-match-frontend-485153814294 | Frontend static hosting |
| CloudFront | EFRNPIXP0E2HW | CDN distribution |
| ECR | beat-match-ws-gateway | ws-gateway container registry |
| ECR | beat-match-yt-api | yt-api container registry |
| EC2 | i-0506702392b01fefb | K3s master node (52.66.189.113) |
| CloudWatch | beat-match-production | Monitoring dashboard |
| IAM | (managed by Terraform) | ECR, S3, CloudFront access |
| VPC | (default or managed) | K3s networking |

## Kubernetes (K3s) Architecture

### Cluster

- Distribution: K3s (lightweight Kubernetes)
- Nodes: 1 x EC2 t4g (ARM64)
- Namespace: beat-match
- Kubeconfig: /etc/rancher/k3s/k3s.yaml (127.0.0.1:6443)

### Services

| Service | Type | Port | Target Port | Namespace | Purpose |
|---------|------|------|-------------|-----------|---------|
| ws-gateway | NodePort | 80 + 443 | 30080 | beat-match | Express API + WebSocket |
| yt-api | ClusterIP | 80 | 4000 | beat-match | YouTube search & stream |
| redis | ClusterIP | 6379 | 6379 | beat-match | Session cache |
| postgres | ClusterIP (Headless) | 5432 | 5432 | beat-match | PostgreSQL database |

### Deployments

| Component | Image | Architecture | Replicas | Purpose |
|---------|-------|-------------|----------|---------|
| ws-gateway | 485153814294.dkr.ecr.ap-south-1.amazonaws.com/beat-match-ws-gateway:latest | linux/arm64 | 1 (min 2, max 5) | Backend API + WebSocket |
| yt-api | 485153814294.dkr.ecr.ap-south-1.amazonaws.com/beat-match-yt-api | linux/arm64 | 1 | YouTube API microservice |

### StatefulSets

| Component | Image | Storage | Purpose |
|---------|-------|---------|---------|
| postgres | postgres:16-alpine | 10Gi PVC (ebs-gp3) | PostgreSQL database |
| redis | redis:7-alpine | 5Gi PVC (ebs-gp3) | Redis with AOF persistence |

### Horizontal Pod Autoscaler

| Component | Min | Max | Metric | Threshold |
|---------|-----|-----|--------|-----------|
| ws-gateway | 2 | 5 | CPU | 70% average |

### PodDisruptionBudgets

| Component | Constraint | Purpose |
|---------|------------|---------|
| ws-gateway | minAvailable: 1 | Ensure at least 1 replica |
| redis | maxUnavailable: 0 | No downtime during disruptions |

### Probes

| Component | Probe | Endpoint | Port | Initial Delay | Period |
|---------|-------|----------|------|-------------|--------|
| ws-gateway | Liveness | /health | 30080 | 15s | 30s |
| ws-gateway | Readiness | /health | 30080 | 10s | 15s |
| yt-api | Liveness | /health | 4000 | 15s | 30s |
| yt-api | Readiness | /health | 4000 | 10s | 15s |
| postgres | Liveness | pg_isready | 5432 | 20s | 15s |
| postgres | Readiness | pg_isready | 5432 | 10s | 10s |
| redis | Liveness | redis-cli ping | 6379 | 10s | 30s |
| redis | Readiness | redis-cli ping | 6379 | 5s | 10s |

### Redis Persistence

```
args:
  - "--appendonly yes"
  - "--save 900 1"
  - "--save 300 10"
```

- AOF (Append Only File) enabled
- RDB snapshots: every 900s (1 change) or 300s (10 changes)

### PostgreSQL Persistence

- Storage: 10Gi PVC with ebs-gp3 storage class
- Termination Grace Period: 60 seconds

## Terraform (Infrastructure as Code)

Terraform manages AWS resources. State is stored in S3 with DynamoDB locking.

### State Configuration

| Property | Value |
|----------|-------|
| Backend Bucket | beat-match-frontend-485153814294 |
| State Key | terraform/terraform.tfstate |
| Region | ap-south-1 |
| Encryption | true |
| DynamoDB Lock Table | terraform-locks |

### Managed Resources

| Resource Type | Resource Name | Purpose |
|--------------|---------------|---------|
| aws_s3_bucket | frontend | Static website hosting |
| aws_s3_bucket_versioning | frontend | Versioning enabled |
| aws_s3_bucket_public_access_block | frontend | Block public access |
| aws_s3_bucket_lifecycle_configuration | frontend | Archive to Glacier (30d), expire old versions (90d) |
| aws_cloudfront_origin_access_identity | main | CloudFront OAI |
| aws_s3_bucket_policy | frontend | S3 bucket policy |
| aws_cloudfront_distribution | main | CDN distribution |
| aws_cloudwatch_metric_alarm | billing_alarm | Billing alert at $5 |
| aws_ecr_repository | ws_gateway | ws-gateway container registry |
| aws_ecr_repository | yt_api | yt-api container registry |
| aws_ecr_lifecycle_policy | ws_gateway | Keep last 10 images |
| aws_ecr_lifecycle_policy | yt_api | Keep last 10 images |

### Terraform Variables

| Variable | Default | Description |
|----------|---------|-------------|
| aws_region | ap-south-1 | AWS region |
| s3_bucket_name | beat-match-frontend-485153814294 | S3 bucket name |
| cloudfront_price_class | PriceClass_100 | CloudFront price class |
| custom_domains | [] | Custom domain names |
| tags | (see variables.tf) | Tags for all resources |

### Terraform Outputs

| Output | Description |
|--------|-------------|
| cloudfront_distribution_id | CloudFront distribution ID |
| s3_bucket_name | S3 bucket name |
| ecr_ws_gateway_url | ECR ws-gateway repository URL |
| ecr_yt_api_url | ECR yt-api repository URL |
| billing_alarm_arn | CloudWatch billing alarm ARN |

## CI/CD Pipeline

### GitHub Actions Workflows

| Workflow | Trigger | Purpose |
|----------|---------|---------|
| deploy.yml | Push to main | Build, deploy frontend and backend |
| prod.yml | Manual dispatch | Fresh production deployment via Terraform |
| dev.yml | Push/PR to development | Development pipeline |
| ec2-deploy.yml | Push to production | Deploy via SCP + Docker |
| security-audit.yml | Push/PR to main, schedule | Security scanning and npm audit |

### CI/CD Flow

1. Code pushed to master branch
2. Security audit runs (gitleaks, npm audit)
3. Frontend built and synced to S3
4. CloudFront cache invalidated
5. Docker images built for ARM64 and pushed to ECR
6. SSM command sent to EC2 to apply K8s manifests
7. Rolling update of ws-gateway and yt-api deployments

## Ingress

| Rule | Host | Service | Port | TLS |
|------|------|---------|------|-----|
| /api/* | beatmatch.com | ws-gateway | 80 | Let's Encrypt |
| /yt/* | beatmatch.com | yt-api | 80 | Let's Encrypt |

# Note: Actual ingress configuration may vary; check nginx config

## Networking

- EC2 Security Group: allows inbound 80, 443, 22 (SSH), and 30080 (K8s NodePort)
- S3 Website: Public read via CloudFront OAI (Origin Access Identity)
- ECR: Private registry, accessed via IAM authentication
- Redis (port 6379) and Postgres (port 5432) are ClusterIP services (internal only)

## Health Check Endpoints

| Service | Endpoint | Port | Expected Response |
|---------|----------|------|----------|
| ws-gateway | GET /health | 30080 | { status: healthy, ... } |
| ws-gateway | GET /ready | 30080 | { status: ready, ... } |
| yt-api | GET /health | 4000 | { status: healthy, service: yt-api } |
| Redis | PING | 6379 | PONG |
| PostgreSQL | SELECT 1 | 5432 | 1 |


## Related Documents

- [Architecture Overview](overview.md)
- [Backend Architecture](backend.md)
- [Database Architecture](database.md)
- [Production Deployment](../deployment/production.md)
- [Monitoring](../deployment/monitoring.md)
- [Rollback Procedures](../deployment/rollback.md)
# BEAT-Match Infrastructure as Code

This Terraform configuration manages the AWS infrastructure for BEAT-Match.

## Usage

```bash
# Initialize Terraform
terraform init

# Review configuration
terraform plan

# Apply changes
terraform apply

# Destroy resources (use with caution)
terraform destroy
```

## Resources Managed

- S3 Bucket (static website hosting)
- CloudFront Distribution
- ECR Repositories (ws-gateway, yt-api)
- CloudWatch Alarms
- IAM Policies

## State Management

State is stored in:
- Bucket: s3://beat-match-frontend-485153814294/terraform/
- Key: terraform/state.tfstate
- Encrypted: true
- DynamoDB locking: terraform-lock

## Variables

See `variables.tf` for configurable options.

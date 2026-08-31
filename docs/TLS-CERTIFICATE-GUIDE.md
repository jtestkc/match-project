# AWS Certificate Manager (ACM) Setup Guide

## Request SSL Certificate

1. Run in us-east-1 region:
   aws acm request-certificate --domain-name beatmatch.com --domain-name *.beatmatch.com --validation-method DNS --region us-east-1

2. Get certificate ARN:
   aws acm list-certificates --region us-east-1

3. Get DNS validation record:
   aws acm describe-certificate --certificate-arn [CERT_ARN] --region us-east-1

4. Add CNAME record to Route 53/Cloudflare DNS

5. Wait for validation to complete (check status with same command)

## Update CloudFront Distribution

After DNS validation completes:
- Associate ACM certificate with CloudFront distribution
- Update viewer certificate settings

## Certificate Management Script

Use: scripts/manage-certificates.sh {request|validate|status}

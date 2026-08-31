#!/bin/bash
# TLS Certificate Management Script with Auto-Validation
ACTION=${1:-status}

case $ACTION in
  "request")
    echo "Requesting SSL certificate..."
    CERT_ARN=$(aws acm request-certificate --domain-name beatmatch.com --domain-name "*.beatmatch.com" --validation-method DNS --region us-east-1 --query "CertificateArn" --output text)
    echo "Certificate ARN: $CERT_ARN"
    echo "Waiting for DNS validation records..."
    sleep 10
    aws acm describe-certificate --certificate-arn $CERT_ARN --region us-east-1
    echo "Add CNAME records to your DNS provider"
    echo "Then run: ./scripts/tls-certificate.sh validate $CERT_ARN"
    ;;
  "validate")
    CERT_ARN=$2
    echo "Waiting for DNS validation..."
    for i in {1..60}; do
      STATUS=$(aws acm describe-certificate --certificate-arn $CERT_ARN --region us-east-1 --query "Certificate.DomainValidationOptions[0].ValidationStatus" --output text 2>/dev/null)
      if [ "$STATUS" = "SUCCESS" ]; then
        echo "✅ Certificate validated successfully!"
        break
      elif [ "$STATUS" = "FAILED" ]; then
        echo "❌ Certificate validation failed"
        exit 1
      else
        echo "⏳ Waiting... ($i/60) - Status: $STATUS"
        sleep 30
      fi
    done
    ;;
  "status")
    echo "Certificate status:"
    aws acm list-certificates --region us-east-1 --query "CertificateSummaryList[*].[DomainName,Status]" --output table
    ;;
esac
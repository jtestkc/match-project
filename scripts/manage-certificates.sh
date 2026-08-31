#!/bin/bash
# Certificate management script for BEAT-Match

ACTION=${1:-status}

case $ACTION in
  "request")
    echo "Requesting SSL certificate..."
    aws acm request-certificate --domain-name beatmatch.com --domain-name *.beatmatch.com --validation-method DNS --region us-east-1
    ;;
  "status")
    echo "Certificate status:"
    aws acm list-certificates --region us-east-1 --query "CertificateSummaryList[*].[DomainName,Status,KeyAlgorithm]" --output table
    ;;
  *)
    echo "Usage: $0 {request|status}"
    exit 1
    ;;
esac
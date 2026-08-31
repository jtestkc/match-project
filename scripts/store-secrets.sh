#!/bin/bash
# Store BEAT-Match secrets in AWS Parameter Store

echo "Storing secrets..."

if [ -n "$JWT_SECRET" ]; then
  aws ssm put-parameter --name "/beat-match/prod/JWT_SECRET" --value "$JWT_SECRET" --type SecureString --region ap-south-1 --overwrite
  echo "✅ Stored JWT_SECRET"
fi

if [ -n "$DEEPSEEK_API_KEY" ]; then
  aws ssm put-parameter --name "/beat-match/prod/DEEPSEEK_API_KEY" --value "$DEEPSEEK_API_KEY" --type SecureString --region ap-south-1 --overwrite
  echo "✅ Stored DEEPSEEK_API_KEY"
fi

if [ -n "$DB_PASSWORD" ]; then
  aws ssm put-parameter --name "/beat-match/prod/DB_PASSWORD" --value "$DB_PASSWORD" --type SecureString --region ap-south-1 --overwrite
  echo "✅ Stored DB_PASSWORD"
fi

echo "Secret storage complete!"
output "cloudfront_distribution_id" {
  value       = aws_cloudfront_distribution.main.id
  description = "CloudFront distribution ID"
}

output "s3_bucket_name" {
  value       = aws_s3_bucket.frontend.id
  description = "S3 bucket name"
}

output "ecr_ws_gateway_url" {
  value       = aws_ecr_repository.ws_gateway.repository_url
  description = "ECR ws-gateway repository URL"
}

output "ecr_yt_api_url" {
  value       = aws_ecr_repository.yt_api.repository_url
  description = "ECR yt-api repository URL"
}

output "billing_alarm_arn" {
  value       = aws_cloudwatch_metric_alarm.billing_alarm.arn
  description = "CloudWatch billing alarm ARN"
}

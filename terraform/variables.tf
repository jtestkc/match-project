variable "aws_region" {
  description = "AWS region"
  default     = "ap-south-1"
}

variable "s3_bucket_name" {
  description = "S3 bucket name for frontend"
  default     = "beat-match-frontend-485153814294"
}

variable "cloudfront_price_class" {
  description = "CloudFront price class"
  default     = "PriceClass_100"
}

variable "custom_domains" {
  description = "Custom domain names for CloudFront (leave empty to use CloudFront default domain only)"
  default     = []
}

variable "tags" {
  description = "Tags for all resources"
  default = {
    Project     = "beat-match"
    ManagedBy   = "terraform"
    Environment = "production"
  }
}
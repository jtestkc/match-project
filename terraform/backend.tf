terraform {
  backend "s3" {
    bucket         = "beat-match-frontend-485153814294"
    key            = "terraform/terraform.tfstate"
    region         = "ap-south-1"
    encrypt        = true
    dynamodb_table = "terraform-locks"
  }
}
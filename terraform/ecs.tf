# ECS Task Definition with Health Check
resource "aws_ecs_task_definition" "ws_gateway" {
  family = "beat-match-ws-gateway"
  container_definitions = jsonencode([
    {
      name = "ws-gateway"
      image = "485153814294.dkr.ecr.ap-south-1.amazonaws.com/beat-match/ws-gateway:latest"
      portMappings = [{ containerPort = 3000 }]
      healthCheck = {
        command = ["CMD-SHELL", "curl -f http://localhost:3000/health || exit 1"]
        interval = 30
        timeout = 5
        retries = 3
        startPeriod = 60
      }
    }
  ])
}
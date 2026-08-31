# Terraform Local State Management Script (PowerShell)
# This script helps manage Terraform state locally and sync with GitHub Actions

param(
    [Parameter(Mandatory=$true)]
    [ValidateSet("backup", "restore", "download", "info", "clean")]
    [string]$Action,
    
    [Parameter(Mandatory=$false)]
    [string]$BackupFile
)

$TerraformDir = "terraform"
$StateFile = "$TerraformDir\terraform.tfstate"
$BackupDir = "$TerraformDir\state-backups"

# Create backup directory
if (!(Test-Path $BackupDir)) {
    New-Item -ItemType Directory -Path $BackupDir -Force | Out-Null
}

function Backup-State {
    if (Test-Path $StateFile) {
        $timestamp = Get-Date -Format "yyyyMMdd_HHmmss"
        $backupPath = "$BackupDir\terraform.tfstate.$timestamp"
        Copy-Item $StateFile $backupPath
        Write-Host "State backed up to: $backupPath"
    } else {
        Write-Host "No state file found to backup."
    }
}

function Restore-State {
    param([string]$BackupPath)
    
    if (Test-Path $BackupPath) {
        Copy-Item $BackupPath $StateFile
        Write-Host "State restored from: $BackupPath"
    } else {
        Write-Host "Backup file not found: $BackupPath"
        exit 1
    }
}

function Download-GithubState {
    Write-Host "Downloading latest state from GitHub Actions..."
    # This would require GitHub CLI and workflow run ID
    # For now, just check if local state exists
    if (!(Test-Path $StateFile)) {
        Write-Host "No local state found. Run 'terraform init' and 'terraform apply' first."
        exit 1
    }
}

function Show-StateInfo {
    if (Test-Path $StateFile) {
        Write-Host "Local state file exists: $StateFile"
        $fileInfo = Get-Item $StateFile
        Write-Host "State file size: $([math]::Round($fileInfo.Length / 1MB, 2)) MB"
        Write-Host "Last modified: $($fileInfo.LastWriteTime)"
        
        # Try to get resource count if terraform is available
        try {
            $result = terraform show -json $StateFile | ConvertFrom-Json
            $resourceCount = $result.values.root_module.resources.Count
            Write-Host "Resources in state: $resourceCount"
        } catch {
            Write-Host "Could not parse state file (terraform may not be installed)"
        }
    } else {
        Write-Host "No local state file found."
    }
}

function Clean-OldBackups {
    Write-Host "Cleaning backups older than 7 days..."
    $cutoffDate = (Get-Date).AddDays(-7)
    Get-ChildItem $BackupDir -Filter "terraform.tfstate.*" | Where-Object { $_.LastWriteTime -lt $cutoffDate } | Remove-Item -Force
    Write-Host "Old backups cleaned."
}

switch ($Action) {
    "backup" {
        Backup-State
    }
    "restore" {
        if ([string]::IsNullOrEmpty($BackupFile)) {
            Write-Host "Error: BackupFile parameter required for restore action."
            exit 1
        }
        Restore-State -BackupPath $BackupFile
    }
    "download" {
        Download-GithubState
    }
    "info" {
        Show-StateInfo
    }
    "clean" {
        Clean-OldBackups
    }
}

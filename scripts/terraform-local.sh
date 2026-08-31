#!/bin/bash

# Terraform Local State Management Script
# This script helps manage Terraform state locally and sync with GitHub Actions

set -e

TERRAFORM_DIR="terraform"
STATE_FILE="$TERRAFORM_DIR/terraform.tfstate"
BACKUP_DIR="$TERRAFORM_DIR/state-backups"

# Create backup directory
mkdir -p "$BACKUP_DIR"

# Function to backup current state
backup_state() {
    if [ -f "$STATE_FILE" ]; then
        local timestamp=$(date +"%Y%m%d_%H%M%S")
        cp "$STATE_FILE" "$BACKUP_DIR/terraform.tfstate.$timestamp"
        echo "State backed up to: $BACKUP_DIR/terraform.tfstate.$timestamp"
    fi
}

# Function to restore state from backup
restore_state() {
    local backup_file=$1
    if [ -f "$backup_file" ]; then
        cp "$backup_file" "$STATE_FILE"
        echo "State restored from: $backup_file"
    else
        echo "Backup file not found: $backup_file"
        exit 1
    fi
}

# Function to download state from GitHub Actions
download_github_state() {
    echo "Downloading latest state from GitHub Actions..."
    # This would require GitHub CLI and workflow run ID
    # For now, just check if local state exists
    if [ ! -f "$STATE_FILE" ]; then
        echo "No local state found. Run 'terraform init' and 'terraform apply' first."
        exit 1
    fi
}

# Function to show state info
show_state_info() {
    if [ -f "$STATE_FILE" ]; then
        echo "Local state file exists: $STATE_FILE"
        echo "State file size: $(du -h "$STATE_FILE" | cut -f1)"
        echo "Last modified: $(stat -c %y "$STATE_FILE")"
        terraform show -json "$STATE_FILE" | jq '.values.root_module.resources | length' > /dev/null 2>&1 && \
            echo "Resources in state: $(terraform show -json "$STATE_FILE" | jq '.values.root_module.resources | length')"
    else
        echo "No local state file found."
    fi
}

# Function to clean old backups
clean_old_backups() {
    echo "Cleaning backups older than 7 days..."
    find "$BACKUP_DIR" -name "terraform.tfstate.*" -mtime +7 -delete
    echo "Old backups cleaned."
}

case "$1" in
    "backup")
        backup_state
        ;;
    "restore")
        restore_state "$2"
        ;;
    "download")
        download_github_state
        ;;
    "info")
        show_state_info
        ;;
    "clean")
        clean_old_backups
        ;;
    *)
        echo "Usage: $0 {backup|restore <backup_file>|download|info|clean}"
        echo ""
        echo "Commands:"
        echo "  backup              - Backup current state file"
        echo "  restore <file>      - Restore state from backup file"
        echo "  download            - Download state from GitHub Actions (requires gh CLI)"
        echo "  info                - Show state file information"
        echo "  clean               - Clean old backup files"
        exit 1
        ;;
esac

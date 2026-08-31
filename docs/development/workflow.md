# Agentic Development Workflow

**Last Updated:** 2026-08-27

## Overview

This document describes the agentic development workflow for the BEAT-Match project using DeepSeek Harness, treehouse worktrees, no-mistakes quality gates, and gh-axi GitHub operations.

## Prerequisites

| Tool | Version | Purpose |
|------|---------|---------|
| DeepSeek CLI | Latest | Agent runtime interface |
| treehouse | v2.3.0 | Isolated worktrees for agent tasks |
| no-mistakes | v1.57.0 | Quality gate before merge |
| gh-axi | Latest | GitHub operations |
| pmux | Latest | Multiplexed terminal sessions |

## Daily Development Flow

1. Start DeepSeek: npx @deepseek-ai/dsh web
2. Load workspace: D:/match-project
3. Create a worktree: treehouse get
4. Do the work (write code, run tests)
5. Return worktree: treehouse return
6. Quality gate: git push no-mistakes main
7. Commit and push to GitHub

## Agent Commands

| Command | Purpose | Example |
|---------|---------|-------|
| /ship: | Execute development task | /ship: Add unit tests for auth module |
| /scout: | Research and analysis | /scout: Find all WebSocket handlers |
| /ahoy | Recast entire session | /ahoy |
| /bearings | Check fleet status | /bearings |
| /lavish | HTML planning mode | /lavish: Design mobile player screen |

## treehouse Workflow

### Creating a Worktree

Use treehouse get to create an isolated development environment:

treehouse get

This creates an isolated environment where you can make changes without affecting the main workspace. The worktree is linked to the main git repository.

### Returning a Worktree

Use treehouse return when finished:

treehouse return

This merges changes back to the main workspace and cleans up the worktree.

### treehouse Best Practices

- Always use treehouse for any code changes
- Make all edits within the worktree, not the main workspace
- Return the worktree immediately after completing the task
- If treehouse is unavailable, use git worktree directly

## no-mistakes Quality Gate

### Purpose

no-mistakes is a quality gate that runs before any code is merged to main. It performs:

1. ESLint - Code style and linting
2. TypeScript type-checking - Type safety verification
3. Vitest unit tests - Unit test execution
4. Security audit - npm audit and dependency checks

### Running no-mistakes

git push no-mistakes main

View results:

git log --oneline -5 no-mistakes

### Fixing Quality Gate Failures

If no-mistakes reports failures:

1. Read the error output carefully
2. Fix the issue (linting, types, tests)
3. Re-commit and push again with git commit and git push no-mistakes main
4. Wait for all checks to pass

## gh-axi GitHub Operations

### Issues

List all open issues:

gh-axi issue list -R jtestkc/BEAT-Match

Create a new issue:

gh-axi issue create --title "Bug: Login fails on mobile" --body "Details" -R jtestkc/BEAT-Match --execute

### Pull Requests

List PRs:

gh-axi pr list -R jtestkc/BEAT-Match

Create a PR from feature branch:

gh-axi pr create --title "feat: add cognitive matching" --head feature/cognitive --base master -R jtestkc/BEAT-Match --execute

### Workflow Runs

List workflow runs:

gh-axi workflow list -R jtestkc/BEAT-Match

View a specific run:

gh-axi run view <run-id> -R jtestkc/BEAT-Match

## Agent Command Patterns

### Finding Information

Use /scout for read-only research tasks:

- /scout: Use gh-axi to list all open issues
- /scout: Use gh-axi to check the status of the latest workflow run
- /scout: Use aws-axi to discover BEAT-Match resources
- /scout: Use kubernetes-axi to check pods in beat-match namespace

### Making Changes

Use /ship for implementation tasks:

- /ship: Add unit tests for auth module
- /ship: Fix the WebSocket reconnection issue in mobile client
- /ship: Refactor the spark engine to support vibe drops

## Git Best Practices

1. Branch Naming: feature/feature-name, bugfix/issue-number, hotfix/critical-fix
2. Commit Messages: Follow conventional commits (feat:, fix:, docs:, etc.)
3. PR Reviews: Require at least 1 approval
4. Linear History: Use rebase before merging
5. Atomic Commits: One logical change per commit

### Example Git Flow

Create feature branch:

git checkout -b feature/cognitive-matching

Make changes and commit:

git add .
git commit -m "feat: add 5-axis cognitive matching algorithm"

Push and create PR:

git push origin feature/cognitive-matching
gh-axi pr create --title "feat: add cognitive matching" --head feature/cognitive-matching --base master -R jtestkc/BEAT-Match --execute

After PR is approved and merged, clean up:

git checkout master
git pull origin master
git branch -d feature/cognitive-matching

## Testing Within the Workflow

### Backend Tests

cd packages/backend && npm test
cd packages/backend && npx vitest run
cd packages/backend && npx vitest run src/__tests__/auth.test.js

### Frontend Tests

cd packages/frontend && npm test
cd packages/frontend && npm run test:e2e

### Mobile Tests

cd packages/mobile && npm run test

## Related Documents

- [Setup Guide](setup.md)
- [Testing Guide](testing.md)
- [Debugging Guide](debugging.md)
- [AGENTS.md](../AGENTS.md)
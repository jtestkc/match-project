#!/usr/bin/env node
/**
 * docs-extract-env.js - Extract environment variables and update env-vars.md
 *
 * Scans all source files for process.env.VAR_NAME patterns, extracts type,
 * default value, required status, and description, then regenerates the
 * environment variables reference table in docs/development/env-vars.md.
 *
 * Usage: node scripts/docs-extract-env.js [--dry-run]
 */

'use strict';

const fs = require('fs');
const path = require('path');
const projectRoot = process.cwd();

// Metadata for every known env var
const ENV_METADATA = {
  'HOST': { desc: 'Server bind address', type: 'string', default: '0.0.0.0', section: 'Server Configuration' },
  'NODE_ENV': { desc: 'Node environment', type: 'string', default: 'development', section: 'Server Configuration' },
  'PORT': { desc: 'Server listen port', type: 'number', default: '3001', section: 'Server Configuration' },
  'LOG_LEVEL': { desc: 'Log verbosity level', type: 'string', default: 'info', section: 'Logging Configuration' },
  'CORS_ORIGIN': { desc: 'CORS allowed origins', type: 'string', default: '*', section: 'CORS Configuration' },
  'REDIS_HOST': { desc: 'Redis host address', type: 'string', default: 'localhost', section: 'Redis Configuration' },
  'REDIS_PORT': { desc: 'Redis port', type: 'number', default: '6379', section: 'Redis Configuration' },
  'REDIS_SESSION_TTL': { desc: 'Redis session TTL in seconds', type: 'number', default: '86400', section: 'Redis Configuration' },
  'REDIS_URL': { desc: 'Redis connection URL', type: 'string', default: '(none)', section: 'Redis Configuration' },
  'DATABASE_URL': { desc: 'PostgreSQL connection string', type: 'string', default: '(none)', section: 'PostgreSQL Configuration' },
  'PGDATABASE': { desc: 'PostgreSQL database name', type: 'string', default: 'beatmatch', section: 'PostgreSQL Configuration' },
  'PGHOST': { desc: 'PostgreSQL host', type: 'string', default: 'localhost', section: 'PostgreSQL Configuration' },
  'PGPASSWORD': { desc: 'PostgreSQL password', type: 'string', default: '(empty)', section: 'PostgreSQL Configuration' },
  'PGPORT': { desc: 'PostgreSQL port', type: 'number', default: '5432', section: 'PostgreSQL Configuration' },
  'PGUSER': { desc: 'PostgreSQL user', type: 'string', default: 'beatmatch', section: 'PostgreSQL Configuration' },
  'JWT_EXPIRES_IN': { desc: 'JWT token expiration duration', type: 'string', default: '7d', section: 'Auth Configuration' },
  'JWT_SECRET': { desc: 'JWT signing secret key', type: 'string', default: '(dev fallback)', section: 'Auth Configuration' },
  'YT_API_URL': { desc: 'yt-api service URL', type: 'string', default: 'http://localhost:3002', section: 'YouTube Proxy Configuration' },
  'AWS_REGION': { desc: 'AWS region', type: 'string', default: 'eu-north-1', section: 'AWS S3 Configuration' },
  'S3_BUCKET_NAME': { desc: 'S3 bucket name for uploads', type: 'string', default: 'beat-match-uploads', section: 'AWS S3 Configuration' },
  'S3_UPLOAD_ENABLED': { desc: 'Enable S3 file uploads', type: 'boolean', default: 'false', section: 'AWS S3 Configuration' },
  'LEAVE_DEBOUNCE_MS': { desc: 'Leave debounce delay in milliseconds', type: 'number', default: '3000', section: 'Session Configuration' },
  'MAX_USERS_PER_SESSION': { desc: 'Maximum users per Space session', type: 'number', default: '20', section: 'Session Configuration' },
  'CLIENT_ID_MAX': { desc: 'Maximum client ID length (internal)', type: 'number', default: '64', section: 'Input Limits' },
  'MESSAGE_MAX': { desc: 'Maximum message length in characters', type: 'number', default: '1000', section: 'Input Limits' },
  'PIN_MAX': { desc: 'Maximum PIN length', type: 'number', default: '8', section: 'Input Limits' },
  'PIN_MIN': { desc: 'Minimum PIN length', type: 'number', default: '4', section: 'Input Limits' },
  'USERNAME_MAX': { desc: 'Maximum username length', type: 'number', default: '30', section: 'Input Limits' },
  'VIDEO_ID_MAX': { desc: 'Maximum video ID length (internal)', type: 'number', default: '50', section: 'Input Limits' },
  'VIDEO_TITLE_MAX': { desc: 'Maximum video title length (internal)', type: 'number', default: '200', section: 'Input Limits' },
  'RATE_LIMIT_API': { desc: 'API rate limit (requests per window)', type: 'number', default: '100', section: 'Rate Limiting' },
  'RATE_LIMIT_DIAG': { desc: 'Diagnostics rate limit (requests per window)', type: 'number', default: '5', section: 'Rate Limiting' },
  'RATE_LIMIT_STREAM': { desc: 'Stream rate limit (requests per window)', type: 'number', default: '20', section: 'Rate Limiting' },
  'RATE_LIMIT_UPLOAD': { desc: 'Upload rate limit (requests per window)', type: 'number', default: '10', section: 'Rate Limiting' },
  'RATE_LIMIT_WINDOW_MS': { desc: 'Rate limit window in milliseconds', type: 'number', default: '900000', section: 'Rate Limiting' },
  'RATE_LIMIT_YOUTUBE': { desc: 'YouTube API rate limit (requests per window)', type: 'number', default: '30', section: 'Rate Limiting' },
  'RATE_LIMIT_YOUTUBE_WINDOW_MS': { desc: 'YouTube API rate limit window in ms', type: 'number', default: '60000', section: 'Rate Limiting' },
  'WS_RATE_LIMIT_MAX': { desc: 'WebSocket rate limit per IP address', type: 'number', default: '20', section: 'Rate Limiting' },
  'WS_RATE_LIMIT_WINDOW_MS': { desc: 'WebSocket rate limit window in ms', type: 'number', default: '60000', section: 'Rate Limiting' },
  'HEARTBEAT_INTERVAL_MS': { desc: 'Heartbeat interval in milliseconds', type: 'number', default: '3000', section: 'Heartbeat Configuration' },
  'NTP_ENABLED': { desc: 'Enable NTP time synchronization', type: 'boolean', default: 'true', section: 'NTP Configuration' },
  'NTP_SERVER': { desc: 'NTP server hostname', type: 'string', default: 'pool.ntp.org', section: 'NTP Configuration' },
  'DMCA_ENABLED': { desc: 'Enable DMCA takedown endpoint', type: 'boolean', default: 'true', section: 'DMCA Configuration' },
  'PIPED_INSTANCE': { desc: 'Piped proxy instance URL', type: 'string', default: 'https://piped.kavin.rocks', section: 'YouTube API Configuration' },
  'YOUTUBE_API_KEY': { desc: 'YouTube Data API v3 key', type: 'string', default: '(none)', section: 'YouTube API Configuration' },

  'NEXT_PUBLIC_API_URL': { desc: 'Frontend API base URL', type: 'string', default: 'http://localhost:3001', section: 'Frontend Configuration' },
  'NEXT_PUBLIC_WS_URL': { desc: 'Frontend WebSocket URL', type: 'string', default: 'ws://localhost:3001', section: 'Frontend Configuration' },
  'EXPO_PUBLIC_API_URL': { desc: 'Production API base URL for mobile', type: 'string', default: 'https://beatmatch.com/api', section: 'Mobile Configuration' },
  'EXPO_PUBLIC_WS_URL': { desc: 'Production WebSocket URL for mobile', type: 'string', default: 'wss://beatmatch.com/ws', section: 'Mobile Configuration' },
  'HOSTNAME': { desc: 'Pod hostname (Kubernetes)', type: 'string', default: '(auto)', section: 'Kubernetes Configuration' },
};

const SOURCE_FILES = [
  { file: 'packages/backend/src/config.js', group: 'backend' },
  { file: 'packages/backend/src/auth.js', group: 'backend' },
  { file: 'packages/backend/src/db.js', group: 'backend' },
  { file: 'packages/backend/s3-uploader.js', group: 'backend' },
  { file: 'packages/yt-api/server.js', group: 'yt-api' },
  { file: 'packages/mobile/src/config.ts', group: 'mobile' },
  { file: 'packages/frontend/src/lib/api.ts', group: 'frontend' },
  { file: 'packages/frontend/src/lib/session.ts', group: 'frontend' },
];

const ENV_REGEX = /process\.env\.([A-Z_][A-Z0-9_]*)/g;

function extractEnvVars(filePath) {
  const fullPath = path.join(projectRoot, filePath);
  if (!fs.existsSync(fullPath)) return [];
  const content = fs.readFileSync(fullPath, 'utf8');
  const vars = new Set();
  let match;
  const regex = new RegExp(ENV_REGEX.source, 'g');
  while ((match = regex.exec(content)) !== null) {
    vars.add(match[1]);
  }
  return Array.from(vars);
}

function inferType(varName) {
  const meta = ENV_METADATA[varName];
  if (meta) return meta.type;
  if (varName.includes('_PORT') || varName.includes('_TTL') || varName.includes('_MS')) return 'number';
  if (varName.endsWith('_ENABLED')) return 'boolean';
  return 'string';
}

function inferDefault(varName) {
  const meta = ENV_METADATA[varName];
  if (meta) return meta.default;
  return '(none)';
}

function inferRequired(varName) {
  const meta = ENV_METADATA[varName];
  if (meta) return meta.default === '(none)';
  return false;
}

function getDescription(varName) {
  const meta = ENV_METADATA[varName];
  if (meta) return meta.desc;
  return varName.replace(/_/g, ' ').toLowerCase().replace(/^\w/, c => c.toUpperCase());
}

function getSection(varName) {
  const meta = ENV_METADATA[varName];
  if (meta) return meta.section;
  return 'Other';
}

function getSourceFile(varName) {
  for (const sf of SOURCE_FILES) {
    const fullPath = path.join(projectRoot, sf.file);
    if (!fs.existsSync(fullPath)) continue;
    const content = fs.readFileSync(fullPath, 'utf8');
    const regex = new RegExp('process\\.env\\.' + varName + '(?![A-Z0-9_])');
    if (regex.test(content)) return sf.file;
  }
  return '(unknown)';
}

function buildTable(vars) {
  const out = [];
  out.push('| Variable | Type | Default | Required | Description |');
  out.push('|----------|------|---------|----------|-------------|');
  for (const v of vars) {
    const req = v.required ? 'Yes' : 'No';
    out.push('| ' + v.varName + ' | ' + v.type + ' | ' + v.default + ' | ' + req + ' | ' + v.description + ' |');
  }
  return out.join('\n');
}

function generateDoc(allVars) {
  const today = new Date().toISOString().split('T')[0];
  const backend = allVars.filter(v => v.group === 'backend');
  const yt = allVars.filter(v => v.group === 'yt-api');
  const mobile = allVars.filter(v => v.group === 'mobile');
  const frontend = allVars.filter(v => v.group === 'frontend');
  const parts = [];
  parts.push('# Environment Variables Reference');
  parts.push('');
  parts.push('**Last Updated:** ' + today);
  parts.push('');
  parts.push('> **Note:** This document is partially generated from source code. Manual edits are respected but may be overwritten by automated updates via npm run docs:update.');
  parts.push('');
  parts.push('## Overview');
  parts.push('');
  parts.push('Environment variables for all BEAT-Match services.');
  parts.push('');

  // Backend
  if (backend.length > 0) {
    parts.push('## Backend (ws-gateway)');
    parts.push('');
    parts.push('Source: packages/backend/src/config.js, auth.js, db.js, s3-uploader.js');
    parts.push('');
    const grouped = {};
    for (const v of backend) {
      const s = getSection(v.varName);
      if (!grouped[s]) grouped[s] = [];
      grouped[s].push(v);
    }
    for (const [name, vars] of Object.entries(grouped)) {
      parts.push('### ' + name);
      parts.push('');
      parts.push(buildTable(vars));
      parts.push('');
    }
  }

  // yt-api
  if (yt.length > 0) {
    parts.push('## yt-api Service');
    parts.push('');
    parts.push('Source: packages/yt-api/server.js');
    parts.push('');
    parts.push(buildTable(yt));
    parts.push('');
  }

  // Mobile
  if (mobile.length > 0) {
    parts.push('## Mobile App');
    parts.push('');
    parts.push('Source: packages/mobile/src/config.ts');
    parts.push('');
    parts.push(buildTable(mobile));
    parts.push('');
  }

  // Frontend
  if (frontend.length > 0) {
    parts.push('## Frontend');
    parts.push('');
    parts.push('Source: packages/frontend/src/lib/api.ts, lib/session.ts');
    parts.push('');
    parts.push(buildTable(frontend));
    parts.push('');
  }

  // Configuration Priority
  parts.push('## Configuration Priority');
  parts.push('');
  parts.push('Environment variables take precedence over config file values. Kubernetes secrets and Docker environment variables provide runtime configuration at deployment time.');
  parts.push('');

  // Related Documents
  parts.push('## Related Documents');
  parts.push('');
  parts.push('- [Setup Guide](setup.md)');
  parts.push('- [Backend Architecture](../architecture/backend.md)');
  parts.push('- [API Reference](../api/rest-api.md)');

  return parts.join('\n') + '\n';
}

function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const allVars = [];

  for (const sf of SOURCE_FILES) {
    const fullPath = path.join(projectRoot, sf.file);
    if (!fs.existsSync(fullPath)) {
      console.log('Skipping (not found): ' + sf.file);
      continue;
    }
    const fileVars = extractEnvVars(sf.file);
    console.log('Extracted from ' + sf.file + ': ' + fileVars.length + ' variables');
    for (const v of fileVars) {
      // Deduplicate within this group only (allows PORT in both backend and yt-api)
      const alreadyInGroup = allVars.some(av => av.varName === v && av.group === sf.group);
      if (alreadyInGroup) continue;
      allVars.push({
        varName: v,
        type: inferType(v),
        default: inferDefault(v),
        required: inferRequired(v),
        description: getDescription(v),
        source: sf.file,
        group: sf.group,
      });
    }
  }

  // Add deployment-only vars from ENV_METADATA not found in source files
  const sectionToGroup = {
    'Server Configuration': 'backend',
    'Logging Configuration': 'backend',
    'CORS Configuration': 'backend',
    'Redis Configuration': 'backend',
    'PostgreSQL Configuration': 'backend',
    'Auth Configuration': 'backend',
    'AWS S3 Configuration': 'backend',
    'Session Configuration': 'backend',
    'Input Limits': 'backend',
    'Rate Limiting': 'backend',
    'Heartbeat Configuration': 'backend',
    'NTP Configuration': 'backend',
    'DMCA Configuration': 'backend',
    'YouTube Proxy Configuration': 'backend',
    'YouTube API Configuration': 'yt-api',
    'Mobile Configuration': 'mobile',
    'Frontend Configuration': 'frontend',
    'Kubernetes Configuration': 'backend',
  };

  const foundVars = new Set(allVars.map(av => av.varName));
  for (const [varName, meta] of Object.entries(ENV_METADATA)) {
    if (foundVars.has(varName)) continue;
    const grp = sectionToGroup[meta.section] || 'backend';
    // For yt-api-specific vars, assign to yt-api group
    if (meta.section === 'YouTube API Configuration') {
      allVars.push({
        varName,
        type: meta.type,
        default: meta.default,
        required: meta.default === '(none)',
        description: meta.desc,
        source: '(deployment)',
        group: 'yt-api',
      });
    } else {
      allVars.push({
        varName,
        type: meta.type,
        default: meta.default,
        required: meta.default === '(none)',
        description: meta.desc,
        source: '(deployment)',
        group: grp,
      });
    }
  }

  // Fix PORT default for yt-api (source uses PORT || 3002)
  const ytPort = allVars.find(v => v.varName === 'PORT' && v.group === 'yt-api');
  if (ytPort) {
    ytPort.default = '3002';
    ytPort.description = 'yt-api server listen port';
  }

  console.log('');
  console.log('Total unique env vars: ' + allVars.length);

  if (dryRun) {
    console.log('');
    console.log(generateDoc(allVars));
    return;
  }

  const docPath = path.join(projectRoot, 'docs/development/env-vars.md');
  const newContent = generateDoc(allVars);
  fs.writeFileSync(docPath, newContent, 'utf8');
  console.log('Updated: docs/development/env-vars.md');
}

main();
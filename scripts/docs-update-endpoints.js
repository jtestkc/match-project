#!/usr/bin/env node
/**
 * docs-update-endpoints.js - Extract API endpoints and update rest-api.md
 *
 * Parses Express route definitions from routes.js and updates the
 * endpoint summary table in docs/api/rest-api.md. Derives descriptions
 * from handler function names, route paths, and inline comments.
 *
 * Usage: node scripts/docs-update-endpoints.js [--dry-run]
 */

'use strict';

const fs = require('fs');
const path = require('path');
const projectRoot = process.cwd();

const HANDLER_DESCRIPTIONS = {
  'auth.handleRegister': 'Register a new user account',
  'auth.handleLogin': 'Log in and receive a JWT token',
  'auth.handleRefresh': 'Refresh JWT token',
  'auth.handleMe': 'Get current user profile',
  'privacy.handleDeleteAccount': 'Delete user account',
  'privacy.handleExportData': 'Export user data (GDPR)',
  'dmca.handleTakedown': 'Submit a DMCA takedown request',
  'dmca.handleCounterNotice': 'Submit a DMCA counter-notice',
  'dmca.handleListNotices': 'List DMCA takedown notices',
  'dmca.handleListCounterNotices': 'List DMCA counter-notices',
  'songDrops.handleCreateRoute': 'Create a song drop',
  'songDrops.handleClaimRoute': 'Claim a song drop',
  'songDrops.handleStatusRoute': 'Check song drop status',
  'moderation.handleReport': 'Submit a moderation report',
  'moderation.handleBlock': 'Block a user',
  'moderation.handleUnblock': 'Unblock a user',
  'moderation.handleBlockList': 'List blocked users',
  'invite.createInvite': 'Create invite for Space',
  'invite.resolveInvite': 'Resolve invite code',
  'shareCards.getShareCard': 'Get share card',
  'leaderboard.getLeaderboard': 'Get leaderboard entries',
  'leaderboard.trackEvent': 'Track leaderboard event',
};

const PATH_DESCRIPTIONS = {
  '/health': 'Health check endpoint',
  '/ready': 'Readiness check endpoint',
  '/api/spaces': 'List public Spaces',
  '/api/spaces/:id': 'Get Space details',
  '/api/spaces/:id/kick': 'Kick user from Space (host only)',
  '/api/spaces/:id/mute': 'Mute or unmute user in Space (host only)',
  '/api/auth/verify-email': 'Verify email address',
  '/api/auth/forgot-password': 'Send password reset email',
  '/api/auth/reset-password': 'Reset password with token',
  '/api/notifications/register': 'Register push notification endpoint',
  '/api/share/preview/:type/:id': 'Get share preview card',
  '/api/spaces/:id/invite': 'Create invite for Space',
  '/api/invite/:code': 'Resolve invite code',
  '/api/share/:type/:id': 'Get share card',
  '/api/leaderboard': 'Get leaderboard entries',
  '/api/upload': 'Upload file to S3',
  '/api/diag': 'Get diagnostic information',
  '/api/admin/stats': 'Get platform statistics (admin only)',
  '/api/users/me/stats': 'Get user statistics',
};

const RATE_LIMITERS = {
  'apiLimiter': '100/15min',
  'uploadLimiter': '10/15min',
  'diagLimiter': '5/15min',
  'youtubeProxyLimiter': '30/60s',
  'authLimiter': '20/15min',
  'dmcaLimiter': '10/60min',
};

const ROUTE_REGEX = /(?:router|app)\.(get|post|put|patch|delete)\s*\(\s*'([^']+)'\s*,\s*([^);]+)/g;

function deriveDescription(handlerChain, routePath) {
  if (handlerChain && handlerChain.length > 0) {
    for (let i = handlerChain.length - 1; i >= 0; i--) {
      const h = handlerChain[i].trim();
      if (HANDLER_DESCRIPTIONS[h]) return HANDLER_DESCRIPTIONS[h];
      if (h.indexOf('.') !== -1) {
        const funcPart = h.split('.').pop();
        if (funcPart.indexOf('handle') === 0) {
          const name = funcPart.substring(6);
          return name.replace(/([A-Z])/g, ' $1').trim() + ' endpoint';
        }
      }
    }
  }
  if (PATH_DESCRIPTIONS[routePath]) return PATH_DESCRIPTIONS[routePath];
  const cleanPath = routePath.replace(/\:[^/]+/g, '').replace(/_/g, ' ');
  const segments = cleanPath.split('/').filter(s => s.length > 0);
  const lastSeg = segments.length > 0 ? segments[segments.length - 1] : 'api';
  return lastSeg.charAt(0).toUpperCase() + lastSeg.slice(1) + ' endpoint';
}

function extractRateLimit(argsStr) {
  for (const limiter in RATE_LIMITERS) {
    if (argsStr.indexOf(limiter) !== -1) return RATE_LIMITERS[limiter];
  }
  return '- (no limiter)';
}

function extractRoutes(routesPath) {
  const content = fs.readFileSync(routesPath, 'utf8');
  const routes = [];
  const routeRegex = new RegExp(ROUTE_REGEX.source, 'g');
  let match;
  while ((match = routeRegex.exec(content)) !== null) {
    const method = match[1].toUpperCase();
    const routePath = match[2];
    const argsStr = match[3] || '';
    const args = argsStr.split(',').map(a => a.trim()).filter(a => a.length > 0);
    const handlerChain = args.filter(a => a.indexOf('(') === -1 && a.indexOf('{') === -1 && a.indexOf('.') !== -1);
    let desc = deriveDescription(handlerChain, routePath);
    const rl = extractRateLimit(argsStr);

    // Check for multi-line comment above the route
    const beforeMatch = content.substring(0, match.index);
    const linesBefore = beforeMatch.split('\n');
    const commentLines = [];
    for (let j = linesBefore.length - 1; j >= 0; j--) {
      const trimmed = linesBefore[j].trim();
      if (trimmed === '') { break; }
      if (trimmed.indexOf('//') === 0) {
        commentLines.unshift(trimmed);
      } else {
        break;
      }
    }
    if (commentLines.length > 0) {
      const commentText = commentLines.map(c => c.substring(2).trim()).join(' ');
      if (commentText.length > 0) desc = commentText;
    }

    let auth = 'None';
    if (argsStr.indexOf('authMiddleware') !== -1) {
      auth = 'Bearer JWT';
    }

    routes.push({ method, routePath, description: desc, rateLimit: rl, auth });
  }

  // Capture sub-router mounts
  const mountRegex = /app\.use\('([^']+)'\s*,\s*(\w+Router)\)/g;
  while ((match = mountRegex.exec(content)) !== null) {
    const mountPath = match[1];
    const routerName = match[2];
    routes.push({
      method: 'ALL',
      routePath: mountPath,
      description: 'Sub-router mount: ' + routerName,
      rateLimit: 'shared',
      auth: 'None (in-router)',
    });
  }

  return routes;
}

function buildEndpointTable(routes) {
  const out = [];
  out.push('| Method | Endpoint | Description | Auth | Rate Limit |');
  out.push('|--------|----------|-------------|------|------------|');
  for (const r of routes) {
    out.push('| ' + r.method + ' | ' + r.routePath + ' | ' + r.description + ' | ' + r.auth + ' | ' + r.rateLimit + ' |');
  }
  return out.join('\n');
}

function updateDoc(routes) {
  const docPath = path.join(projectRoot, 'docs/api/rest-api.md');
  let content;
  try {
    content = fs.readFileSync(docPath, 'utf8');
  } catch (err) {
    console.error('Error reading rest-api.md: ' + err.message);
    return false;
  }
  const today = new Date().toISOString().split('T')[0];
  const table = buildEndpointTable(routes);

  let sectionMarker = '## Endpoints';
  let sectionIdx = content.indexOf(sectionMarker);
  if (sectionIdx === -1) {
    sectionMarker = '## API Endpoints';
    sectionIdx = content.indexOf(sectionMarker);
  }

  if (sectionIdx !== -1) {
    const nextSectionIdx = content.indexOf('\n## ', sectionIdx + sectionMarker.length);
    if (nextSectionIdx === -1) { nextSectionIdx = content.length; }
    const newSection = sectionMarker + '\n\n### Endpoint Summary\n\n' + table + '\n\n';
    content = content.substring(0, sectionIdx) + newSection + content.substring(nextSectionIdx);
  } else {
    let insertIdx = content.indexOf('\n## Error Responses');
    if (insertIdx === -1) insertIdx = content.indexOf('\n## Related Documents');
    if (insertIdx === -1) insertIdx = content.length;
    const newSection2 = '\n## Endpoints\n\n### Endpoint Summary\n\n' + table + '\n';
    content = content.substring(0, insertIdx) + newSection2 + content.substring(insertIdx);
  }

  if (content.indexOf('**Last Updated:**') !== -1) {
    content = content.replace(/\*\*Last Updated:\*\* \d{4}-\d{2}-\d{2}/, '**Last Updated:** ' + today);
  } else {
    content = '**Last Updated:** ' + today + '\n\n' + content;
  }

  fs.writeFileSync(docPath, content, 'utf8');
  return true;
}

function main() {
  const args = process.argv.slice(2);
  const dryRun = args.indexOf('--dry-run') !== -1;
  const routesPath = path.join(projectRoot, 'packages/backend/src/routes.js');
  if (!fs.existsSync(routesPath)) {
    console.error('Error: Could not find routes.js at ' + routesPath);
    process.exit(1);
  }
  console.log('Extracting routes from: ' + routesPath);
  const routes = extractRoutes(routesPath);
  console.log('Found ' + routes.length + ' routes');
  const table = buildEndpointTable(routes);
  if (dryRun) {
    console.log('\n');
    console.log(table);
    return;
  }
  const success = updateDoc(routes);
  if (success) {
    console.log('Updated: docs/api/rest-api.md');
  } else {
    console.error('Failed to update docs/api/rest-api.md');
    process.exit(1);
  }
}

main();

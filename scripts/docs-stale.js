#!/usr/bin/env node
/**
 * docs-stale.js - Detect stale documentation files
 *
 * Compares each doc file's last-modified date with the last git commit
 * that touched any associated source code file (per .docs-config.json).
 * Reports docs that haven't been updated within the freshness window.
 *
 * Usage: node scripts/docs-stale.js [--json] [--days N]
 */

'use strict';

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const projectRoot = process.cwd();
const configPath = path.join(projectRoot, '.docs-config.json');

function loadConfig() {
  try {
    const raw = fs.readFileSync(configPath, 'utf8');
    return JSON.parse(raw);
  } catch (err) {
    console.error('Error: Could not load .docs-config.json:', err.message);
    process.exit(1);
  }
}

function getLastCommitDate(filePath) {
  try {
    const result = execSync(
      'git log -1 --format=%cI -- "' + filePath + '"',
      { cwd: projectRoot, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] }
    );
    return new Date(result.trim());
  } catch (err) {
    return null;
  }
}

function getDocModifiedDate(docPath) {
  const fullPath = path.join(projectRoot, docPath);
  try {
    const stat = fs.statSync(fullPath);
    return new Date(stat.mtime);
  } catch (err) {
    return null;
  }
}

function main() {
  const args = process.argv.slice(2);
  const useJson = args.includes('--json');
  const daysArg = args.find(a => a.startsWith('--days'));
  const freshnessDays = daysArg ? parseInt(daysArg.split('=')[1]) : 7;

  const config = loadConfig();
  const { codeToDocs } = config;
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - freshnessDays);

  const staleDocs = [];
  const checkedDocs = new Set();

  for (const [codePath, docPaths] of Object.entries(codeToDocs)) {
    const lastCommit = getLastCommitDate(codePath);
    if (!lastCommit) continue;

    for (const docPath of docPaths) {
      if (checkedDocs.has(docPath)) continue;
      checkedDocs.add(docPath);

      const docModified = getDocModifiedDate(docPath);
      if (!docModified) continue;

      if (docModified < lastCommit || docModified < cutoff) {
        staleDocs.push({
          doc: docPath,
          codePath: codePath,
          codeLastCommit: lastCommit.toISOString(),
          docLastModified: docModified.toISOString(),
          staleReason: docModified < lastCommit ? 'code changed after doc' : 'doc older than ' + freshnessDays + ' days'
        });
      }
    }
  }

  if (useJson) {
    console.log(JSON.stringify(staleDocs, null, 2));
  } else {
    if (staleDocs.length === 0) {
      console.log('✓ All documentation is up to date.');
      return;
    }

    console.log('⚠ Staleness Report: ' + staleDocs.length + ' stale doc(s) found');
    console.log('');
    for (const d of staleDocs) {
      console.log('  ' + d.doc);
      console.log('    Code: ' + d.codePath + ' (last commit: ' + d.codeLastCommit + ')');
      console.log('    Doc:  last modified ' + d.docLastModified);
      console.log('    Reason: ' + d.staleReason);
      console.log('');
    }
  }

  if (staleDocs.length > 0) process.exit(1);
}

main();
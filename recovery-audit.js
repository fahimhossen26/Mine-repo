#!/usr/bin/env node
// Read-only source recovery inventory. No compiled code is loaded or executed.
// Usage (Windows, Linux, macOS): node recovery-audit.js
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const root = __dirname;
const skip = new Set(['.git', 'node_modules', '.cache']);
const report = { compiled: [], sourceCandidates: [], runtimeCandidates: [], dependencies: {}, warnings: [] };
function walk(dir) {
  for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
    if (item.isSymbolicLink() || skip.has(item.name)) continue;
    const full = path.join(dir, item.name);
    const rel = path.relative(root, full).split(path.sep).join('/');
    if (item.isDirectory()) { walk(full); continue; }
    if (!item.isFile()) continue;
    if (rel === 'recovery-audit.js') continue;
    if (/\.jsc$/i.test(rel)) {
      const bytes = fs.readFileSync(full);
      report.compiled.push({ file: rel, bytes: bytes.length, sha256: crypto.createHash('sha256').update(bytes).digest('hex') });
    } else if (/\.(js|mjs|cjs|ts|tsx|map|jsx|bak|old)$/i.test(rel)) {
      report.sourceCandidates.push(rel);
    } else if (/(^|\/)(node(\.exe|\.gz)?|electron(\.exe)?)$/i.test(rel)) {
      report.runtimeCandidates.push(rel);
    }
  }
}
try { walk(root); } catch (err) { report.warnings.push(err.message); }
try {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  report.dependencies = pkg.dependencies || {};
} catch (err) { report.warnings.push('package.json: ' + err.message); }
report.currentAuditRuntime = { node: process.version, v8: process.versions.v8, platform: process.platform, arch: process.arch };
report.notes = [
  'The current audit runtime is not proof of the original compilation runtime.',
  'Candidate filenames do not prove original source is present.',
  'This report inventories artifacts; it does not decompile or execute bytecode.',
  'Restore original source from authorized backups or version-control history.'
];
console.log(JSON.stringify(report, null, 2));

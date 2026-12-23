import path from 'node:path';

/**
 * Decide whether a normalized URL path should receive SPA index.html fallback.
 * Scanner probe paths must not return 200 HTML shells.
 */

/** @param {string} normalizedPath POSIX path starting with `/` */
export function isSensitiveProbePath(normalizedPath) {
  const path = normalizedPath.toLowerCase();

  const prefixProbes = ['/.git', '/.svn', '/.hg', '/.env', '/.aws', '/.ssh'];
  for (const prefix of prefixProbes) {
    if (path === prefix || path.startsWith(`${prefix}/`)) return true;
  }

  if (path.includes('/actuator') || path.includes('/.well-known/acme-challenge')) {
    return true;
  }

  if (path.endsWith('.php') || path.endsWith('.sql') || path.endsWith('.bak') || path.endsWith('.backup')) {
    return true;
  }

  const exact = new Set([
    '/backup.sql',
    '/database.sql',
    '/dump.sql',
    '/wp-config.php',
    '/xmlrpc.php',
    '/wp-login.php',
    '/server-status',
    '/.ds_store',
  ]);
  if (exact.has(path)) return true;

  return false;
}

/** @param {string} normalizedPath */
export function shouldServeSpaFallback(normalizedPath) {
  if (isSensitiveProbePath(normalizedPath)) return false;
  if (normalizedPath === '/' || normalizedPath === '/index.html') return true;
  if (normalizedPath === '/assets' || normalizedPath.startsWith('/assets/')) return false;
  return path.posix.extname(normalizedPath) === '';
}
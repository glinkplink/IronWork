const windows = new Map(); // key → { count, resetAt }

let checkCallCount = 0;
const EVICT_EVERY_N = 100;
const EVICT_SIZE_THRESHOLD = 1000;

function evictExpiredWindows() {
  const now = Date.now();
  for (const [key, entry] of windows.entries()) {
    if (now >= entry.resetAt) {
      windows.delete(key);
    }
  }
}

export function checkRateLimit(key, maxRequests, windowMs) {
  checkCallCount++;
  if (checkCallCount % EVICT_EVERY_N === 0 || windows.size > EVICT_SIZE_THRESHOLD) {
    evictExpiredWindows();
  }

  const now = Date.now();
  const entry = windows.get(key);
  if (!entry || now >= entry.resetAt) {
    windows.set(key, { count: 1, resetAt: now + windowMs });
    return true; // allowed
  }
  if (entry.count >= maxRequests) return false; // blocked
  entry.count++;
  return true; // allowed
}

/** Test helper: clear rate-limit state between Vitest runs. */
export function resetRateLimitWindows() {
  windows.clear();
  checkCallCount = 0;
}

/** Test helper: current number of rate-limit windows (after eviction runs). */
export function getRateLimitEntryCountForTests() {
  return windows.size;
}

function normalizeIp(raw) {
  if (!raw || typeof raw !== 'string') return null;
  let ip = raw.trim();
  if (ip.startsWith('::ffff:')) ip = ip.slice(7);
  if (ip === '::1') return '127.0.0.1';
  return ip || null;
}

function isPrivateOrLoopbackIp(ip) {
  if (!ip) return true;
  if (ip === '127.0.0.1' || ip.startsWith('127.')) return true;
  if (ip.startsWith('10.')) return true;
  if (ip.startsWith('192.168.')) return true;
  const m = /^172\.(\d+)\./.exec(ip);
  if (m) {
    const second = Number(m[1]);
    if (second >= 16 && second <= 31) return true;
  }
  if (ip.startsWith('fc') || ip.startsWith('fd')) return true;
  return false;
}

/**
 * Client IP for abuse limits. Do not trust the leftmost X-Forwarded-For hop (client-spoofable).
 * Prefer the TCP peer; otherwise the rightmost non-private hop (Render appends the client last).
 */
export function getClientIp(req) {
  const socketIp = normalizeIp(req.socket?.remoteAddress);
  if (socketIp && !isPrivateOrLoopbackIp(socketIp)) {
    return socketIp;
  }

  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) {
    const hops = xff
      .split(',')
      .map((hop) => normalizeIp(hop))
      .filter(Boolean);
    for (let i = hops.length - 1; i >= 0; i--) {
      const hop = hops[i];
      if (!isPrivateOrLoopbackIp(hop)) return hop;
    }
    if (hops.length > 0) return hops[hops.length - 1];
  }

  if (socketIp) return socketIp;
  return 'unknown';
}
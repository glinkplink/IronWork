/**
 * @vitest-environment node
 */
import { describe, it, expect, beforeEach } from 'vitest';
import {
  checkRateLimit,
  resetRateLimitWindows,
  getRateLimitEntryCountForTests,
  getClientIp,
} from '@scope-server/lib/rate-limit.mjs';
import type { IncomingMessage } from 'node:http';

describe('checkRateLimit eviction', () => {
  beforeEach(() => {
    resetRateLimitWindows();
  });

  it('prunes expired windows when the check counter hits the eviction interval', async () => {
    const shortMs = 1;
    for (let i = 0; i < 50; i++) {
      checkRateLimit(`expired-${i}`, 5, shortMs);
    }
    await new Promise((r) => setTimeout(r, 15));
    for (let i = 0; i < 49; i++) {
      checkRateLimit(`keep-${i}`, 10, 60_000);
    }
    expect(getRateLimitEntryCountForTests()).toBe(99);
    checkRateLimit('trigger-eviction', 10, 60_000);
    expect(getRateLimitEntryCountForTests()).toBe(50);
  });
});

describe('getClientIp', () => {
  it('prefers the TCP peer over a spoofed leftmost X-Forwarded-For hop', () => {
    const req = {
      headers: { 'x-forwarded-for': '198.51.100.99, 203.0.113.5' },
      socket: { remoteAddress: '203.0.113.5' },
    } as unknown as IncomingMessage;
    expect(getClientIp(req)).toBe('203.0.113.5');
  });

  it('uses the rightmost non-private X-Forwarded-For hop when the socket peer is private', () => {
    const req = {
      headers: { 'x-forwarded-for': '198.51.100.1, 198.51.100.2, 203.0.113.44' },
      socket: { remoteAddress: '10.0.0.12' },
    } as unknown as IncomingMessage;
    expect(getClientIp(req)).toBe('203.0.113.44');
  });
});

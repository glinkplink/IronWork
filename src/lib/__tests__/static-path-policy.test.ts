/**
 * @vitest-environment node
 */
import { describe, expect, it } from 'vitest';
import {
  isSensitiveProbePath,
  shouldServeSpaFallback,
} from '@scope-server/lib/static-path-policy.mjs';

describe('isSensitiveProbePath', () => {
  it('flags common scanner targets', () => {
    expect(isSensitiveProbePath('/.git/config')).toBe(true);
    expect(isSensitiveProbePath('/.env')).toBe(true);
    expect(isSensitiveProbePath('/backup.sql')).toBe(true);
    expect(isSensitiveProbePath('/xmlrpc.php')).toBe(true);
    expect(isSensitiveProbePath('/actuator/env')).toBe(true);
  });

  it('allows legitimate SPA routes', () => {
    expect(isSensitiveProbePath('/work-orders')).toBe(false);
    expect(isSensitiveProbePath('/auth')).toBe(false);
    expect(isSensitiveProbePath('/work-orders/00000000-0000-4000-8000-000000000001')).toBe(false);
  });
});

describe('shouldServeSpaFallback', () => {
  it('serves SPA for app routes but not scanner probes', () => {
    expect(shouldServeSpaFallback('/clients')).toBe(true);
    expect(shouldServeSpaFallback('/.git/config')).toBe(false);
    expect(shouldServeSpaFallback('/assets/index-abc.js')).toBe(false);
    expect(shouldServeSpaFallback('/')).toBe(true);
  });
});
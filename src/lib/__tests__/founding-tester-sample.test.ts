import { describe, expect, it } from 'vitest';
import {
  FOUNDING_TESTER_SAMPLE_CUSTOMER_EMAIL,
  buildFoundingTesterSampleJob,
  isFoundingTesterSampleJob,
} from '../founding-tester-sample';

describe('founding-tester-sample', () => {
  it('builds fictional customer contact info', () => {
    const job = buildFoundingTesterSampleJob(null);
    expect(job.customer_email).toBe(FOUNDING_TESTER_SAMPLE_CUSTOMER_EMAIL);
    expect(job.customer_phone).toMatch(/555/);
    expect(job.contractor_email).toContain('@example.com');
    expect(job.price).toBeGreaterThan(0);
    expect(job.exclusions.length).toBeGreaterThan(0);
    expect(job.customer_obligations.length).toBeGreaterThan(0);
    expect(job.change_order_required).toBe(true);
  });

  it('detects the sample customer email', () => {
    expect(
      isFoundingTesterSampleJob({ customer_email: 'alex.morgan@example.com' })
    ).toBe(true);
    expect(isFoundingTesterSampleJob({ customer_email: 'real@client.com' })).toBe(false);
  });
});
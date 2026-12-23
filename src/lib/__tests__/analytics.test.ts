import { describe, expect, it } from 'vitest';
import { classifyWorkOrderActivation } from '../analytics';

describe('classifyWorkOrderActivation', () => {
  it('treats empty template jobs as draft', () => {
    expect(
      classifyWorkOrderActivation({
        customer_name: '',
        requested_work: '',
        price: 0,
      })
    ).toBe('draft');
  });

  it('treats filled customer + scope as genuine', () => {
    expect(
      classifyWorkOrderActivation({
        customer_name: 'Jane Doe',
        requested_work: 'Repair broken gate hinge and weld brace.',
        price: 0,
      })
    ).toBe('genuine');
  });
});
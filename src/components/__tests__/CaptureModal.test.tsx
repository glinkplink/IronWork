// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CaptureModal } from '../CaptureModal';
import { trackAnalyticsEvent } from '../../lib/analytics';

vi.mock('../../lib/analytics', () => ({
  trackAnalyticsEvent: vi.fn(),
}));

afterEach(() => {
  cleanup();
  vi.mocked(trackAnalyticsEvent).mockClear();
});

beforeEach(() => {
  vi.mocked(trackAnalyticsEvent).mockClear();
});

describe('CaptureModal', () => {
  it('submits with saveAsDefaults=true by default', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(
      <CaptureModal onSubmit={onSubmit} onClose={() => {}} error="" submitting={false} />
    );

    await user.type(screen.getByLabelText(/business name/i), 'Acme Welding');
    await user.type(screen.getByLabelText(/^email$/i), 'test@example.com');
    await user.type(screen.getByLabelText(/password/i), 'hunter2');
    await user.click(screen.getByRole('button', { name: /create account & download/i }));

    expect(onSubmit).toHaveBeenCalledWith(
      'Acme Welding',
      'test@example.com',
      'hunter2',
      true
    );
  });

  it('submits with saveAsDefaults=false when unchecked and associates the checkbox with the help text', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(
      <CaptureModal onSubmit={onSubmit} onClose={() => {}} error="" submitting={false} />
    );

    const checkbox = screen.getByLabelText(/save defaults\?/i);
    expect(checkbox).toHaveAccessibleDescription(
      /optionally save the scope and payment settings from this work order/i
    );

    await user.click(checkbox);
    await user.type(screen.getByLabelText(/business name/i), 'Acme Welding');
    await user.type(screen.getByLabelText(/^email$/i), 'test@example.com');
    await user.type(screen.getByLabelText(/password/i), 'hunter2');
    await user.click(screen.getByRole('button', { name: /create account & download/i }));

    expect(onSubmit).toHaveBeenCalledWith(
      'Acme Welding',
      'test@example.com',
      'hunter2',
      false
    );
  });

  it('initializes Save defaults unchecked for sample jobs', () => {
    render(
      <CaptureModal
        onSubmit={vi.fn()}
        onClose={() => {}}
        error=""
        submitting={false}
        isSample
      />
    );

    expect(screen.getByLabelText(/save defaults\?/i)).not.toBeChecked();
  });

  it('fires signup_prompt_shown once on open', () => {
    const { rerender } = render(
      <CaptureModal onSubmit={vi.fn()} onClose={() => {}} error="" submitting={false} />
    );

    expect(trackAnalyticsEvent).toHaveBeenCalledTimes(1);
    expect(trackAnalyticsEvent).toHaveBeenCalledWith('signup_prompt_shown', { is_sample: false });

    rerender(
      <CaptureModal onSubmit={vi.fn()} onClose={() => {}} error="Server error" submitting={false} />
    );

    expect(trackAnalyticsEvent).toHaveBeenCalledTimes(1);
  });

  it('fires signup_prompt_shown with is_sample true for sample jobs', () => {
    render(
      <CaptureModal onSubmit={vi.fn()} onClose={() => {}} error="" submitting={false} isSample />
    );

    expect(trackAnalyticsEvent).toHaveBeenCalledWith('signup_prompt_shown', { is_sample: true });
  });

  it('fires signup_started once on first registration input interaction', async () => {
    const user = userEvent.setup();
    render(
      <CaptureModal onSubmit={vi.fn()} onClose={() => {}} error="" submitting={false} isSample />
    );
    vi.mocked(trackAnalyticsEvent).mockClear();

    await user.type(screen.getByLabelText(/business name/i), 'A');
    await user.type(screen.getByLabelText(/business name/i), 'c');

    expect(trackAnalyticsEvent).toHaveBeenCalledTimes(1);
    expect(trackAnalyticsEvent).toHaveBeenCalledWith('signup_started', { is_sample: true });
  });

  it('fires signup_started on submit without prior input', async () => {
    const user = userEvent.setup();
    render(
      <CaptureModal onSubmit={vi.fn()} onClose={() => {}} error="" submitting={false} />
    );
    vi.mocked(trackAnalyticsEvent).mockClear();

    await user.click(screen.getByRole('button', { name: /create account & download/i }));

    expect(trackAnalyticsEvent).toHaveBeenCalledWith('signup_started', { is_sample: false });
    expect(trackAnalyticsEvent).toHaveBeenCalledTimes(1);
  });

  it('submits sample job with saveAsDefaults=false by default', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(
      <CaptureModal onSubmit={onSubmit} onClose={() => {}} error="" submitting={false} isSample />
    );

    await user.type(screen.getByLabelText(/business name/i), 'Acme Welding');
    await user.type(screen.getByLabelText(/^email$/i), 'test@example.com');
    await user.type(screen.getByLabelText(/password/i), 'hunter2');
    await user.click(screen.getByRole('button', { name: /create account & download/i }));

    expect(onSubmit).toHaveBeenCalledWith(
      'Acme Welding',
      'test@example.com',
      'hunter2',
      false
    );
  });

  it('supports an alternate submit label', () => {
    render(
      <CaptureModal
        onSubmit={vi.fn()}
        onClose={() => {}}
        error=""
        submitting={false}
        submitLabel="Create Account & Send"
      />
    );

    expect(screen.getByRole('button', { name: /create account & send/i })).toBeInTheDocument();
  });
});

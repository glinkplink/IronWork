/**
 * Umami custom events (no PII). Funnel for beta onboarding:
 * - demo_preview_open { kind }
 * - registration_complete
 * - work_order_created { activation: genuine|draft }
 * - work_order_pdf_download { activation, context? }
 * - esign_send_requested { activation, context }
 * - invoice_created { activation }
 *
 * `activation: genuine` = customer name + meaningful scope/price (see classifyWorkOrderActivation).
 * Sample/template drafts stay `draft`. Vitest and missing `window.umami` skip all tracking.
 */
import type { WelderJob } from '../types';

type UmamiTrack = (
  event?: string | ((props: Record<string, unknown>) => Record<string, unknown>),
  data?: Record<string, unknown>
) => void;

declare global {
  interface Window {
    umami?: { track: UmamiTrack };
  }
}

export type AnalyticsActivation = 'genuine' | 'draft';

export function classifyWorkOrderActivation(job: Pick<WelderJob, 'customer_name' | 'requested_work' | 'price'>): AnalyticsActivation {
  const name = (job.customer_name ?? '').trim();
  const work = (job.requested_work ?? '').trim();
  const price = Number(job.price) || 0;
  if (name.length >= 2 && (work.length >= 8 || price > 0)) {
    return 'genuine';
  }
  return 'draft';
}

function canTrack(): boolean {
  if (import.meta.env.MODE === 'test' || import.meta.env.VITEST) return false;
  if (typeof window === 'undefined') return false;
  if (typeof window.umami?.track !== 'function') return false;
  return true;
}

export function trackSpaPageview(pathname: string): void {
  if (!canTrack()) return;
  const path = pathname.startsWith('/') ? pathname : `/${pathname}`;
  window.umami!.track((props) => ({
    ...props,
    url: path,
  }));
}

export function trackAnalyticsEvent(
  name: string,
  data?: Record<string, string | number | boolean>
): void {
  if (!canTrack()) return;
  window.umami!.track(name, data);
}
import type { WelderJob } from '../types';
import type { BusinessProfile } from '../types/db';
import { getDefaultCustomerObligations, getDefaultExclusions } from './defaults';
import {
  DEFAULT_LATE_FEE_RATE,
  DEFAULT_PAYMENT_TERMS_DAYS,
} from './payment-terms';

/** Fictional sample customer — used to detect demo jobs and block outbound e-sign. */
export const FOUNDING_TESTER_SAMPLE_CUSTOMER_EMAIL = 'alex.morgan@example.com';

const SAMPLE_SESSION_KEY = 'iw_sample_draft_active';
const WO_STARTED_SESSION_KEY = 'iw_wo_started';

function toLocalYmd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function addDaysYmd(base: Date, days: number): string {
  const d = new Date(base);
  d.setDate(d.getDate() + days);
  return toLocalYmd(d);
}

export function isFoundingTesterSampleJob(job: Pick<WelderJob, 'customer_email'>): boolean {
  return (
    (job.customer_email ?? '').trim().toLowerCase() === FOUNDING_TESTER_SAMPLE_CUSTOMER_EMAIL
  );
}

export function setSampleDraftSessionActive(active: boolean): void {
  if (typeof sessionStorage === 'undefined') return;
  if (active) {
    sessionStorage.setItem(SAMPLE_SESSION_KEY, '1');
  } else {
    sessionStorage.removeItem(SAMPLE_SESSION_KEY);
  }
}

export function isSampleDraftSessionActive(): boolean {
  if (typeof sessionStorage === 'undefined') return false;
  return sessionStorage.getItem(SAMPLE_SESSION_KEY) === '1';
}

export function clearSampleDraftSession(): void {
  setSampleDraftSessionActive(false);
}

/** Fire `wo_started` at most once per browser tab session. */
export function markWorkOrderStartedSession(): boolean {
  if (typeof sessionStorage === 'undefined') return false;
  if (sessionStorage.getItem(WO_STARTED_SESSION_KEY) === '1') return false;
  sessionStorage.setItem(WO_STARTED_SESSION_KEY, '1');
  return true;
}

export function buildFoundingTesterSampleJob(profile: BusinessProfile | null): WelderJob {
  const today = new Date();
  const contractorName = profile?.business_name?.trim() || 'Ridgeline Mechanical LLC';

  return {
    wo_number: profile?.next_wo_number ?? 1001,
    agreement_date: toLocalYmd(today),
    contractor_name: contractorName,
    contractor_phone: profile?.phone?.trim() || '(555) 010-0198',
    contractor_email: profile?.email?.trim() || 'service@example.com',
    customer_first_name: 'Alex',
    customer_last_name: 'Morgan',
    customer_name: 'Alex Morgan',
    customer_phone: '(555) 010-0199',
    customer_email: FOUNDING_TESTER_SAMPLE_CUSTOMER_EMAIL,
    job_location: '456 Demo Lane, Austin, TX 78701',
    job_site_street: '456 Demo Lane',
    job_site_city: 'Austin',
    job_site_state: 'TX',
    job_site_zip: '78701',
    governing_state: 'TX',
    job_type: 'repair',
    asset_or_item_description: 'Rooftop 3-ton condenser unit (Carrier 24ABC6)',
    requested_work:
      'Replace failed 60A fused disconnect, verify line voltage, and reconnect condenser per manufacturer wiring diagram. Start unit and verify cooling operation.',
    materials_provided_by: 'welder',
    installation_included: true,
    grinding_included: false,
    paint_or_coating_included: false,
    removal_or_disassembly_included: true,
    hidden_damage_possible: true,
    target_start: addDaysYmd(today, 3),
    target_completion_date: addDaysYmd(today, 5),
    price_type: 'fixed',
    price: 1850,
    deposit_amount: 185,
    payment_terms_days: profile?.default_payment_terms_days ?? DEFAULT_PAYMENT_TERMS_DAYS,
    late_fee_rate: profile?.default_late_fee_rate ?? DEFAULT_LATE_FEE_RATE,
    exclusions: getDefaultExclusions(profile?.default_exclusions),
    customer_obligations: getDefaultCustomerObligations(profile?.default_assumptions),
    change_order_required: true,
    workmanship_warranty_days: profile?.default_warranty_period ?? 30,
    negotiation_period: profile?.default_negotiation_period ?? 10,
  };
}

export function isSampleJobForAnalytics(job: WelderJob): boolean {
  return isSampleDraftSessionActive() || isFoundingTesterSampleJob(job);
}
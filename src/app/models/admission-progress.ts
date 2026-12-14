import { AdmissionSummary } from './admission.models';

export const admissionSteps = [
  { key: 'start', label: 'Start', icon: 'description', checkpoint: '' },
  { key: 'personal', label: 'Personal details', icon: 'person', checkpoint: 'personal_info' },
  { key: 'kin', label: 'Next of kin', icon: 'group', checkpoint: 'next_of_kin' },
  { key: 'education', label: 'Education', icon: 'school', checkpoint: 'education' },
  { key: 'sponsor', label: 'Sponsorship', icon: 'account_balance', checkpoint: 'sponsor' },
  { key: 'courses', label: 'Programme choices', icon: 'list_alt', checkpoint: 'course_selection' },
  { key: 'review', label: 'Review & submit', icon: 'fact_check', checkpoint: 'review' },
] as const;

export type AdmissionStep = typeof admissionSteps[number]['key'];

export function draftStep(application: AdmissionSummary): AdmissionStep {
  const saved = application.currentStep ?? application.current_step;
  return admissionSteps.find(step => step.checkpoint === saved)?.key ?? 'personal';
}

export function applicationStatus(application: AdmissionSummary): string {
  return application.status?.trim().toUpperCase() || (application.submittedAt ? 'SUBMITTED' : 'DRAFT');
}

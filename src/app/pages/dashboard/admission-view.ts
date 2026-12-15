import { AdmissionSummary, NectaSubjectResult } from '../../models/admission.models';

export const ADMISSION_STATUSES = ['SUBMITTED', 'APPROVED', 'CONFIRMED', 'REJECTED', 'DRAFT'] as const;

export const ADMISSION_STAGES = [
  { status: 'SUBMITTED', label: 'Awaiting review', icon: 'inbox' },
  { status: 'APPROVED', label: 'Awaiting confirmation', icon: 'pending_actions' },
  { status: 'CONFIRMED', label: 'Confirmed', icon: 'verified' },
  { status: 'REJECTED', label: 'Rejected', icon: 'remove_circle_outline' },
  { status: 'DRAFT', label: 'Drafts', icon: 'edit_note' },
] as const;

export function admissionStatus(admission: AdmissionSummary): string {
  return admission.status?.toUpperCase() || (admission.submittedAt ? 'SUBMITTED' : 'DRAFT');
}

export function applicantName(admission: AdmissionSummary): string {
  const person = admission.personalInfo;
  return [person?.firstname, person?.lastname].filter(Boolean).join(' ') || 'Applicant';
}

export function admissionId(admission: AdmissionSummary): string {
  return String(admission.admissionId ?? admission.id ?? '');
}

export function programmeChoices(admission: AdmissionSummary) {
  return [...(admission.selectedCourses ?? [])]
    .sort((a, b) => (a.priorityOrder ?? 99) - (b.priorityOrder ?? 99));
}

export function parseSubjectResults(value?: string | null): NectaSubjectResult[] {
  if (!value) return [];
  try {
    const data: unknown = JSON.parse(value);
    return Array.isArray(data)
      ? data.filter((item): item is NectaSubjectResult =>
          typeof item?.subject === 'string' && typeof item?.grade === 'string')
      : [];
  } catch {
    return [];
  }
}

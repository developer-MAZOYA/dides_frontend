import { privateApplicationLink } from '../../models/admission-access';
import { DatePipe, TitleCasePipe } from '@angular/common';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, of, switchMap, tap } from 'rxjs';
import { AdmissionSummary } from '../../models/admission.models';
import { AdmissionService } from '../../services/admission.service';
import { AuthService } from '../../services/auth.service';
import { admissionStatus, applicantName, parseSubjectResults, programmeChoices } from './admission-view';

type Decision = 'approve' | 'reject';
type Detail = { label: string; value?: string | number | null };

@Component({
  selector: 'app-admission-review',
  imports: [RouterLink, DatePipe, TitleCasePipe, FormsModule],
  templateUrl: './admission-review.html',
})
export class AdmissionReviewComponent {
  private readonly api = inject(AdmissionService);
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  readonly application = signal<AdmissionSummary | null>(null);
  readonly reference = signal('');
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly resending = signal(false);
  readonly generatingLink = signal(false);
  readonly confirmationLink = signal('');

  createConfirmationLink(): void {
    if (!this.canResend() || this.generatingLink()) return;
    const reference = this.reference();
    this.generatingLink.set(true);
    this.error.set('');
    this.api.confirmationLink(reference).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: response => {
        this.generatingLink.set(false);
        if (this.reference() === reference) this.confirmationLink.set(privateApplicationLink(response.accessToken));
      },
      error: () => {
        this.generatingLink.set(false);
        if (this.reference() === reference) this.error.set('The private confirmation link could not be created.');
      },
    });
  }
  readonly error = signal('');
  downloadAttachment(type: string): void {
    this.api.downloadAttachment(this.reference(), type).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: document => {
        const url = URL.createObjectURL(document);
        const link = window.document.createElement('a');
        link.href = url;
        link.download = type + '.pdf';
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      },
      error: () => this.error.set('Could not download the attachment.'),
    });
  }

  readonly notice = signal('');
  readonly decision = signal<Decision | null>(null);
  readonly reason = signal('');
  readonly name = applicantName;
  readonly state = admissionStatus;
  readonly programmes = programmeChoices;
  readonly subjects = parseSubjectResults;
  readonly canDecide = computed(() => {
    const application = this.application();
    return !!application && admissionStatus(application) === 'SUBMITTED' && this.auth.can('ADMISSION_APPROVE');
  });

  readonly canResend = computed(() => {
    const application = this.application();
    return !!application && admissionStatus(application) === 'APPROVED'
      && this.auth.role() === 'ADMIN' && this.auth.can('ADMISSION_APPROVE');
  });

  resendApprovalEmail(): void {
    if (this.resending() || !this.canResend()) return;
    const reference = this.reference();
    this.resending.set(true);
    this.error.set('');
    this.notice.set('');
    this.api.resendApprovalEmail(reference).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: response => {
        this.resending.set(false);
        if (this.reference() === reference) this.notice.set(response.message);
      },
      error: response => {
        this.resending.set(false);
        if (this.reference() === reference) {
          this.error.set(response.error?.error || response.error?.message || 'The confirmation email could not be sent.');
        }
      },
    });
  }

  readonly sections = computed(() => {
    const application = this.application();
    const person = application?.personalInfo;
    const kin = application?.nextOfKin;
    const sponsor = application?.sponsor;
    return [
      { title: 'Personal information', fields: person && [
        { label: 'First name', value: person.firstname },
        { label: 'Last name', value: person.lastname },
        { label: 'Email', value: person.email },
        { label: 'Mobile number', value: person.mobileNumber },
        { label: 'Date of birth', value: person.dateOfBirth?.slice(0, 10) },
        { label: 'Sex', value: person.sex },
        { label: 'Marital status', value: person.maritalStatus },
        { label: 'Citizenship', value: person.citizenship },
        { label: 'Disability declared', value: this.yesNo(person.disability) },
        { label: 'Home address', value: person.homeAddress },
        { label: 'Contact address', value: person.contactAddress },
      ] },
      { title: 'Next of kin', fields: kin && [
        { label: 'Full name', value: kin.name },
        { label: 'Relationship', value: kin.relationship },
        { label: 'Mobile number', value: kin.mobileNumber },
        { label: 'Residence', value: kin.residence },
      ] },
      { title: 'Sponsorship', empty: application?.hasSponsor === false ? 'No sponsor declared.' : undefined,
        fields: sponsor && [
          { label: 'Sponsor type', value: sponsor.sponsorType },
          { label: 'Full name', value: sponsor.sponsorFullName },
          { label: 'Address', value: sponsor.sponsorPostalAddress },
          { label: 'Mobile number', value: sponsor.sponsorMobileNumber },
          { label: 'Email', value: sponsor.sponsorEmailAddress },
          { label: 'Applicant name', value: sponsor.applicantName },
          { label: 'Institution', value: sponsor.institutionName },
        ] },
    ] satisfies { title: string; empty?: string; fields?: Detail[] | null }[];
  });

  constructor() {
    this.route.paramMap.pipe(
      tap(params => {
        this.reference.set(params.get('id') ?? '');
        this.loading.set(true);
        this.application.set(null);
        this.error.set('');
        this.notice.set('');
        this.confirmationLink.set('');
        this.cancelDecision();
      }),
      switchMap(() => this.api.review(this.reference()).pipe(catchError(() => of(null)))),
      takeUntilDestroyed(),
    ).subscribe(result => {
      this.application.set(result);
      this.loading.set(false);
      if (!result) this.error.set('This application could not be opened. Return to admissions and try again.');
    });
  }

  yesNo(value?: boolean): string {
    return value == null ? '—' : value ? 'Yes' : 'No';
  }

  beginDecision(decision: Decision): void {
    this.decision.set(decision);
    this.reason.set('');
    this.error.set('');
  }

  cancelDecision(): void {
    this.decision.set(null);
    this.reason.set('');
    this.error.set('');
  }

  saveDecision(): void {
    const decision = this.decision();
    const reason = this.reason().trim();
    if (!decision || this.saving() || !this.canDecide()) return;
    if (decision === 'reject' && !reason) {
      this.error.set('Enter a reason for rejecting this application.');
      return;
    }

    this.saving.set(true);
    this.error.set('');
    const request = decision === 'approve'
      ? this.api.approve(this.reference(), reason)
      : this.api.reject(this.reference(), reason);
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: response => {
        const status = decision === 'approve' ? 'APPROVED' : 'REJECTED';
        this.application.update(application => application && { ...application, ...response, status });
        this.saving.set(false);
        this.cancelDecision();
        if (decision === 'approve' && response.approvalEmailSent === false) {
          this.error.set(response.message || 'Application approved. The confirmation email could not be sent.');
        } else {
          this.notice.set(decision === 'approve' ? 'Application approved and confirmation email sent.' : 'Application rejected.');
        }
      },
      error: response => {
        this.saving.set(false);
        this.error.set(response.error?.message || 'The decision could not be saved. Try again.');
      },
    });
  }
}

import { rememberApplicationAccess, savedApplicationAccess } from '../../models/admission-access';
import { Component, computed, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AdmissionService } from '../../services/admission.service';
import { AdmissionSummary } from '../../models/admission.models';

import { MatIconModule } from '@angular/material/icon';
import { admissionSteps, applicationStatus, draftStep } from '../../models/admission-progress';

@Component({
  selector: 'app-portal-status',
  imports: [ReactiveFormsModule, RouterLink, MatIconModule],
  template: `
    @if (found()?.status === 'CONFIRMED') {
      <section class="p-card result" aria-labelledby="next-registration">
        <ol class="confirmation-steps" aria-label="Offer confirmation progress">
          <li>✓ Offer approved</li><li>✓ Offer confirmed</li><li aria-current="step">3. Student registration</li>
        </ol>
        <h1 id="next-registration">Complete your student registration</h1>
        <p>Your offer is confirmed. Sign in to upload your passport photo, check finance clearance and register.</p>
        <a class="work-button" routerLink="/login" [queryParams]="{ returnUrl: '/dashboard/student/registration' }">Sign in to register</a>
      </section>
    } @else {
      <div class="page-head">
        <h1>Check your application</h1>
        <p>Find your saved application, continue a draft or respond to an offer.</p>
      </div>

      <section class="p-card">
        <form [formGroup]="form" (ngSubmit)="search()" class="search-row">
          <label for="status-email">Application email
            <input id="status-email" type="email" autocomplete="email" formControlName="email" placeholder="you@example.com" />
          </label>
          <button class="btn btn-primary" type="submit" [disabled]="loading()">
            {{ loading() ? 'Checking…' : 'Check status' }}
          </button>
        </form>
        @if (error()) {
          <p class="err" role="alert">{{ error() }}</p>
        }
      </section>

      @if (found(); as res) {
        <section class="p-card result">
          <div class="result-head">
            <div>
              <p class="label">Application number</p>
              <h2>{{ res.applicationNumber ?? '—' }}</h2>
              <p class="muted">
                @if (res.personalInfo?.firstname) {
                  {{ res.personalInfo?.firstname }} {{ res.personalInfo?.lastname }} ·
                }
                {{ checkedEmail() }}
              </p>
            </div>
            <span class="badge" [class.done]="status() !== 'DRAFT'">
              {{ statusLabel() }}
            </span>
          </div>

          @if (status() === 'DRAFT') {
            <div class="next-step">
              <div><small>Next step</small><h3>{{ steps[stepIndex()].label }}</h3></div>
              <button class="btn btn-primary" type="button" (click)="continueApplication()">Continue application</button>
            </div>
            <progress [value]="stepIndex()" [max]="steps.length" aria-label="Completed application steps"></progress>
            <ol class="steps">
              @for (step of steps; track step.key; let i = $index) {
                <li [class.done]="i < stepIndex()" [class.current]="i === stepIndex()" [attr.aria-current]="i === stepIndex() ? 'step' : null">
                  <mat-icon>{{ i < stepIndex() ? 'check_circle' : step.icon }}</mat-icon>
                  <span>{{ step.label }}</span>
                  <small>{{ i < stepIndex() ? 'Saved' : i === stepIndex() ? 'Next' : 'Upcoming' }}</small>
                </li>
              }
            </ol>
          } @else if (status() === 'SUBMITTED') {
            <p class="next-step">Your application has been submitted to the admissions office for review.</p>
          } @else if (status() === 'REJECTED') {
            <p class="next-step">{{ res.decisionReason || 'The admissions office did not approve this application.' }}</p>
          } @else if (status() === 'APPROVED') {
            <ol class="confirmation-steps" aria-label="Offer confirmation progress">
              <li>✓ Offer approved</li><li aria-current="step">2. Confirm your offer</li><li>3. Student registration</li>
            </ol>
            @if (offerCode(); as code) {
              <div class="next-step">
                <label class="code-field">Your confirmation code
                  <input #codeField readonly [value]="code" (focus)="codeField.select()">
                </label>
                <div class="work-actions">
                  <button type="button" class="btn btn-outline" (click)="copyCode(codeField)">{{ codeCopied() ? 'Copied' : 'Copy code' }}</button>
                  <button type="button" class="btn btn-outline" (click)="confirmation.controls.code.setValue(code)">Use this code</button>
                </div>
              </div>
            } @else {
              <form class="search-row offer-access" [formGroup]="privateAccess" (ngSubmit)="showCode()">
                <label for="private-offer-link">Private application link
                  <input id="private-offer-link" formControlName="link" type="url" autocomplete="off" placeholder="Paste your private link">
                </label>
                <button type="submit" class="btn btn-primary" [disabled]="loading() || privateAccess.invalid">Show confirmation code</button>
              </form>
              <p class="muted">Use the link you saved when applying. If you don’t have one, ask the admissions office for your private link. You can also enter the six-digit code you received by SMS or email.</p>
            }
            <form class="work-stack" [formGroup]="confirmation" (ngSubmit)="confirm(res)">
              <h3>Confirm admission</h3>
              <div class="work-fields">
                <label>Six-digit confirmation code<input required formControlName="code" autocomplete="one-time-code" inputmode="numeric" maxlength="6"></label>
                <label>New portal password<input type="password" formControlName="password" autocomplete="new-password" minlength="12"></label>
              </div>
              <p class="work-muted">Choose at least 12 characters if this is your first DIDES account. Existing students use their current password.</p>
              <div><button class="work-button" type="submit" [disabled]="loading() || confirmation.invalid">Confirm admission</button></div>
            </form>
          }
        </section>
      }
    }
  `,
  styles: [`
    :host { display: block; max-width: 940px; margin-inline: auto; }
    .search-row { display: flex; gap: .85rem; flex-wrap: wrap; align-items: end; }
    .search-row label { display: grid; flex: 1 1 15rem; gap: .4rem; font-weight: 650; }
    .search-row input {
      width: 100%; box-sizing: border-box; font: inherit; padding: .7rem .85rem;
      border: 1px solid var(--work-line); border-radius: 8px;
    }
    .err { margin: 1rem 0 0; color: var(--danger-text); font-weight: 600; }
    .result { margin-top: 1.25rem; }
    .result-head { display: flex; justify-content: space-between; gap: 1rem; flex-wrap: wrap; align-items: start; }
    .result h2, .result h3 { margin: .2rem 0; color: var(--navy); }
    .label, .muted { margin: 0; color: var(--muted); overflow-wrap: anywhere; }
    .badge { background: var(--sky); color: var(--deep); font-weight: 700; border-radius: 999px; padding: .4rem .8rem; }
    .badge.done { background: var(--blue-fill); color: white; }
    .next-step {
      display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: .75rem;
      border-radius: 12px; background: var(--sky); padding: 1rem; margin: 1.2rem 0 .7rem;
    }
    progress { width: 100%; height: .5rem; accent-color: var(--purple); }
    .steps { list-style: none; padding: 0; margin: .8rem 0 0; display: grid; gap: .25rem; }
    .steps li { display: flex; align-items: center; gap: .7rem; padding: .65rem; color: var(--muted); border-radius: 8px; }
    .steps small { margin-inline-start: auto; }
    .steps .current { background: var(--sky); color: var(--navy); font-weight: 700; }
    .steps .done mat-icon { color: var(--deep); }
    .work-stack { margin-top: 1.25rem; }
    .confirmation-steps { display: flex; flex-wrap: wrap; gap: .5rem; padding: 0; list-style: none; }
    .confirmation-steps li { padding: .4rem .7rem; border-radius: 8px; background: var(--sky); color: var(--navy); }
    .confirmation-steps [aria-current] { background: var(--blue-fill); color: white; }
    .offer-access { margin-top: 1rem; margin-bottom: .65rem; }
    .code-field { display: grid; flex: 1 1 16rem; min-width: 0; gap: .35rem; font-weight: 700; }
    .code-field input { width: 100%; box-sizing: border-box; font-family: monospace; padding: .65rem; border: 1px solid var(--work-line); border-radius: 8px; }
    @media (max-width: 600px) {
      .search-row { display: grid; grid-template-columns: minmax(0, 1fr); align-items: stretch; }
      .search-row label { min-width: 0; }
    }
  `],
})
export class PortalStatusComponent {
  private fb = inject(FormBuilder).nonNullable;
  private api = inject(AdmissionService);
  private router = inject(Router);

  form = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
  });

  confirmation = this.fb.group({
    code: ['', [Validators.required, Validators.pattern(/^[0-9]{6}$/)]],
    password: ['', Validators.minLength(12)],
  });
  loading = signal(false);
  error = signal<string | null>(null);
  found = signal<AdmissionSummary | null>(null);
  checkedEmail = signal('');
  readonly offerCode = signal('');
  readonly codeCopied = signal(false);
  readonly privateAccess = this.fb.group({ link: ['', Validators.required] });

  async copyCode(field: HTMLInputElement): Promise<void> {
    field.focus();
    field.select();
    try {
      await navigator.clipboard.writeText(field.value);
      this.codeCopied.set(true);
    } catch {
      // The selected text can still be copied with the keyboard or native menu.
    }
  }

  showCode(): void {
    if (this.loading() || this.privateAccess.invalid) return;
    const link = this.privateAccess.controls.link.value.trim();
    try {
      const url = new URL(link);
      const token = new URLSearchParams(url.hash.slice(1)).get('offer');
      if (!token || !['https:', 'http:'].includes(url.protocol)) throw new Error('Invalid offer link');
      this.error.set(null);
      this.openPrivateOffer(token);
    } catch {
      this.error.set('Paste the complete private application link, including the part after #.');
    }
  }
  readonly steps = admissionSteps;
  readonly status = computed(() => this.found() ? applicationStatus(this.found()!) : '');
  private readonly statusLabels: Record<string, string> = {
    DRAFT: 'Draft', SUBMITTED: 'Under review', APPROVED: 'Offer available', REJECTED: 'Not approved',
  };
  readonly statusLabel = computed(() => this.statusLabels[this.status()] ?? this.status());
  readonly stepIndex = computed(() => {
    const application = this.found();
    return application ? this.steps.findIndex(step => step.key === draftStep(application)) : 0;
  });

  constructor() {
    const route = inject(ActivatedRoute).snapshot;
    const accessToken = new URLSearchParams(window.location.hash.slice(1)).get('offer');
    if (accessToken) {
      this.openPrivateOffer(accessToken);
      return;
    }
    const email = route.queryParamMap.get('email') ?? history.state?.applicationEmail;
    if (email) {
      this.form.patchValue({ email });
      this.search();
    }
  }

  search() {
    if (this.loading()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.error.set('Enter a valid application email.');
      return;
    }

    const email = this.form.getRawValue().email.trim().toLowerCase();
    this.loading.set(true);
    this.error.set(null);
    this.found.set(null);
    this.confirmation.reset();
    this.offerCode.set('');
    this.codeCopied.set(false);
    this.privateAccess.reset();

    this.api.findByEmail(email).subscribe({
      next: res => {
        this.loading.set(false);
        if (!res) {
          this.error.set('No application was found for that email.');
          return;
        }
        this.checkedEmail.set(email);
        this.found.set(res);
        const id = res.admissionId ?? res.id;
        const token = id !== undefined ? savedApplicationAccess(id) : null;
        if (res.status === 'APPROVED' && token) this.openPrivateOffer(token);
      },
      error: (err: HttpErrorResponse) => {
        this.loading.set(false);
        this.error.set(
          err.status === 404
            ? 'No application was found for that email.'
            : 'Could not check your application. Please try again.',
        );
      },
    });
  }

  private openPrivateOffer(token: string): void {
    this.loading.set(true);
    this.api.confirmationOffer(token).subscribe({
      next: offer => {
        rememberApplicationAccess(offer.admissionId, token);
        this.offerCode.set(offer.confirmationCode ?? '');
        this.codeCopied.set(false);
        this.privateAccess.reset();
        const current = this.found();
        if (offer.email) {
          this.checkedEmail.set(offer.email);
          this.form.patchValue({ email: offer.email });
        }
        this.found.set({ ...current, admissionId: offer.admissionId, currentStep: offer.currentStep,
          applicationNumber: offer.applicationNumber, status: offer.status });
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.error.set('The private application link could not be opened. Check the link or contact the admissions office.');
      },
    });
  }

  confirm(application: AdmissionSummary): void {
    const id = Number(application.admissionId ?? application.id);
    if (!Number.isSafeInteger(id) || id <= 0 || this.confirmation.invalid || this.loading()) return;
    const { code, password } = this.confirmation.getRawValue();
    this.loading.set(true);
    this.error.set(null);
    this.api.confirm(id, code.trim(), password).subscribe({
      next: result => {
        this.confirmation.reset();
        this.offerCode.set('');
        this.found.set(result);
        this.loading.set(false);
      },
      error: err => {
        this.error.set(err.error?.error || err.error?.message || 'Your admission could not be confirmed.');
        this.loading.set(false);
      },
    });
  }

  continueApplication() {
    this.router.navigate(['/portal/apply'], {
      state: { applicationEmail: this.checkedEmail() },
    });
  }

}

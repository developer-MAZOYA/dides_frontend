import { MatIconModule } from '@angular/material/icon';
import { DatePipe, TitleCasePipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AdmissionSummary } from '../../models/admission.models';
import { finalize } from 'rxjs';
import { AuthService } from '../../services/auth.service';
import { AdmissionService } from '../../services/admission.service';
import { ADMISSION_STAGES, ADMISSION_STATUSES, admissionId, admissionStatus, applicantName, programmeChoices } from './admission-view';

@Component({
  selector: 'app-admissions-list',
  imports: [DatePipe, TitleCasePipe, FormsModule, RouterLink, MatIconModule],
  template: `
    <header class="workspace-heading dashboard-banner">
      <div class="dashboard-intro"><mat-icon class="dashboard-emblem" aria-hidden="true">inbox</mat-icon>
        <div><h1>Admissions</h1><p>Find applications, review submitted details and track decisions.</p></div>
      </div>
      <button class="work-button secondary" type="button" (click)="load()" [disabled]="loading()">Refresh</button>
    </header>

    @if (error()) {
      <p class="work-alert" role="alert">{{ error() }}</p>
    }
    @if (resendError()) {
      <p class="work-alert" role="alert">{{ resendError() }}</p>
    }
    @if (resendNotice()) {
      <p class="work-success" role="status">{{ resendNotice() }}</p>
    }
    @if (loading()) {
      <p class="work-panel" role="status">Loading applications…</p>
    } @else if (!error()) {
      <section class="work-metrics admissions-stages" aria-label="Application status">
        <button type="button" class="work-metric" [attr.aria-pressed]="status() === ''" (click)="setStatus('')">
          <span><mat-icon aria-hidden="true">folder_open</mat-icon>All applications</span><strong>{{ rows().length }}</strong>
        </button>
        @for (stage of stages; track stage.status) {
          <button type="button" class="work-metric" [attr.aria-pressed]="status() === stage.status" (click)="setStatus(stage.status)">
            <span><mat-icon aria-hidden="true">{{ stage.icon }}</mat-icon>{{ stage.label }}</span><strong>{{ counts()[stage.status] || 0 }}</strong>
          </button>
        }
      </section>
      <section class="work-panel flush">
        <div class="work-toolbar">
          <label>Search applications
            <input type="search" placeholder="Name, reference, email or programme" [ngModel]="query()" (ngModelChange)="query.set($event); page.set(1)" />
          </label>
          <label>Sort by
            <select [ngModel]="sort()" (ngModelChange)="sort.set($event); page.set(1)">
              <option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="name">Applicant name</option>
            </select>
          </label>
        </div>
        @if (filtered().length) {
          <div class="work-table-wrap">
            <table class="work-table">
              <thead><tr><th scope="col">Applicant</th><th scope="col">Reference</th><th scope="col">First choice</th><th scope="col">Submitted</th><th scope="col">Status</th><th scope="col">Actions</th></tr></thead>
              <tbody>
                @for (application of visible(); track id(application)) {
                  <tr>
                    <th scope="row"><strong>{{ name(application) }}</strong><small>{{ application.personalInfo?.email || '—' }}</small></th>
                    <td>{{ application.applicationNumber || '—' }}</td>
                    <td>{{ programmes(application)[0]?.course?.courseName || '—' }}</td>
                    <td>{{ (application.submittedAt | date:'d MMM y') || '—' }}</td>
                    <td><span class="work-status" [attr.data-status]="state(application)">{{ state(application) | titlecase }}</span></td>
                    <td>
                      <div class="work-actions">
                        <a [routerLink]="['/dashboard/admissions', id(application)]" [attr.aria-label]="'Preview application for ' + name(application)">Preview →</a>
                        @if (canResend(application)) {
                          <button type="button" class="work-button secondary" [disabled]="resendingId() !== null"
                            [attr.aria-label]="'Resend admission email for ' + name(application)" (click)="resend(application)">
                            {{ resendingId() === id(application) ? 'Sending…' : 'Resend email' }}
                          </button>
                        }
                      </div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          <footer class="work-pagination">
            <span>{{ (page() - 1) * pageSize + 1 }}–{{ end() }} of {{ filtered().length }} applications</span>
            <div>
              <button class="work-button secondary" type="button" (click)="page.set(page() - 1)" [disabled]="page() === 1">Previous</button>
              <button class="work-button secondary" type="button" (click)="page.set(page() + 1)" [disabled]="end() >= filtered().length">Next</button>
            </div>
          </footer>
        } @else {
          <div class="work-empty"><h2>No matching applications</h2><p>Try a different search or status.</p>
            <button class="work-button secondary" type="button" (click)="query.set(''); setStatus('')">Clear filters</button>
          </div>
        }
      </section>
    }
  `,
})
export class AdmissionsListComponent implements OnInit {
  private readonly api = inject(AdmissionService);
  private readonly route = inject(ActivatedRoute);
  private readonly auth = inject(AuthService);
  readonly statuses = ADMISSION_STATUSES;
  readonly stages = ADMISSION_STAGES;
  readonly id = admissionId;
  readonly name = applicantName;
  readonly state = admissionStatus;
  readonly programmes = programmeChoices;
  readonly rows = signal<AdmissionSummary[]>([]);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly resendingId = signal<string | null>(null);
  readonly resendNotice = signal('');
  readonly resendError = signal('');
  readonly query = signal(this.route.snapshot.queryParamMap.get('q') ?? '');
  readonly status = signal(this.route.snapshot.queryParamMap.get('status') ?? '');
  readonly sort = signal('newest');
  readonly page = signal(1);
  readonly pageSize = 12;
  readonly counts = computed(() => this.rows().reduce<Record<string, number>>((counts, row) => {
    const status = admissionStatus(row);
    counts[status] = (counts[status] ?? 0) + 1;
    return counts;
  }, {}));
  readonly filtered = computed(() => {
    const query = this.query().trim().toLowerCase();
    const status = this.status();
    const rows = this.rows().filter(row =>
      (!status || admissionStatus(row) === status)
      && (!query || [
        applicantName(row), row.personalInfo?.email, row.applicationNumber,
        ...programmeChoices(row).map(choice => choice.course?.courseName),
      ].some(value => value?.toLowerCase().includes(query))));
    const date = (row: AdmissionSummary) => row.submittedAt || row.createdAt || '';
    return rows.sort((a, b) => {
      if (this.sort() === 'name') return applicantName(a).localeCompare(applicantName(b));
      return this.sort() === 'oldest' ? date(a).localeCompare(date(b)) : date(b).localeCompare(date(a));
    });
  });
  readonly end = computed(() => Math.min(this.page() * this.pageSize, this.filtered().length));
  readonly visible = computed(() => this.filtered().slice((this.page() - 1) * this.pageSize, this.end()));

  ngOnInit(): void {
    if (!this.statuses.some(option => option === this.status())) this.status.set('');
    this.load();
  }

  setStatus(status: string): void {
    this.status.set(status);
    this.page.set(1);
  }

  canResend(application: AdmissionSummary): boolean {
    return admissionStatus(application) === 'APPROVED'
      && this.auth.role() === 'ADMIN' && this.auth.can('ADMISSION_APPROVE');
  }

  resend(application: AdmissionSummary): void {
    const id = admissionId(application);
    if (!id || this.resendingId() !== null || !this.canResend(application)) return;

    this.resendNotice.set('');
    this.resendError.set('');
    this.resendingId.set(id);
    this.api.resendApproval(id, 'email').pipe(finalize(() => this.resendingId.set(null))).subscribe({
      next: () => this.resendNotice.set(`Confirmation email sent for ${application.applicationNumber || applicantName(application)}.`),
      error: response => this.resendError.set(response.error?.message || response.error?.error || 'The confirmation email could not be sent.'),
    });
  }

  load(): void {
    this.loading.set(true);
    this.error.set('');
    this.api.listAll().subscribe({
      next: rows => {
        this.rows.set(rows);
        this.page.set(1);
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Applications could not be loaded. Refresh to try again.');
        this.loading.set(false);
      },
    });
  }
}

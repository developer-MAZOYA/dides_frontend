import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { Registration, RegistrationService } from '../../services/registration.service';

@Component({
  selector: 'app-student-finance',
  imports: [DatePipe, DecimalPipe, MatIconModule, RouterLink],
  template: `
    <header class="workspace-heading dashboard-banner">
      <div class="dashboard-intro">
        <mat-icon class="dashboard-emblem" aria-hidden="true">account_balance_wallet</mat-icon>
        <div><h1>My finances</h1><p>Fees, recorded payments and charges for the current academic year.</p></div>
      </div>
      <button type="button" class="work-button secondary" (click)="load()" [disabled]="loading()">
        <mat-icon aria-hidden="true">refresh</mat-icon> Refresh
      </button>
    </header>
    @if (loading()) {
      <p class="work-panel" role="status">Loading your finance details…</p>
    } @else if (error()) {
      <p class="work-alert" role="alert">{{ error() }}</p>
    }
    @if (record(); as student) {
      <section class="work-panel dashboard-panel" aria-labelledby="fee-heading">
        <div class="work-panel-head">
          <div>
            <h2 id="fee-heading">Fees and payments</h2>
            <p class="work-muted">{{ student.startsOn | date:'yyyy' }}/{{ student.expiresOn | date:'yyyy' }} academic year</p>
          </div>
          <a class="work-button secondary" routerLink="/dashboard/student/registration">Annual registration</a>
        </div>

        @if (student.finance; as finance) {
          <section class="work-metrics" aria-label="Finance summary">
            <div class="work-metric"><span>Total fees and charges</span><strong>TZS {{ finance.amountDue | number:'1.2-2' }}</strong></div>
            <div class="work-metric"><span>Verified payments</span><strong>TZS {{ finance.amountPaid | number:'1.2-2' }}</strong></div>
            <div class="work-metric">
              <span>{{ balance() < 0 ? 'Credit balance' : 'Outstanding balance' }}</span>
              <strong>TZS {{ (balance() < 0 ? -balance() : balance()) | number:'1.2-2' }}</strong>
            </div>
          </section>
          <dl class="detail-grid">
            @if (finance.registrationFee != null) {
              <div><dt>Registration fee</dt><dd>TZS {{ finance.registrationFee | number:'1.2-2' }}</dd></div>
              <div><dt>Tuition fee</dt><dd>TZS {{ finance.tuitionFee | number:'1.2-2' }}</dd></div>
            } @else {
              <div><dt>Combined fees</dt><dd>TZS {{ finance.baseDue | number:'1.2-2' }}</dd></div>
            }
            <div><dt>Payment status</dt><dd>{{ paymentStatus() }}</dd></div>
            <div><dt>Finance reference</dt><dd>{{ finance.reference || '—' }}</dd></div>
          </dl>
        } @else {
          <p class="work-muted">The Finance Office has yet to review your fees for this academic year.</p>
        }
      </section>
      <section class="work-panel flush" aria-labelledby="charge-heading">
        <header class="work-panel-head"><h2 id="charge-heading">Additional charges</h2></header>
        @if (student.charges.length) {
          <div class="work-table-wrap"><table class="work-table">
            <thead><tr><th scope="col">Description</th><th scope="col">Recorded</th><th scope="col">Amount</th><th scope="col">Status</th></tr></thead>
            <tbody>
              @for (charge of student.charges; track charge.id) {
                <tr>
                  <th scope="row">{{ charge.description }}<small>{{ charge.kind === 'FINE' ? 'Fine' : 'Extended academic fee' }}</small></th>
                  <td>{{ charge.recordedAt | date:'d MMM y' }}</td>
                  <td>TZS {{ charge.amount | number:'1.2-2' }}</td>
                  <td>{{ charge.voidedAt ? 'Voided' : 'Active' }}
                    @if (charge.voidedAt && charge.voidReason) { <small>{{ charge.voidReason }}</small> }
                  </td>
                </tr>
              }
            </tbody>
          </table></div>
        } @else {
          <div class="work-panel-head"><p class="work-muted">No additional charges are on file for this academic year.</p></div>
        }
      </section>
    }
  `,
})
export class StudentFinanceComponent {
  private readonly api = inject(RegistrationService);
  private readonly destroyRef = inject(DestroyRef);
  readonly record = signal<Registration | null>(null);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly balance = computed(() => {
    const finance = this.record()?.finance;
    return finance ? (Math.round(finance.amountDue * 100) - Math.round(finance.amountPaid * 100)) / 100 : 0;
  });
  readonly paymentStatus = computed(() => {
    const finance = this.record()?.finance;
    if (!finance) return 'Awaiting finance review';
    if (this.balance() < 0) return 'Credit balance';
    if (this.balance() === 0) return finance.amountDue === 0 ? 'No payment due' : 'Paid';
    return finance.amountPaid > 0 ? 'Partially paid' : 'Unpaid';
  });

  constructor() {
    this.load();
  }

  load(): void {
    if (this.loading()) return;
    this.loading.set(true);
    this.error.set('');
    this.api.mine().pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.loading.set(false)),
    ).subscribe({
      next: record => this.record.set(record),
      error: response => this.error.set(response.status === 404
        ? 'No student finance record is available yet.'
        : 'Your finance details could not be loaded. Try refreshing.'),
    });
  }
}

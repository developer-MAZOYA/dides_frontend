import { MatIconModule } from '@angular/material/icon';
import { StudentReportsService } from '../../services/student-reports.service';
import { AuthService } from '../../services/auth.service';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { DecimalPipe, SlicePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Registration, RegistrationCharge, RegistrationService } from '../../services/registration.service';

@Component({
  selector: 'app-annual-registration',
  imports: [MatIconModule, DecimalPipe, SlicePipe, FormsModule, RouterLink],
  templateUrl: './annual-registration.html',
  styleUrl: './annual-registration.scss',
})
export class AnnualRegistrationComponent {
  private readonly api = inject(RegistrationService);
  private readonly reports = inject(StudentReportsService);
  readonly canClear = inject(AuthService).can('FINANCE_CLEAR');
  readonly financeMode = inject(ActivatedRoute).snapshot.data['finance'] === true;
  readonly busy = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  private readonly destroyRef = inject(DestroyRef);
  readonly photoUrl = signal<string | null>(null);
  readonly record = signal<Registration | null>(null);
  readonly queue = signal<Registration[]>([]);
  readonly totals = computed(() => this.queue().reduce((totals, { finance }) => {
    if (!finance) return totals;
    const assessed = Math.round(finance.amountDue * 100);
    const paid = Math.round(finance.amountPaid * 100);
    totals.assessed += assessed;
    totals.paid += paid;
    totals.outstanding += Math.max(assessed - paid, 0);
    totals.credit += Math.max(paid - assessed, 0);
    return totals;
  }, { assessed: 0, paid: 0, outstanding: 0, credit: 0 }));
  readonly query = signal('');
  readonly programmeFilter = signal('');
  readonly paymentFilter = signal('');
  readonly registrationFilter = signal('');
  readonly paymentStatuses = ['Awaiting finance review', 'Unpaid', 'Partially paid', 'Paid', 'No payment due', 'Credit balance'];
  readonly programmes = computed(() => [...new Set(this.queue().map(row => row.programme))].sort());
  readonly visible = computed(() => {
    const query = this.query().trim().toLowerCase();
    return this.queue().filter(row =>
      (!this.programmeFilter() || row.programme === this.programmeFilter()) &&
      (!this.paymentFilter() || this.paymentStatus(row) === this.paymentFilter()) &&
      (!this.registrationFilter() || row.state === this.registrationFilter()) &&
      [row.name, row.email, row.registrationNumber].some(value => value?.toLowerCase().includes(query)));
  });

  paymentStatus({ finance }: Registration): string {
    if (!finance) return 'Awaiting finance review';
    if (finance.amountPaid > finance.amountDue) return 'Credit balance';
    if (finance.amountDue === 0) return 'No payment due';
    if (finance.amountPaid === finance.amountDue) return 'Paid';
    return finance.amountPaid > 0 ? 'Partially paid' : 'Unpaid';
  }

  clearFilters(): void {
    this.query.set('');
    this.programmeFilter.set('');
    this.paymentFilter.set('');
    this.registrationFilter.set('');
  }
  readonly labels = {
    AWAITING_FINANCE: 'Awaiting finance review',
    BALANCE_DUE: 'Balance due',
    READY: 'Ready to register',
    REGISTERED: 'Registered',
  };
  statementYear: number | null = null;
  registrationFee: number | null = null;
  tuitionFee: number | null = null;
  readonly step = signal(0);
  readonly previousStep = (step: number) => step - 1;
  readonly nextStep = (step: number) => step + 1;
  readonly steps = ['Student account', 'Payment', 'Passport photo', 'Certificate verification', 'Complete registration'];
  readonly progress = computed(() => {
    const row = this.record();
    const registered = row?.state === 'REGISTERED';
    return [!!row, row?.state === 'READY' || registered, !!row?.photoUploaded, !!row?.certificatesVerified, registered];
  });
  readonly completedSteps = computed(() => this.progress().filter(Boolean).length);

  private acceptRegistration(row: Registration): void {
    this.record.set(row);
    const next = this.progress().indexOf(false);
    this.step.set(next === -1 ? this.steps.length - 1 : next);
  }

  hasFeeAmounts(row: Registration): boolean {
    return (this.registrationFee !== null && this.tuitionFee !== null)
      || (this.registrationFee === null && this.tuitionFee === null && !!row.finance && row.finance.registrationFee == null);
  }
  paid: number | null = null;
  reference = '';
  chargeKind: RegistrationCharge['kind'] = 'FINE';
  chargeDescription = '';
  voiding = signal<number | null>(null);
  voidReason = '';
  chargeAmount: number | null = null;

  constructor() {
    this.destroyRef.onDestroy(() => this.clearPhoto());
    this.load();
  }

  load(): void {
    this.error.set('');
    this.busy.set(true);
    if (this.financeMode) {
      this.api.queue().pipe(finalize(() => this.busy.set(false))).subscribe({
        next: rows => this.queue.set(rows),
        error: () => this.error.set('The registration queue could not be loaded.'),
      });
    } else {
      this.api.mine().pipe(finalize(() => this.busy.set(false))).subscribe({
        next: row => { this.acceptRegistration(row); if (row.photoUploaded) this.loadPhoto(); },
        error: err => this.error.set(err.status === 404
          ? 'No student profile is linked to this account. Confirm your admission or contact the college.'
          : 'Your registration status could not be loaded.'),
      });
    }
  }

  select(row: Registration): void {
    this.error.set('');
    this.notice.set('');
    this.record.set(row);
    this.statementYear = Number(row.startsOn.slice(0, 4));
    this.voiding.set(null);
    this.registrationFee = row.finance?.registrationFee ?? null;
    this.tuitionFee = row.finance?.tuitionFee ?? null;
    this.chargeDescription = '';
    this.chargeAmount = null;
    this.paid = row.finance?.amountPaid ?? null;
    this.reference = row.finance?.reference ?? '';
  }

  saveFinance(row: Registration): void {
    if (!this.canClear || this.busy() || !this.hasFeeAmounts(row) || this.paid === null || !this.reference.trim()) return;
    this.error.set('');
    this.notice.set('');
    this.busy.set(true);
    const fees = this.registrationFee !== null && this.tuitionFee !== null
      ? { registrationFee: this.registrationFee, tuitionFee: this.tuitionFee }
      : { amountDue: row.finance?.baseDue };
    this.api.recordFinance(row.id, { ...fees, amountPaid: this.paid, reference: this.reference })
      .pipe(finalize(() => this.busy.set(false))).subscribe({
        next: updated => {
          this.record.set(updated);
          this.queue.update(rows => rows.map(item => item.id === updated.id ? updated : item));
          this.notice.set('Finance review saved.');
        },
        error: err => this.error.set(err.error?.message || 'Finance review could not be saved. Check the amounts and reference.'),
      });
  }

  downloadStatement(row: Registration): void {
    const year = this.statementYear;
    if (!this.canClear || this.busy() || year === null || !Number.isInteger(year)) return;
    this.error.set('');
    this.notice.set('');
    this.busy.set(true);
    this.reports.statement(row.id, year).pipe(finalize(() => this.busy.set(false))).subscribe({
      next: file => {
        this.reports.download(file, `DIDES-financial-statement-${year}.pdf`);
        this.notice.set('Financial statement generated.');
      },
      error: err => this.error.set(err.status === 404
        ? 'No verified finance record was found for this academic year.'
        : 'The financial statement could not be generated.'),
    });
  }

  addCharge(row: Registration): void {
    if (!this.canClear || this.busy() || !this.chargeAmount || !this.chargeDescription.trim()) return;
    this.error.set('');
    this.notice.set('');
    this.busy.set(true);
    this.api.addCharge(row.id, {
      kind: this.chargeKind, description: this.chargeDescription, amount: this.chargeAmount,
    }).pipe(finalize(() => this.busy.set(false))).subscribe({
      next: updated => {
        this.record.set(updated);
        this.queue.update(rows => rows.map(item => item.id === updated.id ? updated : item));
        this.chargeDescription = '';
        this.chargeAmount = null;
        this.notice.set('Charge recorded.');
      },
      error: () => this.error.set('The charge could not be recorded. Check the amount and description.'),
    });
  }

  uploadPhoto(input: HTMLInputElement): void {
    const file = input.files?.[0];
    if (this.busy() || !file) return;
    this.error.set('');
    this.notice.set('');
    if (file.size === 0 || file.size > 12 * 1024 * 1024) {
      this.error.set('Choose a photo up to 12 MB.');
      return;
    }
    this.busy.set(true);
    this.api.uploadPhoto(file).pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.busy.set(false))).subscribe({
      next: row => {
        input.value = '';
        this.record.set(row);
        this.notice.set('Passport photo saved.');
        this.loadPhoto();
      },
      error: err => this.error.set(err.error?.message || 'The photo could not be saved. Choose a supported image up to 12 MB.'),
    });
  }

  startVoid(charge: RegistrationCharge): void {
    this.voiding.set(charge.id);
    this.voidReason = '';
  }

  voidCharge(row: Registration, charge: RegistrationCharge): void {
    if (!this.canClear || this.busy() || !this.voidReason.trim()) return;
    this.error.set('');
    this.notice.set('');
    this.busy.set(true);
    this.api.voidCharge(row.id, charge.id, this.voidReason.trim())
      .pipe(finalize(() => this.busy.set(false))).subscribe({
        next: updated => {
          this.record.set(updated);
          this.queue.update(rows => rows.map(item => item.id === updated.id ? updated : item));
          this.voiding.set(null);
          this.notice.set('Charge voided and balance updated.');
        },
        error: err => this.error.set(err.error?.message || 'The charge could not be voided.'),
      });
  }

  private loadPhoto(): void {
    this.api.photo().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: blob => {
        this.clearPhoto();
        this.photoUrl.set(URL.createObjectURL(blob));
      },
      error: () => this.clearPhoto(),
    });
  }

  private clearPhoto(): void {
    const url = this.photoUrl();
    if (url) URL.revokeObjectURL(url);
    this.photoUrl.set(null);
  }

  complete(): void {
    if (this.busy() || this.record()?.state !== 'READY' || !this.record()?.photoUploaded || !this.record()?.certificatesVerified) return;
    this.error.set('');
    this.busy.set(true);
    this.api.complete().pipe(finalize(() => this.busy.set(false))).subscribe({
      next: row => this.record.set(row),
      error: err => this.error.set(err.error?.message || 'Registration could not be completed. Refresh to check your registration status.'),
    });
  }
}

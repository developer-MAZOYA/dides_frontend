import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AcademicService } from '../../services/academic.service';
import { AcademicDocumentType, StudentReportsService } from '../../services/student-reports.service';

interface ReportStudent {
  id: string | number;
  registrationNumber: string;
  firstname?: string;
  lastname?: string;
  programme?: string;
}

@Component({
  selector: 'app-academic-documents',
  imports: [FormsModule, MatIconModule, RouterLink],
  template: `
    <header class="workspace-heading dashboard-banner">
      <div><h1>Academic documents</h1><p>Generate provisional results and transcripts from finalized grades.</p></div>
      <a class="work-button secondary" routerLink="/dashboard/academic-office">Academic office</a>
    </header>
    @if (error()) { <p class="work-alert" role="alert">{{ error() }}</p> }
    @if (notice()) { <p class="work-success" role="status">{{ notice() }}</p> }
    <div class="work-columns">
      <section class="work-panel flush">
        <div class="work-toolbar">
          <label>Find a student<input type="search" [ngModel]="query()" (ngModelChange)="query.set($event)"
            placeholder="Registration number, name or programme"></label>
        </div>
        <div class="work-table-wrap"><table class="work-table">
          <thead><tr><th scope="col">Student</th><th scope="col">Programme</th></tr></thead>
          <tbody>
            @for (student of matches(); track student.id) {
              <tr><th scope="row">
                <button type="button" class="work-link" [attr.aria-pressed]="selected()?.id === student.id"
                  [disabled]="generating()" (click)="select(student)">{{ name(student) }}</button>
                <small>{{ student.registrationNumber }}</small>
              </th><td>{{ student.programme || '—' }}</td></tr>
            } @empty {
              <tr><td colspan="2">{{ loading() ? 'Loading students…' : 'No matching students.' }}</td></tr>
            }
          </tbody>
        </table></div>
      </section>
      <section class="work-panel">
        <h2>Generate a PDF</h2>
        @if (selected(); as student) {
          <p>{{ name(student) }} · {{ student.registrationNumber }}</p>
          <form class="work-stack" #form="ngForm" (ngSubmit)="generate(student)">
            <div class="work-fields">
              <label>Document<select name="type" [(ngModel)]="type" [disabled]="generating()">
                <option value="ONGOING">Ongoing student provisional results</option>
                <option value="FINALIST">Finalist provisional results</option>
                <option value="TRANSCRIPT">Academic transcript</option>
              </select></label>
              @if (type !== 'TRANSCRIPT') {
                <label>Academic year start (optional)
                  <input type="number" name="year" min="1900" max="2200" step="1" [(ngModel)]="year"
                    (ngModelChange)="semester = null" [disabled]="generating()" placeholder="All years">
                </label>
                @if (year !== null) {
                  <label>Semester<select name="semester" [(ngModel)]="semester" [disabled]="generating()">
                    <option [ngValue]="null">Both semesters</option><option [ngValue]="1">Semester 1</option><option [ngValue]="2">Semester 2</option>
                  </select></label>
                }
              }
            </div>
            <p class="work-muted">{{ type === 'TRANSCRIPT'
              ? 'The transcript includes all finalized results. Certification is handled by the Academic Office.'
              : type === 'FINALIST' ? 'Use this version for a student in the final year whose results are still provisional.'
              : 'Leave the year blank to include all finalized results.' }}</p>
            <div><button type="submit" class="work-button" [disabled]="generating() || form.invalid">
              <mat-icon>picture_as_pdf</mat-icon>{{ generating() ? 'Generating…' : 'Download PDF' }}
            </button></div>
          </form>
        } @else { <p class="work-muted">Select a student by name or permanent registration number.</p> }
      </section>
    </div>
  `,
})
export class AcademicDocumentsComponent {
  private readonly academic = inject(AcademicService);
  private readonly reports = inject(StudentReportsService);

  readonly students = signal<ReportStudent[]>([]);
  readonly loading = signal(true);
  readonly generating = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  readonly selected = signal<ReportStudent | null>(null);
  readonly query = signal('');
  readonly matches = computed(() => {
    const query = this.query().trim().toLowerCase();
    return this.students().filter(student =>
      [this.name(student), student.registrationNumber, student.programme]
        .some(value => value?.toLowerCase().includes(query)));
  });
  type: AcademicDocumentType = 'ONGOING';
  year: number | null = null;
  semester: number | null = null;

  constructor() {
    this.academic.getStudentProfiles().pipe(finalize(() => this.loading.set(false))).subscribe({
      next: students => this.students.set(students.sort((a, b) => this.name(a).localeCompare(this.name(b)))),
      error: () => this.error.set('The student directory could not be loaded.'),
    });
  }

  name(student: ReportStudent): string {
    return [student.firstname, student.lastname].filter(Boolean).join(' ') || student.registrationNumber;
  }

  select(student: ReportStudent): void {
    this.selected.set(student);
    this.notice.set('');
    this.error.set('');
  }

  generate(student: ReportStudent): void {
    if (this.generating()) return;
    const type = this.type;
    const year = type === 'TRANSCRIPT' ? undefined : this.year ?? undefined;
    const semester = year === undefined ? undefined : this.semester ?? undefined;
    this.generating.set(true);
    this.error.set('');
    this.notice.set('');
    this.reports.academic(student.id, type, year, semester)
      .pipe(finalize(() => this.generating.set(false))).subscribe({
        next: file => {
          const label = type === 'TRANSCRIPT' ? 'transcript' : `${type.toLowerCase()}-provisional-results`;
          this.reports.download(file, `DIDES-${student.registrationNumber.replace(/[^a-zA-Z0-9-]/g, '-')}-${label}.pdf`);
          this.notice.set('PDF generated.');
        },
        error: err => this.error.set(err.status === 404
          ? 'There are no finalized results for this student and period.'
          : 'The academic document could not be generated.'),
      });
  }
}

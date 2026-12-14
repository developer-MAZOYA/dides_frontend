import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize, forkJoin } from 'rxjs';
import { StudentDirectoryEntry } from '../../models/academic.models';
import { AcademicService, PendingStudentProfile } from '../../services/academic.service';
import { AdmissionService } from '../../services/admission.service';
import { UsersService } from '../../services/users.services';
import { AuthService } from '../../services/auth.service';
import { AppUser } from '../../models/auth.models';
import { Course } from '../../models/admission.models';

@Component({
  selector: 'app-student-directory',
  imports: [DatePipe, FormsModule],
  template: `
    <header class="workspace-heading">
      <div><h1>Student directory</h1><p>Find enrolled students, their programmes and current study terms.</p></div>
      <div class="work-actions">
        @if (auth.can('STUDENT_CREATE')) {
          <button type="button" class="work-button" (click)="toggleSetup()" [disabled]="changing()">{{ setup() ? 'Close setup' : 'Manage pending profiles' }}</button>
        }
        <button type="button" class="work-button secondary" (click)="load()" [disabled]="loading()">Refresh</button>
      </div>
    </header>
    @if (error()) { <p class="work-alert" role="alert">{{ error() }}</p> }
    @if (notice()) { <p class="work-success" role="status">{{ notice() }}</p> }
    @if (setup()) {
      <section class="work-panel dashboard-panel">
        <h2>Pending student profiles</h2>
        <p class="work-muted">Link a student account to a programme before the student completes annual registration.</p>
        <form class="work-stack" (ngSubmit)="savePending()">
          <div class="work-fields">
            <label>Student account<select name="account" [(ngModel)]="accountId" required [disabled]="changing() || editing() !== null">
              <option value="">Choose account</option>
              @for (account of accounts(); track account.id) {
                <option [value]="account.id">{{ account['email'] }}</option>
              }
            </select></label>
            <label>Programme<select name="course" [(ngModel)]="courseId" required [disabled]="changing()">
              <option value="">Choose programme</option>
              @for (course of courses(); track course.id) { <option [value]="course.id">{{ course.name }}</option> }
            </select></label>
          </div>
          <div class="work-actions">
            <button type="submit" class="work-button" [disabled]="changing() || !accountId || !courseId">{{ editing() ? 'Update programme' : 'Create pending profile' }}</button>
            @if (editing()) { <button type="button" class="work-button secondary" (click)="resetPending()" [disabled]="changing()">Cancel edit</button> }
          </div>
        </form>
        <div class="work-rows">
          @for (row of pending(); track row.id) {
            <div><span>{{ row.firstname }} {{ row.lastname }}<small>{{ row.programme }}</small></span>
              <div class="work-actions">
                <button class="work-button secondary" type="button" (click)="editPending(row)" [disabled]="changing()">Edit</button>
                @if (auth.can('STUDENT_DELETE')) {
                  <button class="work-button secondary" type="button" (click)="removePending(row)" [disabled]="changing()">Delete pending profile</button>
                }
              </div>
            </div>
          } @empty { @if (!changing()) { <p class="work-muted">No pending student profiles.</p> } }
        </div>
      </section>
    }
    <section class="work-panel flush">
      <div class="work-toolbar">
        <label>Search students<input type="search" placeholder="Name or registration number" [ngModel]="query()" (ngModelChange)="query.set($event); page.set(1)"></label>
        <label>Programme<select [ngModel]="programme()" (ngModelChange)="programme.set($event); page.set(1)">
          <option value="">All programmes</option>
          @for (name of programmes(); track name) { <option [value]="name">{{ name }}</option> }
        </select></label>
        <label>Year of study<select [ngModel]="year()" (ngModelChange)="year.set($event); page.set(1)">
          <option value="">All years</option>
          @for (option of years(); track option) { <option [value]="option">Year {{ option }}</option> }
        </select></label>
      </div>
      <div class="work-table-wrap"><table class="work-table">
        <thead><tr><th scope="col">Student</th><th scope="col">Registration</th><th scope="col">Programme</th><th scope="col">Study term</th><th scope="col">Enrolled</th></tr></thead>
        <tbody>
          @for (student of visible(); track student.registrationNumber) {
            <tr><th scope="row">{{ student.firstname }} {{ student.lastname }}</th>
              <td>{{ student.registrationNumber }}</td><td>{{ student.programme }}</td>
              <td>Year {{ student.yearOfStudy }} · Semester {{ student.semester }}</td><td>{{ (student.enrolledAt | date:'d MMM y') || '—' }}</td></tr>
          } @empty { <tr><td colspan="5">{{ loading() ? 'Loading student records…' : 'No students match these filters.' }}</td></tr> }
        </tbody>
      </table></div>
      @if (filtered().length) {
        <div class="work-pagination"><span>{{ (page() - 1) * 15 + 1 }}–{{ end() }} of {{ filtered().length }} students</span>
          <div>
            <button type="button" class="work-button secondary" (click)="page.set(page() - 1)" [disabled]="page() <= 1">Previous</button>
            <button type="button" class="work-button secondary" (click)="page.set(page() + 1)" [disabled]="end() >= filtered().length">Next</button>
          </div>
        </div>
      }
    </section>
  `,
})
export class StudentDirectoryComponent {
  private readonly api = inject(AcademicService);
  private readonly courseApi = inject(AdmissionService);
  private readonly usersApi = inject(UsersService);
  readonly auth = inject(AuthService);
  readonly setup = signal(false);
  readonly changing = signal(false);
  readonly editing = signal<PendingStudentProfile | null>(null);
  readonly pending = signal<PendingStudentProfile[]>([]);
  readonly accounts = signal<AppUser[]>([]);
  readonly courses = signal<Course[]>([]);
  readonly notice = signal('');
  accountId = '';
  courseId = '';

  readonly records = signal<StudentDirectoryEntry[]>([]);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly query = signal('');
  readonly programme = signal('');
  readonly year = signal('');
  readonly page = signal(1);
  readonly programmes = computed(() => [...new Set(this.records().map(item => item.programme))].sort());
  readonly years = computed(() => [...new Set(this.records().map(item => item.yearOfStudy))].sort((a, b) => a - b));
  readonly filtered = computed(() => {
    const query = this.query().trim().toLowerCase();
    return this.records().filter(item => (!this.programme() || item.programme === this.programme())
      && (!this.year() || String(item.yearOfStudy) === this.year())
      && (!query || [item.registrationNumber, [item.firstname, item.lastname].filter(Boolean).join(' ')]
        .some(value => value.toLowerCase().includes(query))));
  });
  readonly end = computed(() => Math.min(this.page() * 15, this.filtered().length));
  readonly visible = computed(() => this.filtered().slice((this.page() - 1) * 15, this.end()));

  constructor() {
    this.load();
  }

  toggleSetup(): void {
    this.setup.update(show => !show);
    this.resetPending();
    if (this.setup()) {
      this.changing.set(true);
      this.error.set('');
      forkJoin({ pending: this.api.getPendingProfiles(), accounts: this.usersApi.list(), courses: this.courseApi.getCourses(true) })
        .pipe(finalize(() => this.changing.set(false))).subscribe({
          next: data => {
            this.pending.set(data.pending);
            this.accounts.set(data.accounts.filter(account => account['role'] === 'STUDENT'));
            this.courses.set(data.courses);
          },
          error: () => this.error.set('Student profile setup could not be loaded.'),
        });
    }
  }

  editPending(row: PendingStudentProfile): void {
    this.editing.set(row);
    this.accountId = String(row.userId);
    this.courseId = String(row.courseId);
  }

  resetPending(): void {
    this.editing.set(null);
    this.accountId = '';
    this.courseId = '';
  }

  savePending(): void {
    if (this.changing() || !this.accountId || !this.courseId) return;
    const row = this.editing();
    const request = row ? this.api.updatePendingProfile(row.id, this.courseId)
      : this.api.createStudentProfile(this.accountId, this.courseId);
    this.changing.set(true);
    this.error.set('');
    this.notice.set('');
    request.pipe(finalize(() => this.changing.set(false))).subscribe({
      next: result => {
        this.pending.update(rows => row ? rows.map(item => item.id === result.id ? result : item) : [...rows, result]);
        this.notice.set(row ? 'Programme updated.' : 'Pending student profile created.');
        this.resetPending();
      },
      error: err => this.error.set(err.error?.error || 'The student profile could not be saved.'),
    });
  }

  removePending(row: PendingStudentProfile): void {
    if (this.changing() || !this.auth.can('STUDENT_DELETE') || !confirm('Permanently delete this pending profile? The user account will be retained.')) return;
    this.changing.set(true);
    this.error.set('');
    this.notice.set('');
    this.api.deletePendingProfile(row.id).pipe(finalize(() => this.changing.set(false))).subscribe({
      next: () => {
        this.pending.update(rows => rows.filter(item => item.id !== row.id));
        this.resetPending();
        this.notice.set('Pending profile deleted.');
      },
      error: err => this.error.set(err.error?.error || 'The pending profile could not be deleted.'),
    });
  }

  load(): void {
    this.loading.set(true);
    this.error.set('');
    this.api.getStudentDirectory().pipe(finalize(() => this.loading.set(false))).subscribe({
      next: students => {
        this.records.set(students.sort((a, b) => a.registrationNumber.localeCompare(b.registrationNumber)));
        this.page.set(1);
      },
      error: () => this.error.set('Student records could not be loaded.'),
    });
  }
}

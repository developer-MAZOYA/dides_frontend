import { MatIconModule } from '@angular/material/icon';
import { DatePipe, TitleCasePipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Course, AdmissionSummary } from '../../models/admission.models';
import { AppUser, ROLE_OPTIONS } from '../../models/auth.models';
import { AcademicService } from '../../services/academic.service';
import { AdmissionService } from '../../services/admission.service';
import { AuthService } from '../../services/auth.service';
import { dashboardRoleLabel } from '../../services/session.store';
import { UsersService } from '../../services/users.services';
import { ADMISSION_STAGES, ADMISSION_STATUSES, admissionId, admissionStatus, applicantName, programmeChoices } from './admission-view';

const descriptions: Record<string, string> = {
  ADMIN: 'Manage academic setup, user accounts and the admissions pipeline.',
  DIRECTOR: 'Track admissions decisions, confirmations and programme demand.',
  ADMISSIONUSER: 'Find applications, check records and monitor progress through admissions.',
  STAFF: 'Browse programmes and confirm the subjects attached to each course.',
};

@Component({
  selector: 'app-operations-dashboard',
  imports: [FormsModule, MatIconModule, RouterLink, DatePipe, TitleCasePipe],
  templateUrl: './operations-dashboard.html',
})
export class OperationsDashboardComponent implements OnInit {
  private readonly api = inject(AdmissionService);
  private readonly usersApi = inject(UsersService);
  private readonly academics = inject(AcademicService);
  readonly auth = inject(AuthService);
  readonly role = this.auth.role;
  readonly title = computed(() => dashboardRoleLabel(this.role()));
  readonly description = computed(() => descriptions[this.role()]);
  readonly canReadApplications = computed(() => this.role() !== 'STAFF' && this.auth.can('ADMISSION_READ'));
  readonly canReadUsers = computed(() => this.auth.can('USER_READ'));
  readonly applications = signal<AdmissionSummary[] | null>(null);
  readonly users = signal<AppUser[] | null>(null);
  readonly courses = signal<Course[] | null>(null);
  readonly enrolled = signal<number | null>(null);
  readonly failures = signal<string[]>([]);
  readonly statuses = ADMISSION_STATUSES;
  readonly name = applicantName;
  readonly id = admissionId;
  readonly state = admissionStatus;
  readonly counts = computed(() => Object.fromEntries(ADMISSION_STATUSES.map(status =>
    [status, (this.applications() ?? []).filter(row => admissionStatus(row) === status).length])));
  readonly recent = computed(() => [...(this.applications() ?? [])]
    .filter(row => admissionStatus(row) !== 'DRAFT')
    .sort((a, b) => (b.submittedAt ?? '').localeCompare(a.submittedAt ?? ''))
    .slice(0, 5));
  readonly queueStatus = signal<string>('SUBMITTED');
  readonly queueQuery = signal('');
  readonly queue = computed(() => {
    const search = this.queueQuery().trim().toLowerCase();
    return (this.applications() ?? []).filter(application =>
      (!this.queueStatus() || admissionStatus(application) === this.queueStatus())
      && (!search || [applicantName(application), application.applicationNumber, application.personalInfo?.email,
        programmeChoices(application)[0]?.course?.courseName].some(value => value?.toLowerCase().includes(search))))
      .sort((a, b) => (b.submittedAt ?? '').localeCompare(a.submittedAt ?? ''));
  });
  readonly programmes = programmeChoices;
  readonly admissionStages = ADMISSION_STAGES;
  readonly demand = computed(() => {
    const names = new Map<string, number>();
    for (const application of this.applications() ?? []) {
      if (!application.submittedAt && admissionStatus(application) === 'DRAFT') continue;
      const name = programmeChoices(application)[0]?.course?.courseName;
      if (name) names.set(name, (names.get(name) ?? 0) + 1);
    }
    return [...names].sort((a, b) => b[1] - a[1]).slice(0, 6);
  });
  readonly courseGroups = computed(() => {
    const groups = new Map<string, number>();
    for (const course of this.courses() ?? []) {
      const type = course.type || 'Other';
      groups.set(type, (groups.get(type) ?? 0) + 1);
    }
    return [...groups].sort((a, b) => b[1] - a[1]);
  });
  readonly userGroups = computed(() => {
    const labels = ROLE_OPTIONS;
    return labels.map(role => ({ label: dashboardRoleLabel(role), count: (this.users() ?? []).filter(user => user['role'] === role).length }));
  });

  ngOnInit(): void {
    this.refresh();
  }

  refresh(): void {
    this.failures.set([]);
    const fail = (name: string) => this.failures.update(errors => [...errors, name]);
    if (this.canReadApplications()) {
      this.api.listAll().subscribe({ next: data => this.applications.set(data), error: () => fail('admissions') });
    }
    if (this.role() === 'ADMISSIONUSER') return;
    if (this.canReadUsers()) {
      this.usersApi.list().subscribe({ next: data => this.users.set(data), error: () => fail('user accounts') });
    }
    if (this.auth.can('STUDENT_READ')) {
      this.academics.getStudentDirectory().subscribe({
        next: data => this.enrolled.set(data.length),
        error: () => fail('enrolled students'),
      });
    }
    if (this.auth.can('COURSE_READ')) {
      this.api.getCourses().subscribe({ next: data => this.courses.set(data), error: () => fail('programmes') });
    }
  }

  exportAdmissions(): void {
    if (!this.auth.can('REPORT_EXPORT') || !this.applications()) return;
    const rows: (string | number)[][] = [
      ['Measure', 'Category', 'Count'],
      ...ADMISSION_STATUSES.map(status => ['Applications by status', status, this.counts()[status]]),
      ...this.demand().map(([name, count]) => ['First-choice programme demand (top six)', name, count]),
    ];
    const csv = rows.map(row => row.map(value => {
      const text = String(value);
      const safe = /^[=+@-]/.test(text.trim()) ? "'" + text : text;
      return '"' + safe.replaceAll('"', '""') + '"';
    }).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'dides-admissions-summary.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

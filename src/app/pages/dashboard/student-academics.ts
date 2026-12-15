import { MatIconModule } from '@angular/material/icon';
import { toSignal, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { DatePipe, DecimalPipe, TitleCasePipe } from '@angular/common';
import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AcademicResult, AcademicStanding, AcademicSubject, StudentAssessment } from '../../models/academic.models';
import { AcademicService } from '../../services/academic.service';

@Component({
  selector: 'app-student-academics',
  imports: [DecimalPipe, FormsModule, RouterLink, MatIconModule, DatePipe, TitleCasePipe],
  templateUrl: './student-academics.html',
  styleUrl: './student-academics.scss',
})
export class StudentAcademicsComponent {
  private readonly api = inject(AcademicService);
  readonly results = signal<AcademicResult[]>([]);
  readonly standing = signal<AcademicStanding | null>(null);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly gpaYear = signal('');
  readonly gpaSemester = signal('');
  readonly calculating = signal(false);
  readonly gpa = signal<{ subjects: number; credits: number; qualityPoints: number; gpa: number | null } | null>(null);

  calculateGpa(): void {
    if (this.calculating()) return;
    this.gpa.set(null);
    this.error.set('');
    this.calculating.set(true);
    this.api.getGpaSummary(this.gpaYear(), this.gpaSemester()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: summary => { this.gpa.set(summary); this.calculating.set(false); },
      error: () => { this.error.set('The GPA could not be calculated.'); this.calculating.set(false); },
    });
  }

  readonly query = signal('');
  readonly year = signal('');
  readonly semester = signal('');
  readonly years = computed(() => [...new Set(this.results().map(result => result.academicYear))].sort((a, b) => b - a));
  private readonly destroyRef = inject(DestroyRef);
  readonly view = toSignal(inject(ActivatedRoute).queryParamMap.pipe(map(params => {
    const view = params.get('view');
    return view === 'subjects' || view === 'assessments' ? view : 'results';
  })), { initialValue: 'results' });
  readonly tabs = [
    { key: 'subjects', title: 'My subjects', icon: 'menu_book' },
    { key: 'assessments', title: 'My assessments', icon: 'assignment' },
    { key: 'results', title: 'My results', icon: 'grading' },
  ] as const;
  readonly subjects = signal<AcademicSubject[]>([]);
  readonly assessments = signal<StudentAssessment[]>([]);
  readonly assessmentError = signal('');
  readonly subjectError = signal('');
  readonly assessmentsLoading = signal(true);
  readonly catalogueLoading = signal(true);
  private matches(name: string, code: string, year: number | null, semester: number): boolean {
    const query = this.query().trim().toLowerCase();
    return (!this.year() || String(year) === this.year())
      && (!this.semester() || String(semester) === this.semester())
      && (!query || [name, code].some(value => value?.toLowerCase().includes(query)));
  }

  readonly resultGroups = computed(() => groupTerms(this.results().filter(this.matchesRow)));
  readonly yearGrades = computed(() => {
    const summaries = new Map<number, { credits: number; points: number }>();
    for (const result of this.results()) {
      if (result.credits <= 0) continue;
      const summary = summaries.get(result.academicYear) ?? { credits: 0, points: 0 };
      summary.credits += result.credits;
      summary.points += result.gradePoint * result.credits;
      summaries.set(result.academicYear, summary);
    }
    return summaries;
  });
  readonly assessmentGroups = computed(() => {
    const subjects = new Map<string, CourseworkSubject>();
    for (const item of this.assessments().filter(this.matchesRow)) {
      const key = [item.academicYear, item.semester, item.subjectId].join(':');
      const row = subjects.get(key);
      if (row) row.marks.push(item);
      else subjects.set(key, { ...item, marks: [item] });
    }
    return groupTerms([...subjects.values()]);
  });
  readonly subjectGroups = computed(() => {
    const rows = new Map<string, RecordedSubject>();
    for (const item of [...this.assessments(), ...this.results()]) {
      const key = [item.academicYear, item.semester, item.subjectId].join(':');
      rows.set(key, { ...item, key, status: 'grade' in item ? 'Result available' : 'Coursework recorded' });
    }
    const academicYear = this.standing()?.academicYear ?? null;
    for (const item of this.subjects()) {
      const key = [academicYear, item.semester, item.id].join(':');
      if (!rows.has(key)) {
        rows.set(key, { key, subjectName: item.name, subjectCode: item.code, credits: item.credits,
          yearOfStudy: item.yearOfStudy, semester: item.semester, academicYear, status: item.semester === this.standing()?.semester ? 'Current subject' : 'Programme subject' });
      }
    }
    return groupTerms([...rows.values()].filter(this.matchesRow));
  });
  readonly availableYears = computed(() => [...new Set([
    ...this.years(), ...this.assessments().flatMap(item => item.academicYear === null ? [] : [item.academicYear]),
    ...(this.standing()?.academicYear ? [this.standing()!.academicYear!] : []),
  ])].sort((a, b) => b - a));
  private readonly matchesRow = (row: RecordedPeriod & { subjectName: string; subjectCode: string }) =>
    this.matches(row.subjectName, row.subjectCode, row.academicYear, row.semester);

  outcome(status?: string): string {
    return status?.replaceAll('_', ' ').toLowerCase() || '—';
  }

  gradeTone(status?: string): string {
    if (status === 'PASSED' || status === 'SUPPLEMENTARY_PASSED') return 'CONFIRMED';
    if (status === 'CARRY_OVER') return 'REJECTED';
    return 'SUBMITTED';
  }

  constructor() {
    this.api.getMyHistory().pipe(takeUntilDestroyed()).subscribe({
      next: results => { this.results.set(results); this.loading.set(false); },
      error: () => { this.error.set('The academic record could not be loaded.'); this.loading.set(false); },
    });
    this.api.getMyGpa().pipe(takeUntilDestroyed()).subscribe({ next: standing => this.standing.set(standing) });
    this.api.getMySubjects(true).pipe(takeUntilDestroyed()).subscribe({
      next: rows => { this.subjects.set(rows); this.catalogueLoading.set(false); },
      error: () => { this.subjectError.set('Programme subjects could not be loaded.'); this.catalogueLoading.set(false); },
    });
    this.api.getMyAssessments().pipe(takeUntilDestroyed()).subscribe({
      next: rows => { this.assessments.set(rows); this.assessmentsLoading.set(false); },
      error: () => { this.assessmentError.set('Coursework marks could not be loaded.'); this.assessmentsLoading.set(false); },
    });
  }
}

interface RecordedPeriod {
  academicYear: number | null;
  yearOfStudy: number;
  semester: number;
  credits: number;
}
interface RecordedSubject extends RecordedPeriod {
  key: string;
  subjectName: string;
  subjectCode: string;
  status: string;
}
interface CourseworkSubject extends StudentAssessment {
  marks: StudentAssessment[];
}

function groupTerms<T extends RecordedPeriod>(rows: T[]) {
  const years = new Map<number | null, { year: number | null; credits: number; terms: Map<number, { semester: number; yearOfStudy: number; credits: number; rows: T[] }> }>();
  for (const row of rows) {
    const year = years.get(row.academicYear) ?? { year: row.academicYear, credits: 0, terms: new Map() };
    years.set(row.academicYear, year);
    const term = year.terms.get(row.semester) ?? { semester: row.semester, yearOfStudy: row.yearOfStudy, credits: 0, rows: [] };
    year.terms.set(row.semester, term);
    term.rows.push(row);
    term.credits += row.credits;
    year.credits += row.credits;
  }
  return [...years.values()].sort((a, b) => (b.year ?? 0) - (a.year ?? 0)).map(group => ({
    ...group, terms: [...group.terms.values()].sort((a, b) => b.semester - a.semester),
  }));
}

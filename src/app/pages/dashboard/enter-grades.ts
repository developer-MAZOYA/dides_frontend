import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AcademicSubject, ProgressionResult } from '../../models/academic.models';
import { AcademicService } from '../../services/academic.service';

interface GradingStudent {
  id: number | string;
  courseId: number | string;
  registrationNumber: string;
  currentSemester: number;
}

interface GradingAssessment {
  id: number | string;
  name: string;
  maxScore: number;
  dateGiven?: string;
}

@Component({
  selector: 'app-enter-grades',
  imports: [FormsModule, RouterLink, DecimalPipe],
  templateUrl: './enter-grades.html',
})
export class EnterGradesComponent {
  private readonly api = inject(AcademicService);
  readonly programme = inject(ActivatedRoute).snapshot.queryParamMap.get('programme');
  readonly registrationQuery = signal('');
  readonly students = signal<GradingStudent[]>([]);
  readonly matchingStudents = computed(() => {
    const query = this.registrationQuery().trim().toLowerCase();
    return this.students().filter(student => (!this.programme || String(student.courseId) === this.programme)
      && (String(student.id) === this.studentId() || student.registrationNumber.toLowerCase().includes(query)));
  });
  readonly subjects = signal<AcademicSubject[]>([]);
  readonly assessments = signal<GradingAssessment[]>([]);
  readonly studentId = signal('');
  readonly subjectId = signal('');
  readonly assessmentId = signal('');
  readonly selectedAssessment = computed(() => this.assessments().find(item => String(item.id) === this.assessmentId()));
  readonly result = signal<ProgressionResult | null>(null);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  score: number | null = null;
  supplementaryMark: number | null = null;
  year: number | null = null;
  semester = 1;

  constructor() {
    this.api.getGradingYear().subscribe({
      next: year => this.year = year,
      error: () => this.error.set('The current academic year could not be loaded.'),
    });
    this.api.getStudentProfiles().subscribe({
      next: students => this.students.set(students.sort((a, b) => a.registrationNumber.localeCompare(b.registrationNumber))),
      error: () => this.error.set('Student registrations could not be loaded.'),
    });
  }

  selectStudent(id: string): void {
    this.studentId.set(id);
    this.subjectId.set('');
    this.assessmentId.set('');
    this.subjects.set([]);
    this.assessments.set([]);
    this.score = null;
    this.result.set(null);
    this.notice.set('');
    this.error.set('');
    const student = this.students().find(item => String(item.id) === id);
    if (!student) return;
    this.semester = student.currentSemester || 1;
    this.api.getSubjectsByCourse(student.courseId).subscribe({
      next: subjects => { if (this.studentId() === id) this.subjects.set(subjects); },
      error: () => { if (this.studentId() === id) this.error.set('The student’s programme subjects could not be loaded.'); },
    });
  }

  selectSubject(id: string): void {
    this.subjectId.set(id);
    this.assessmentId.set('');
    this.assessments.set([]);
    this.score = null;
    this.result.set(null);
    this.notice.set('');
    this.error.set('');
    if (!id) return;
    this.semester = this.subjects().find(subject => String(subject.id) === id)?.semester || this.semester;
    this.api.getAssessmentsBySubject(id).subscribe({
      next: assessments => { if (this.subjectId() === id) this.assessments.set(assessments); },
      error: () => { if (this.subjectId() === id) this.error.set('The subject assessments could not be loaded.'); },
    });
  }

  selectAssessment(id: string): void {
    this.assessmentId.set(id);
    this.score = null;
    this.notice.set('');
    this.error.set('');
    if (!id || !this.studentId()) return;
    this.busy.set(true);
    this.api.getAssessmentScore(id, this.studentId())
      .pipe(finalize(() => this.busy.set(false))).subscribe({
        next: result => { this.score = result.score ?? null; },
        error: () => this.error.set('The saved score could not be loaded. Select the assessment again to retry.'),
      });
  }

  saveScore(): void {
    const assessment = this.selectedAssessment();
    if (!assessment || this.busy() || this.score == null) return;
    if (this.score < 0 || this.score > assessment.maxScore) {
      this.error.set('Enter a score within the assessment’s allowed range.');
      return;
    }
    this.begin();
    this.api.submitAssessmentResult({
      student: { id: this.studentId() },
      assessment: { id: assessment.id },
      scoreObtained: this.score,
    }).pipe(finalize(() => this.busy.set(false))).subscribe({
      next: () => this.notice.set('Assessment score saved.'),
      error: response => this.error.set(response.error?.error || response.error?.message || 'The score could not be saved.'),
    });
  }

  finalizeGrade(): void {
    if (this.busy() || !this.studentId() || !this.subjectId() || !this.year) return;
    this.begin();
    this.result.set(null);
    this.api.calculateFinalGrade(this.subjectId(), this.studentId(), this.year, this.semester)
      .pipe(finalize(() => this.busy.set(false))).subscribe({
        next: result => {
          if (!result) {
            this.error.set('No assessment scores were found for this subject and term.');
            return;
          }
          this.result.set(result);
          this.notice.set('Final subject grade saved.');
        },
        error: response => this.error.set(response.error?.error || response.error?.message || 'The grade could not be calculated.'),
      });
  }

  loadFinalResult(): void {
    if (this.busy() || !this.studentId() || !this.subjectId() || !this.year) return;
    this.begin();
    this.result.set(null);
    this.api.getSubjectResult(this.subjectId(), this.studentId(), this.year, this.semester)
      .pipe(finalize(() => this.busy.set(false))).subscribe({
        next: result => { this.result.set(result); if (!result) this.notice.set('No finalized result for this term.'); },
        error: () => this.error.set('The finalized result could not be loaded.'),
      });
  }

  saveSupplementary(): void {
    const percentage = this.supplementaryMark;
    if (this.busy() || !this.year || percentage === null || percentage < 0 || percentage > 100
      || this.result()?.progressionStatus !== 'SUPPLEMENTARY_REQUIRED') return;
    this.begin();
    this.api.supplementary(this.subjectId(), this.studentId(), this.year, this.semester, percentage)
      .pipe(finalize(() => this.busy.set(false))).subscribe({
        next: result => { this.result.set(result); this.supplementaryMark = null; this.notice.set('Supplementary result recorded.'); },
        error: () => this.error.set('The supplementary result could not be saved. Check that the semester is open.'),
      });
  }

  private begin(): void {
    this.busy.set(true);
    this.error.set('');
    this.notice.set('');
  }
}

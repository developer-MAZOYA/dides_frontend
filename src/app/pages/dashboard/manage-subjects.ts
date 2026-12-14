import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AcademicSubject } from '../../models/academic.models';
import { Course } from '../../models/admission.models';
import { AcademicService } from '../../services/academic.service';
import { AuthService } from '../../services/auth.service';
import { AdmissionService } from '../../services/admission.service';

const defaultSubject = { name: '', code: '', credits: 3, yearOfStudy: 1, semester: 1 };
interface AssessmentRow {
  id: number | string;
  name: string;
  type: string;
  maxScore: number;
  weight: number;
  dateGiven?: string;
}

const defaultAssessment = { name: '', type: 'TEST', maxScore: 100, weight: 25, dateGiven: '' };

@Component({
  selector: 'app-manage-subjects',
  imports: [FormsModule, RouterLink],
  templateUrl: './manage-subjects.html',
})
export class ManageSubjectsComponent {
  private readonly academic = inject(AcademicService);
  private readonly coursesApi = inject(AdmissionService);
  private readonly route = inject(ActivatedRoute);
  readonly auth = inject(AuthService);
  readonly courses = signal<Course[]>([]);
  readonly subjects = signal<AcademicSubject[]>([]);
  readonly programmeId = signal('');
  readonly selectedSubject = signal<AcademicSubject | null>(null);
  readonly assessments = signal<AssessmentRow[]>([]);
  readonly error = signal('');
  readonly notice = signal('');
  readonly saving = signal(false);
  readonly loading = signal(false);
  editingSubject: AcademicSubject | null = null;
  editingAssessment: AssessmentRow | null = null;
  newSubject = { ...defaultSubject };
  newAssessment = { ...defaultAssessment };

  constructor() {
    this.coursesApi.getCourses(true).subscribe({
      next: courses => {
        this.courses.set(courses.sort((a, b) => a.name.localeCompare(b.name)));
        const selected = this.route.snapshot.queryParamMap.get('programme');
        if (selected && courses.some(course => course.id === selected)) this.selectProgramme(selected);
      },
      error: () => this.error.set('Programmes could not be loaded.'),
    });
  }

  selectProgramme(id: string): void {
    this.resetSubject();
    this.resetAssessment();
    this.programmeId.set(id);
    this.selectedSubject.set(null);
    this.subjects.set([]);
    this.assessments.set([]);
    this.error.set('');
    if (!id) return;
    this.loading.set(true);
    this.academic.getSubjectsByCourse(id).subscribe({
      next: subjects => {
        if (id !== this.programmeId()) return;
        this.subjects.set(subjects);
        this.loading.set(false);
      },
      error: () => { if (id === this.programmeId()) { this.error.set('Subjects could not be loaded.'); this.loading.set(false); } },
    });
  }

  selectSubject(subject: AcademicSubject): void {
    this.resetAssessment();
    this.selectedSubject.set(subject);
    this.assessments.set([]);
    this.academic.getAssessmentsBySubject(subject.id).subscribe({
      next: assessments => {
        if (subject.id === this.selectedSubject()?.id) this.assessments.set(assessments);
      },
      error: () => this.error.set('Assessments could not be loaded.'),
    });
  }

  editSubject(subject: AcademicSubject): void {
    this.editingSubject = subject;
    const { name, code, credits, yearOfStudy, semester } = subject;
    this.newSubject = { name, code, credits, yearOfStudy, semester };
    this.error.set('');
    this.notice.set('');
  }

  resetSubject(): void {
    this.editingSubject = null;
    this.newSubject = { ...defaultSubject };
  }

  editAssessment(assessment: AssessmentRow): void {
    this.editingAssessment = assessment;
    const { name, type, maxScore, weight, dateGiven } = assessment;
    this.newAssessment = { name, type, maxScore, weight: weight * 100, dateGiven: dateGiven ?? '' };
    this.error.set('');
    this.notice.set('');
  }

  resetAssessment(): void {
    this.editingAssessment = null;
    this.newAssessment = { ...defaultAssessment };
  }

  deleteAssessment(assessment: AssessmentRow): void {
    const subject = this.selectedSubject();
    if (!subject || this.saving() || !this.auth.can('COURSE_DELETE')
      || !confirm(`Delete the unused assessment "${assessment.name}"?`)) return;
    this.saving.set(true);
    this.error.set('');
    this.academic.deleteAssessment(assessment.id).pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => { this.notice.set('Assessment deleted.'); this.selectSubject(subject); },
      error: err => this.error.set(err.error?.error || 'The assessment could not be deleted.'),
    });
  }

  addSubject(): void {
    const id = this.programmeId();
    const { name, code, credits, yearOfStudy, semester } = this.newSubject;
    if (this.saving() || !id || !name.trim() || !code.trim() || !credits || credits < 1) return;
    this.saving.set(true);
    this.error.set('');
    const editing = this.editingSubject;
    const fields = { name: name.trim(), code: code.trim(), credits, yearOfStudy, semester };
    const request = editing ? this.academic.updateSubject(editing.id, fields) : this.academic.createSubject({ ...fields, course: { id } });
    request
      .pipe(finalize(() => this.saving.set(false))).subscribe({
        next: () => {
          this.newSubject = { ...defaultSubject };
          this.notice.set(editing ? 'Subject updated.' : 'Subject added to the curriculum.');
          this.selectProgramme(id);
        },
        error: error => this.error.set(error.error?.error || 'The subject could not be saved.'),
      });
  }

  deleteSubject(subject: AcademicSubject): void {
    if (this.saving() || !this.auth.can('COURSE_DELETE') || !confirm('Remove ' + subject.name + ' from this curriculum?')) return;
    const id = this.programmeId();
    this.saving.set(true);
    this.error.set('');
    this.academic.deleteSubject(subject.id)
      .pipe(finalize(() => this.saving.set(false))).subscribe({
        next: () => { this.notice.set('Subject removed.'); this.selectProgramme(id); },
        error: err => this.error.set(err.error?.error || 'The subject could not be removed.'),
      });
  }

  addAssessment(): void {
    const subject = this.selectedSubject();
    const { name, type, maxScore, weight, dateGiven } = this.newAssessment;
    if (this.saving() || !subject || !name.trim() || maxScore <= 0 || weight <= 0 || weight > 100 || !dateGiven) return;
    this.saving.set(true);
    this.error.set('');
    const editing = this.editingAssessment;
    const fields = { name: name.trim(), type, maxScore, weight: weight / 100, dateGiven };
    const request = editing ? this.academic.updateAssessment(editing.id, fields)
      : this.academic.createAssessment({ ...fields, subject: { id: subject.id } });
    request
      .pipe(finalize(() => this.saving.set(false))).subscribe({
        next: () => {
          this.newAssessment = { ...defaultAssessment };
          this.notice.set(editing ? 'Assessment updated.' : 'Assessment added.');
          this.selectSubject(subject);
        },
        error: error => this.error.set((typeof error.error === 'string' ? error.error : (error.error?.error || error.error?.message)) || 'The assessment could not be saved.'),
      });
  }
}

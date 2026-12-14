import { TitleCasePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatMenuModule } from '@angular/material/menu';
import { RouterLink } from '@angular/router';
import { Course } from '../../models/admission.models';
import { AcademicService } from '../../services/academic.service';
import { AdmissionService } from '../../services/admission.service';
import { AuthService } from '../../services/auth.service';

const emptyProgramme = { courseName: '', headOfDepartment: '', courseType: 'CERTIFICATE', natureOfCourse: '', active: false, isFree: false };
type Subject = { id: string | number; code?: string; name: string; credits?: number; yearOfStudy?: number; semester?: number };

@Component({
  selector: 'app-programme-directory',
  imports: [FormsModule, RouterLink, TitleCasePipe, MatMenuModule],
  templateUrl: './programme-directory.html',
})
export class ProgrammeDirectoryComponent {
  private readonly api = inject(AdmissionService);
  private readonly academic = inject(AcademicService);
  readonly auth = inject(AuthService);
  readonly courses = signal<Course[]>([]);
  readonly selected = signal<Course | null>(null);
  readonly subjects = signal<Subject[]>([]);
  readonly query = signal('');
  readonly category = signal('');
  readonly visibility = signal('');
  readonly loading = signal(true);
  readonly subjectLoading = signal(false);
  readonly subjectError = signal('');
  readonly error = signal('');
  readonly notice = signal('');
  readonly editing = signal(false);
  readonly saving = signal(false);
  readonly types = ['CERTIFICATE', 'DIPLOMA', 'VETA', 'SHORT'];
  readonly typeLabels: Record<string, string> = { CERTIFICATE: 'NTA certificate', DIPLOMA: 'NTA diploma', VETA: 'VETA vocational course', SHORT: 'VETA short course' };
  courseForm = { ...emptyProgramme };
  private editingId?: string;
  private selectionVersion = 0;
  readonly categories = computed(() => [...new Set(this.courses().map(c => c.type || 'Other'))].sort());
  readonly filtered = computed(() => {
    const q = this.query().toLowerCase().trim();
    return this.courses().filter(c => (!q || c.name.toLowerCase().includes(q))
      && (!this.category() || (c.type || 'Other') === this.category())
      && (!this.visibility() || (this.visibility() === 'active') === c.active))
      .sort((a, b) => a.name.localeCompare(b.name));
  });

  constructor() {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set('');
    this.api.getCourses(true).subscribe({
      next: courses => {
        this.courses.set(courses);
        const id = this.selected()?.id;
        if (id) this.selected.set(courses.find(course => course.id === id) ?? null);
        this.loading.set(false);
      },
      error: () => {
        this.error.set('The programme directory could not be loaded.');
        this.loading.set(false);
      },
    });
  }

  select(course: Course): void {
    const version = ++this.selectionVersion;
    this.selected.set(course);
    this.subjects.set([]);
    this.subjectError.set('');
    this.subjectLoading.set(true);
    this.academic.getSubjectsByCourse(course.id).subscribe({
      next: subjects => {
        if (version !== this.selectionVersion) return;
        this.subjects.set(subjects);
        this.subjectLoading.set(false);
      },
      error: () => {
        if (version !== this.selectionVersion) return;
        this.subjectError.set('The curriculum could not be loaded.');
        this.subjectLoading.set(false);
      },
    });
  }

  edit(course?: Course): void {
    this.editingId = course?.id;
    this.courseForm = course ? {
      courseName: course.name,
      headOfDepartment: course.headOfDepartment ?? '',
      courseType: course.type || 'CERTIFICATE',
      natureOfCourse: course.nature || '',
      active: course.active !== false,
      isFree: course.free === true,
    } : { ...emptyProgramme };
    this.error.set('');
    this.notice.set('');
    this.editing.set(true);
  }

  delete(course: Course): void {
    if (this.saving() || course.active || !this.auth.can('COURSE_DELETE')
      || !confirm(`Permanently delete the unused programme "${course.name}"?`)) return;
    this.saving.set(true);
    this.error.set('');
    this.api.deleteProgramme(course.id).subscribe({
      next: () => {
        this.saving.set(false);
        this.selected.set(null);
        this.subjects.set([]);
        this.notice.set('Programme deleted.');
        this.load();
      },
      error: err => { this.saving.set(false); this.error.set(err.error?.error || 'The programme could not be deleted.'); },
    });
  }

  save(): void {
    const courseName = this.courseForm.courseName.trim();
    if (this.saving() || !courseName) return;
    this.saving.set(true);
    this.error.set('');
    this.api.saveProgramme({
      ...this.courseForm,
      courseName,
      natureOfCourse: this.courseForm.courseType === 'VETA' ? this.courseForm.natureOfCourse : '',
    }, this.editingId).subscribe({
      next: saved => {
        if (saved.id != null) this.select({ id: String(saved.id), name: saved.courseName, headOfDepartment: saved.headOfDepartment ?? undefined, type: saved.courseType, nature: saved.natureOfCourse ?? undefined, active: saved.active, free: saved.isFree });
        this.notice.set(this.editingId ? 'Programme updated.' : 'Programme created.');
        this.saving.set(false);
        this.editing.set(false);
        this.load();
      },
      error: () => {
        this.error.set('The programme could not be saved. Check the details and try again.');
        this.saving.set(false);
      },
    });
  }
}

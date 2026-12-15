import { MatIconModule } from '@angular/material/icon';
import { API_URL } from '../../api-url';
import { HttpClient } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Observable, forkJoin } from 'rxjs';
import { AcademicService } from '../../services/academic.service';
import { AdmissionService } from '../../services/admission.service';
import { Course } from '../../models/admission.models';
import { AcademicSubject, ProgressionPolicy } from '../../models/academic.models';

type EntityId = string | number;
interface Assignment { lecturer_id: EntityId; subject_id: EntityId; email: string; name: string; course_name: string }
interface Timetable { kind: 'TEACHING' | 'EXAM'; semester: number; course_id?: EntityId; course_name?: string; year_of_study?: number }
interface Office {
  year: number;
  semester1: boolean;
  semester2: boolean;
  lecturers: { id: EntityId; email: string }[];
  assignments: Assignment[];
  timetables: Timetable[];
}
interface Student { id: EntityId; registration_number: string; firstname: string; lastname: string }
interface RoomStudent extends Student { course_name: string; room: string | null; bed: string | null }
interface LecturerSubject { id: EntityId; name: string; course_name: string; semester: number; open: boolean }
interface Assessment { id: EntityId; name: string; maxScore: number; dateGiven?: string }

@Component({
  selector: 'app-department-workspace',
  imports: [MatIconModule, FormsModule, RouterLink],
  templateUrl: './department-workspace.html',
})
export class DepartmentWorkspace {
  private readonly http = inject(HttpClient);
  private readonly academics = inject(AcademicService);
  private readonly admissions = inject(AdmissionService);
  private readonly url = `${API_URL}/api/departments`;
  readonly mode = inject(ActivatedRoute).snapshot.data['department'];
  readonly certificateQueue = signal<{ id: number; firstname: string; lastname: string; email: string; verified: boolean }[]>([]);
  readonly certificateError = signal('');

  loadCertificates(): void {
    this.certificateError.set('');
    this.http.get<ReturnType<typeof this.certificateQueue>>(`${API_URL}/api/registration/certificates`).subscribe({
      next: rows => this.certificateQueue.set(rows),
      error: () => this.certificateError.set('Could not load students awaiting certificate verification.'),
    });
  }

  verifyCertificates(id: number): void {
    this.run(this.http.put<void>(`${API_URL}/api/registration/certificates/` + id, {}), () => {
      this.notice.set('Original certificates verified.');
      this.loadCertificates();
    });
  }

  readonly office = signal<Office | null>(null);
  readonly programmes = signal<Course[]>([]);
  readonly subjects = signal<AcademicSubject[]>([]);
  readonly assigned = signal<LecturerSubject[]>([]);
  readonly selected = signal<LecturerSubject | null>(null);
  readonly roster = signal<Student[]>([]);
  readonly assessments = signal<Assessment[]>([]);
  readonly rooms = signal<RoomStudent[]>([]);
  readonly assignedBeds = computed(() => this.rooms().filter(row => row.bed !== null).length);
  readonly openSubjects = computed(() => this.assigned().filter(row => row.open).length);
  readonly roomStudent = signal<RoomStudent | null>(null);
  readonly timetables = signal<Timetable[]>([]);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  policy: ProgressionPolicy = { courseworkMin: 50, examMin: 50, supplementaryMin: 50, gpaMin: 2, scope: 'CUMULATIVE' };
  readonly configuredPolicy = signal(false);
  programme = '';
  lecturer = '';
  subject = '';
  timetableProgramme = '';
  studyYear = 1;
  semester = 1;
  kind = 'TEACHING';
  file: File | null = null;
  studentId = '';
  assessmentId = '';
  score: number | null = null;
  roomQuery = '';
  room = '';
  bed = '';

  constructor() {
    if (this.mode === 'academic') {
      this.loadCertificates();
      this.run(forkJoin({ office: this.http.get<Office>(this.url + '/academic'), programmes: this.admissions.getCourses(true), policy: this.academics.progressionPolicy() }),
        data => { this.office.set(data.office); this.programmes.set(data.programmes); if (data.policy) { this.policy = data.policy; this.configuredPolicy.set(true); } });
    } else if (this.mode === 'lecturer') this.loadLecturer();
    else if (this.mode === 'accommodation') this.loadRooms();
    else this.run(this.http.get<Timetable[]>(this.url + '/student/timetables'), rows => this.timetables.set(rows));
  }

  savePolicy(): void {
    this.run(this.academics.saveProgressionPolicy(this.policy), policy => {
      this.policy = policy;
      this.configuredPolicy.set(true);
      this.notice.set('Academic progression rules saved.');
    });
  }

  selectProgramme(id: string): void {
    this.programme = id;
    this.subject = '';
    this.subjects.set([]);
    if (id) this.run(this.academics.getSubjectsByCourse(id), rows => this.subjects.set(rows));
  }

  changeSemester(semester: number, open: boolean): void {
    this.run(this.http.put<void>(this.url + '/academic/semesters/' + semester, { open }), () => this.reloadOffice());
  }

  changeAssignment(lecturer: EntityId, subject: EntityId, assign: boolean): void {
    if (!lecturer || !subject) return;
    const url = `${this.url}/academic/lecturers/${lecturer}/subjects/${subject}`;
    this.run(assign ? this.http.put<void>(url, {}) : this.http.delete<void>(url), () => this.reloadOffice());
  }

  publish(input: HTMLInputElement): void {
    if (!this.file || !this.timetableProgramme) return;
    const form = new FormData();
    form.set('file', this.file);
    form.set('course', this.timetableProgramme);
    form.set('yearOfStudy', String(this.studyYear));
    form.set('semester', String(this.semester));
    form.set('kind', this.kind);
    this.run(this.http.post<void>(this.url + '/academic/timetables', form), () => {
      this.file = null;
      input.value = '';
      this.reloadOffice();
    });
  }

  replaceTimetable(row: Timetable, input: HTMLInputElement): void {
    this.timetableProgramme = String(row.course_id);
    this.studyYear = row.year_of_study ?? 1;
    this.semester = row.semester;
    this.kind = row.kind;
    this.file = null;
    input.value = '';
    input.focus();
  }

  unpublishTimetable(row: Timetable): void {
    if (this.busy() || !confirm(`Unpublish this ${row.kind === 'EXAM' ? 'exam' : 'teaching'} timetable?`)) return;
    const params = { course: String(row.course_id), yearOfStudy: String(row.year_of_study), semester: row.semester, kind: row.kind };
    this.run(this.http.delete<void>(this.url + '/academic/timetables', { params }), () => this.reloadOffice());
  }

  private reloadOffice(): void {
    this.run(this.http.get<Office>(this.url + '/academic'), data => {
      this.office.set(data);
      this.notice.set('Academic setup saved.');
    });
  }

  loadLecturer(): void {
    this.selected.set(null);
    this.run(this.http.get<LecturerSubject[]>(this.url + '/lecturer/subjects'), rows => this.assigned.set(rows));
  }

  selectSubject(row: LecturerSubject): void {
    this.selected.set(row);
    this.studentId = '';
    this.assessmentId = '';
    this.score = null;
    this.assessments.set([]);
    this.roster.set([]);
    this.run(forkJoin({
      students: this.http.get<Student[]>(`${this.url}/lecturer/subjects/${row.id}/roster`),
      assessments: this.http.get<Assessment[]>(`${this.url}/lecturer/subjects/${row.id}/assessments`),
    }), data => {
      this.roster.set(data.students);
      this.assessments.set(data.assessments);
    });
  }

  loadScore(studentId: string, assessmentId: string): void {
    this.studentId = studentId;
    this.assessmentId = assessmentId;
    this.score = null;
    if (studentId && assessmentId) {
      this.run(this.academics.getAssessmentScore(assessmentId, studentId), result => this.score = result.score ?? null);
    }
  }

  maxScore(): number { return this.assessments().find(row => String(row.id) === this.assessmentId)?.maxScore ?? 0; }

  saveScore(): void {
    if (!this.selected()?.open || !this.studentId || !this.assessmentId || this.score === null
      || !Number.isFinite(this.score) || this.score < 0 || this.score > this.maxScore()) return;
    this.run(this.academics.submitAssessmentResult({
      student: { id: this.studentId }, assessment: { id: this.assessmentId }, scoreObtained: this.score,
    }), () => this.notice.set('Score saved.'));
  }

  loadRooms(message = ''): void {
    this.run(this.http.get<RoomStudent[]>(this.url + '/accommodation'), rows => {
      this.rooms.set(rows);
      this.notice.set(message);
      const active = rows.find(row => row.id === this.roomStudent()?.id);
      if (active) this.selectRoomStudent(active);
    });
  }

  visibleRooms(): RoomStudent[] {
    const query = this.roomQuery.trim().toLowerCase();
    return this.rooms().filter(row => [row.registration_number, row.firstname + ' ' + row.lastname, row.room]
      .some(value => value?.toLowerCase().includes(query)));
  }

  selectRoomStudent(row: RoomStudent): void {
    this.roomStudent.set(row);
    this.room = row.room ?? '';
    this.bed = row.bed ?? '';
  }

  saveRoom(row: RoomStudent, release = false): void {
    const url = this.url + '/accommodation/' + row.id;
    if (!release && (!this.room.trim() || !this.bed.trim())) return;
    this.run(release ? this.http.delete<void>(url) : this.http.put<void>(url, { room: this.room, bed: this.bed }),
      () => this.loadRooms(release ? 'Bed released.' : 'Room assignment saved.'));
  }

  download(row: Timetable): void {
    this.run(this.http.get(`${this.url}/student/timetables/${row.semester}/${row.kind}`, { responseType: 'blob' }), pdf => {
      const url = URL.createObjectURL(pdf);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${row.kind.toLowerCase()}-semester-${row.semester}.pdf`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
  }

  private run<T>(request: Observable<T>, next: (value: T) => void): void {
    if (this.busy()) return;
    this.error.set('');
    this.notice.set('');
    this.busy.set(true);
    request.subscribe({
      next: value => { this.busy.set(false); next(value); },
      error: err => {
        this.busy.set(false);
        this.error.set(err.error?.error || err.error?.message || 'The request failed. Refresh and try again.');
      },
    });
  }
}

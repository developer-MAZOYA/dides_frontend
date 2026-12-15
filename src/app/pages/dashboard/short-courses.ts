import { API_URL } from '../../api-url';
import { HttpClient } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Observable } from 'rxjs';

interface CourseRow {
  id?: string;
  course_id?: string;
  student_id?: string;
  academic_year?: number;
  course_name: string;
  registration_number?: string;
  firstname?: string;
  lastname?: string;
  enrolled_at?: string;
  completed_at?: string;
}

@Component({
  selector: 'app-short-courses',
  imports: [RouterLink],
  template: `
    @if (!staff) { <a class="work-back" routerLink="/dashboard/student/registration">← Annual registration</a> }
    <header class="workspace-heading dashboard-banner">
      <div><h1>{{ staff ? 'Free short courses' : 'Register Free Course' }}</h1><p>{{ staff ? 'Review enrolments and record completion.' : 'Enrol in free training using your current student registration.' }}</p></div>
      <button class="work-button secondary" [disabled]="busy()" (click)="load()">Refresh</button>
    </header>
    @if (error()) { <p class="work-alert" role="alert">{{ error() }}</p> }
    <section class="work-panel flush">
      <div class="work-table-wrap"><table class="work-table">
        <thead><tr><th>Course</th>@if (staff) { <th>Student</th><th>Academic year</th> }<th>Status</th><th>Action</th></tr></thead>
        <tbody>
          @for (row of rows(); track $index) {
            <tr>
              <th scope="row">{{ row.course_name }}</th>
              @if (staff) { <td>{{ row.firstname }} {{ row.lastname }}<small>{{ row.registration_number }}</small></td><td>{{ row.academic_year }}</td> }
              <td>{{ row.completed_at ? 'Completed' : (staff || row.enrolled_at ? 'Enrolled' : 'Available') }}</td>
              <td>
                @if (staff && !row.completed_at) {
                  <button class="work-button secondary" [disabled]="busy()" (click)="save(row)">Mark completed</button>
                } @else if (!staff && !row.enrolled_at) {
                  <button class="work-button secondary" [disabled]="busy()" (click)="save(row)">Enrol free</button>
                }
              </td>
            </tr>
          } @empty { <tr><td [attr.colspan]="staff ? 5 : 3">{{ busy() ? 'Loading…' : (staff ? 'No enrolments yet.' : 'No free short courses available.') }}</td></tr> }
        </tbody>
      </table></div>
    </section>
  `,
})
export class ShortCoursesComponent {
  private readonly http = inject(HttpClient);
  private readonly base = `${API_URL}/api/short-courses`;
  readonly staff = inject(ActivatedRoute).snapshot.data['staff'] === true;
  readonly rows = signal<CourseRow[]>([]);
  readonly error = signal('');
  readonly busy = signal(false);

  constructor() { this.load(); }

  load(): void {
    this.run(this.http.get<CourseRow[]>(this.base + (this.staff ? '/enrolments' : '/mine')), rows => this.rows.set(rows));
  }

  save(row: CourseRow): void {
    const path = this.staff
      ? `/enrolments/${row.student_id}/${row.course_id}/${row.academic_year}`
      : `/mine/${row.id}`;
    this.run(this.http.put<void>(this.base + path, {}), () => this.load());
  }

  private run<T>(call: Observable<T>, success: (value: T) => void): void {
    if (this.busy()) return;
    this.error.set('');
    this.busy.set(true);
    call.subscribe({
      next: value => { this.busy.set(false); success(value); },
      error: () => { this.busy.set(false); this.error.set('Could not complete the request. Refresh and try again.'); },
    });
  }
}

import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AcademicResult, AcademicStanding } from '../../models/academic.models';
import { AcademicService } from '../../services/academic.service';

@Component({
  selector: 'app-student-academics',
  imports: [DecimalPipe, FormsModule, RouterLink],
  template: `
    <a class="work-back" routerLink="/dashboard/student">← Student dashboard</a>
    <header class="workspace-heading dashboard-banner"><div><h1>Academic record</h1><p>Review your published grades across academic years and semesters.</p></div></header>
    @if (error()) { <p class="work-alert" role="alert">{{ error() }}</p> }
    @if (standing()?.progressionStatus === 'DISCO') {
      <p class="work-alert" role="status">Academic standing: Discontinuation (DISCO). Your GPA is below the configured requirement. Contact the Academic Office about your status.</p>
    }
    @if (standing()?.enrolled && results().length) {
      <section class="work-metrics" aria-label="GPA">
        <div class="work-metric"><span>Cumulative GPA</span><strong>{{ standing()?.cumulativeGpa | number:'1.2-2' }}</strong></div>
        <div class="work-metric"><span>Current semester GPA</span><strong>{{ standing()?.semesterGpa | number:'1.2-2' }}</strong></div>
      </section>
    }
    <section class="work-panel dashboard-panel" aria-labelledby="student-gpa">
      <h2 id="student-gpa">GPA calculator</h2>
      <p class="work-muted">Use your published grades to calculate cumulative, yearly or semester GPA.</p>
      <form class="work-stack" (ngSubmit)="calculateGpa()">
        <div class="work-fields">
          <label>Scope<select name="gpaYear" [ngModel]="gpaYear()" (ngModelChange)="gpaYear.set($event); gpaSemester.set(''); gpa.set(null)" [disabled]="calculating()">
            <option value="">Cumulative GPA</option>
            @for (option of years(); track option) { <option [value]="option">{{ option }}/{{ option + 1 }}</option> }
          </select></label>
          @if (gpaYear()) {
            <label>Semester<select name="gpaSemester" [ngModel]="gpaSemester()" (ngModelChange)="gpaSemester.set($event); gpa.set(null)" [disabled]="calculating()">
              <option value="">Full academic year</option><option value="1">Semester 1</option><option value="2">Semester 2</option>
            </select></label>
          }
        </div>
        <div><button class="work-button" type="submit" [disabled]="loading() || calculating()">{{ calculating() ? 'Calculating…' : 'Calculate GPA' }}</button></div>
        @if (gpa(); as summary) {
          <div aria-live="polite">
            @if (summary.gpa !== null) {
              <dl class="detail-grid">
                <div><dt>GPA</dt><dd><strong>{{ summary.gpa | number:'1.2-2' }}</strong></dd></div>
                <div><dt>Subject credits</dt><dd>{{ summary.credits }} across {{ summary.subjects }} subjects</dd></div>
                <div><dt>Weighted grade points</dt><dd>{{ summary.qualityPoints | number:'1.0-2' }}</dd></div>
              </dl>
              <p class="work-muted">GPA is total weighted grade points divided by total subject credits. Each subject contributes its grade points multiplied by its credits.</p>
            } @else { <p>No published grades with credits in this period.</p> }
          </div>
        }
      </form>
    </section>
    <section class="work-panel flush">
      <div class="work-toolbar">
        <label>Find a subject<input type="search" [ngModel]="query()" (ngModelChange)="query.set($event)" placeholder="Subject name or code"></label>
        <label>Academic year<select [ngModel]="year()" (ngModelChange)="year.set($event)">
          <option value="">All years</option>
          @for (option of years(); track option) { <option [value]="option">{{ option }}</option> }
        </select></label>
        <label>Semester<select [ngModel]="semester()" (ngModelChange)="semester.set($event)">
          <option value="">All semesters</option>
          @for (option of semesters(); track option) { <option [value]="option">{{ option }}</option> }
        </select></label>
      </div>
      <div class="work-table-wrap"><table class="work-table">
        <thead><tr><th scope="col">Subject</th><th scope="col">Year</th><th scope="col">Semester</th><th scope="col">Credits</th><th scope="col">Score</th><th scope="col">Grade</th><th scope="col">Grade points</th><th scope="col">Outcome</th></tr></thead>
        <tbody>
          @for (item of filtered(); track item.id) {
            <tr><th scope="row">{{ item.subjectName }}<small>{{ item.subjectCode }}</small></th>
              <td>{{ item.academicYear }}</td><td>{{ item.semester }}</td><td>{{ item.credits }}</td>
              <td>{{ item.finalScore | number:'1.0-2' }}%</td><td>{{ item.grade || '—' }}</td><td>{{ item.gradePoint | number:'1.1-2' }}</td>
              <td>{{ item.progressionStatus?.replaceAll('_', ' ')?.toLowerCase() || '—' }}
                @if (item.supplementaryPercent != null) { <small>Supplementary {{ item.supplementaryPercent | number:'1.0-2' }}%</small> }
              </td></tr>
          } @empty {
            <tr><td colspan="8">{{ loading() ? 'Loading academic record…' : error() ? 'Results unavailable.' : 'No grades match these filters.' }}</td></tr>
          }
        </tbody>
      </table></div>
    </section>
  `,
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
    this.api.getGpaSummary(this.gpaYear(), this.gpaSemester()).subscribe({
      next: summary => { this.gpa.set(summary); this.calculating.set(false); },
      error: () => { this.error.set('The GPA could not be calculated.'); this.calculating.set(false); },
    });
  }

  readonly query = signal('');
  readonly year = signal('');
  readonly semester = signal('');
  readonly years = computed(() => [...new Set(this.results().map(result => result.academicYear))].sort((a, b) => b - a));
  readonly semesters = computed(() => [...new Set(this.results().map(result => result.semester))].sort((a, b) => a - b));
  readonly filtered = computed(() => {
    const query = this.query().trim().toLowerCase();
    return this.results().filter(result =>
      (!this.year() || String(result.academicYear) === this.year())
      && (!this.semester() || String(result.semester) === this.semester())
      && (!query || [result.subjectName, result.subjectCode].some(value => value?.toLowerCase().includes(query))));
  });

  constructor() {
    this.api.getMyHistory().subscribe({
      next: results => { this.results.set(results); this.loading.set(false); },
      error: () => { this.error.set('The academic record could not be loaded.'); this.loading.set(false); },
    });
    this.api.getMyGpa().subscribe({ next: standing => this.standing.set(standing), error: () => this.standing.set(null) });
  }
}

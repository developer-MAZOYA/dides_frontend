import { API_URL } from '../../api-url';
import { HttpClient } from '@angular/common/http';
import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';

interface Activity {
  id: string;
  occurredAt: string;
  actor: string | null;
  role: string | null;
  method: string;
  route: string;
  target: string | null;
  status: number;
  detail: string | null;
}

@Component({
  imports: [DatePipe, FormsModule],
  template: `
    <header class="workspace-heading">
      <div><h1>Activity log</h1><p>Review system requests, access attempts and administrative changes.</p></div>
    </header>
    <section class="work-panel work-stack">
      <form class="work-toolbar" (ngSubmit)="filter()">
        <label>Search<input name="search" type="search" [(ngModel)]="search" placeholder="Account, role, route or record"></label>
        <label>Method<select name="method" [(ngModel)]="method">
          <option value="">All methods</option>
          @for (value of methods; track value) { <option [value]="value">{{ value }}</option> }
        </select></label>
        <label>Outcome<select name="outcome" [(ngModel)]="outcome">
          <option value="">All outcomes</option><option value="success">Completed</option><option value="error">Failed or denied</option>
        </select></label>
        <button class="work-button" type="submit" [disabled]="loading()">Apply filters</button>
      </form>
      @if (error()) { <p class="work-alert" role="alert">{{ error() }}</p> }
      <div class="work-table-wrap">
        <table class="work-table">
          <thead><tr><th scope="col">Time (EAT)</th><th scope="col">Account</th><th scope="col">Request and record</th><th scope="col">Status</th></tr></thead>
          <tbody>
            @for (entry of entries(); track entry.id) {
              <tr>
                <td>{{ entry.occurredAt | date:'dd MMM yyyy, HH:mm:ss':'+0300' }}</td>
                <td>{{ entry.actor || 'Unauthenticated' }} @if (entry.role) { <br><small>{{ entry.role }}</small> }</td>
                <td><strong>{{ entry.method }}</strong> {{ entry.route }}
                  @if (entry.target) { <br><small>{{ entry.target }}</small> }
                  @if (entry.detail) { <br><small>{{ entry.detail }}</small> }
                </td>
                <td>{{ entry.status }} · {{ entry.status === 403 || entry.status === 401 ? 'Denied' : entry.status >= 400 ? 'Failed' : 'Completed' }}</td>
              </tr>
            } @empty {
              <tr><td colspan="4">{{ loading() ? 'Loading activity…' : 'No activity matches these filters.' }}</td></tr>
            }
          </tbody>
        </table>
      </div>
      @if (entries().length === 50) {
        <div><button class="work-button secondary" type="button" (click)="older()" [disabled]="loading()">Older activity</button></div>
      }
    </section>
  `,
})
export class ActivityLogComponent {
  private readonly http = inject(HttpClient);
  readonly entries = signal<Activity[]>([]);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly methods = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];
  search = '';
  method = '';
  outcome = '';
  private filters = { search: '', method: '', outcome: '' };

  constructor() {
    this.filter();
  }

  filter(): void {
    this.filters = { search: this.search.trim(), method: this.method, outcome: this.outcome };
    this.load();
  }

  older(): void {
    const last = this.entries().at(-1);
    if (last) this.load(last.id);
  }

  private load(before?: string): void {
    this.loading.set(true);
    this.error.set('');
    const params = before ? { ...this.filters, before } : this.filters;
    this.http.get<Activity[]>(`${API_URL}/admin/activity`, { params })
      .pipe(finalize(() => this.loading.set(false))).subscribe({
        next: entries => this.entries.set(entries),
        error: () => this.error.set('Activity could not be loaded.'),
      });
  }
}

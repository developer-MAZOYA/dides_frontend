import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatMenuModule } from '@angular/material/menu';
import { finalize } from 'rxjs';
import { AppUser, ROLE_OPTIONS } from '../../models/auth.models';
import { AuthService } from '../../services/auth.service';
import { dashboardRoleLabel } from '../../services/session.store';
import { UsersService } from '../../services/users.services';

const emptyForm = { firstname: '', lastname: '', email: '', password: '', role: 'STUDENT' };

@Component({
  selector: 'app-user-management',
  imports: [FormsModule, MatMenuModule],
  templateUrl: './user-management.html',
})
export class StaffDashboardComponent {
  private readonly auth = inject(AuthService);
  private readonly api = inject(UsersService);
  readonly roles = ROLE_OPTIONS;
  readonly roleLabel = dashboardRoleLabel;
  readonly canCreate = computed(() => this.auth.can('USER_CREATE'));
  readonly canUpdate = computed(() => this.auth.can('USER_UPDATE'));
  readonly canManageRoles = computed(() => this.auth.can('ROLE_MANAGE'));
  readonly users = signal<AppUser[]>([]);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  readonly query = signal('');
  readonly roleFilter = signal('');
  readonly selected = signal<AppUser | null>(null);
  readonly editing = signal(false);
  readonly creating = signal(false);
  readonly roleDraft = signal('');
  readonly permissionOptions = signal<string[]>([]);
  readonly permissionDraft = signal<string[]>([]);
  form = { ...emptyForm };

  readonly filtered = computed(() => {
    const query = this.query().trim().toLowerCase();
    return this.users().filter(user => (!this.roleFilter() || this.roleOf(user) === this.roleFilter())
      && (!query || [this.nameOf(user), user['email'], user['registrationNumber']].some(value => String(value ?? '').toLowerCase().includes(query))))
      .sort((a, b) => this.nameOf(a).localeCompare(this.nameOf(b)));
  });

  constructor() {
    this.load();
    if (this.canManageRoles()) {
      this.api.permissionCatalog().subscribe({
        next: permissions => this.permissionOptions.set([...permissions].sort()),
        error: () => this.error.set('The permission catalog could not be loaded.'),
      });
    }
  }

  nameOf(user: AppUser): string {
    return [user['firstname'], user['lastname']].filter(Boolean).join(' ') || String(user['email'] || 'User');
  }

  roleOf(user: AppUser): string {
    return String(user['role'] ?? '').replace(/^ROLE_/, '').toUpperCase();
  }

  load(): void {
    this.loading.set(true);
    this.error.set('');
    this.api.list().pipe(finalize(() => this.loading.set(false))).subscribe({
      next: users => {
        this.users.set(users);
        const selected = users.find(user => user.id === this.selected()?.id);
        if (selected) this.selected.set(selected);
      },
      error: () => this.error.set('User accounts could not be loaded.'),
    });
  }

  open(user?: AppUser, edit = true): void {
    this.editing.set(edit);
    this.creating.set(!user);
    this.selected.set(user ?? null);
    this.permissionDraft.set(user?.permissions ?? []);
    this.roleDraft.set(user ? this.roleOf(user) : '');
    this.form = user ? {
      firstname: String(user['firstname'] ?? ''), lastname: String(user['lastname'] ?? ''),
      email: String(user['email'] ?? ''), password: '', role: this.roleOf(user),
    } : { ...emptyForm };
    this.error.set('');
    this.notice.set('');
  }

  close(): void {
    this.editing.set(false);
    this.creating.set(false);
    this.selected.set(null);
  }

  save(): void {
    const user = this.selected();
    if (this.saving() || !this.form.email.trim() || !this.form.firstname.trim() || !this.form.lastname.trim()) return;
    const data = { ...this.form, firstname: this.form.firstname.trim(), lastname: this.form.lastname.trim(), email: this.form.email.trim() };
    const creating = this.creating();
    if ((!creating && (!user || !this.canUpdate() || !this.editing())) || (creating && (!this.canCreate() || !data.password))) return;
    this.saving.set(true);
    this.error.set('');
    const request = user ? this.api.update(user.id, { id: user.id, ...data }) : this.api.create(data);
    request.pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => {
        this.form.password = '';
        if (creating) this.close();
        this.notice.set(creating ? 'Account created.' : 'Account details saved.');
        this.load();
      },
      error: response => this.error.set(response.error?.message || response.error?.error || 'The account could not be saved.'),
    });
  }

  canDelete(user: AppUser): boolean {
    return this.auth.can('USER_DELETE') && user['email'] !== this.auth.username();
  }

  delete(user: AppUser): void {
    if (this.saving() || !this.canDelete(user) || !confirm(`Permanently delete the unused account for ${this.nameOf(user)}?`)) return;
    this.saving.set(true);
    this.error.set('');
    this.notice.set('');
    this.api.delete(user.id).pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => { this.close(); this.notice.set('Account deleted.'); this.load(); },
      error: err => this.error.set(err.error?.error || 'The account could not be deleted.'),
    });
  }

  rolePermissions(user: AppUser): string[] {
    return [...(user.rolePermissions ?? [])].sort();
  }

  togglePermission(permission: string, enabled: boolean): void {
    this.permissionDraft.update(current => enabled
      ? [...new Set([...current, permission])]
      : current.filter(value => value !== permission));
  }

  savePermissions(): void {
    const user = this.selected();
    if (!user || !this.editing() || !this.canManageRoles() || this.saving() || !this.permissionOptions().length) return;
    this.saving.set(true);
    this.error.set('');
    this.notice.set('');
    this.api.updatePermissions(user.id, this.permissionDraft()).pipe(finalize(() => this.saving.set(false))).subscribe({
      next: updated => {
        this.selected.set(updated);
        this.permissionDraft.set(updated.permissions ?? []);
        this.users.update(users => users.map(account => account.id === updated.id ? updated : account));
        this.notice.set('Account permissions saved.');
      },
      error: () => this.error.set('Permissions could not be saved. Refresh the account and try again.'),
    });
  }

  saveRole(): void {
    const user = this.selected();
    if (!user || !this.editing() || !this.canManageRoles() || this.saving() || this.roleDraft() === this.roleOf(user)) return;
    this.saving.set(true);
    this.error.set('');
    this.api.updateRole(user.id, this.roleDraft()).pipe(finalize(() => this.saving.set(false))).subscribe({
      next: updated => {
        this.selected.set(updated);
        this.permissionDraft.set(updated.permissions ?? []);
        this.form.role = this.roleOf(updated);
        this.notice.set('Account role updated.');
        this.load();
      },
      error: response => this.error.set(response.error?.error || 'The role could not be changed.'),
    });
  }
}

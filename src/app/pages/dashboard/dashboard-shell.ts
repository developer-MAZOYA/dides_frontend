import { ThemeToggleComponent } from '../../components/theme-toggle/theme-toggle';
import { Component, HostListener, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { filter, map, takeUntil } from 'rxjs';
import { MatIconModule } from '@angular/material/icon';
import { RegistrationService } from '../../services/registration.service';
import { AuthService } from '../../services/auth.service';
import { dashboardRoleLabel, homePathFor } from '../../services/session.store';

@Component({
  selector: 'app-dashboard-shell',
  imports: [ThemeToggleComponent, RouterOutlet, RouterLink, RouterLinkActive, MatIconModule],
  templateUrl: './dashboard-shell.html',
  styleUrl: './dashboard-shell.scss',
})
export class DashboardShellComponent {
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly url = toSignal(
    this.router.events.pipe(filter(event => event instanceof NavigationEnd), map(event => event.urlAfterRedirects)),
    { initialValue: this.router.url },
  );
  readonly admissionPage = computed(() => {
    const path = this.url().split(/[?#]/, 1)[0];
    if (path === '/dashboard/admissions-office') return 'Overview';
    if (path === '/dashboard/admissions') return 'Applications';
    if (path.startsWith('/dashboard/admissions/')) return 'Application review';
    return null;
  });
  readonly admissionsWorkspace = computed(() => this.admissionPage() !== null || this.auth.role() === 'ADMISSIONUSER');
  private readonly registration = inject(RegistrationService);
  readonly showStudentAdmissions = signal(false);
  readonly menuOpen = signal(false);
  readonly collapsed = signal(false);
  readonly roleTitle = computed(() => dashboardRoleLabel(this.auth.role()));
  readonly home = computed(() => homePathFor(this.auth.role()));
  readonly groups = computed(() => {
    const role = this.auth.role();
    const can = (permission: string) => this.auth.can(permission);
    const studentDirectory = { url: '/dashboard/students', label: 'Student directory', icon: 'groups', show: can('STUDENT_READ') };
    const admissionsLabel = role === 'ADMIN' ? 'Admissions'
      : role === 'STUDENT' && !this.showStudentAdmissions() ? 'Registration' : 'Admissions & registration';
    return [
      {
        label: admissionsLabel, icon: 'assignment',
        links: [
          { url: '/dashboard/admissions', label: 'Applications', icon: 'inbox', show: role !== 'STUDENT' && can('ADMISSION_READ') },
          { url: '/portal/status', label: 'Application status', icon: 'fact_check', show: role === 'STUDENT' && this.showStudentAdmissions() },
          { url: '/dashboard/student/registration', label: 'Annual registration', icon: 'how_to_reg', show: role === 'STUDENT' },
          ...(role === 'ADMIN' ? [] : [studentDirectory]),
        ],
      },
      ...(role === 'ADMIN' ? [{ label: 'Registration', icon: 'how_to_reg', links: [studentDirectory] }] : []),
      {
        label: 'Academic services', icon: 'school',
        links: [
          { url: '/dashboard/academic-office', label: 'Academic office', icon: 'account_balance', show: can('ACADEMIC_MANAGE') },
          { url: '/dashboard/programmes', label: 'Programmes & subjects', icon: 'menu_book', show: role !== 'STUDENT' && role !== 'LECTURER' && can('COURSE_READ') },
          { url: '/dashboard/admin/subjects', label: 'Curriculum & assessments', icon: 'library_books', show: can('COURSE_CREATE') },
          { url: '/dashboard/admin/grades', label: 'Grades & supplementary exams', icon: 'grading', show: can('ACADEMIC_MANAGE') },
          { url: '/dashboard/academic-documents', label: 'Academic documents', icon: 'description', show: can('ACADEMIC_MANAGE') },
          { url: '/dashboard/lecturer', label: 'Assigned subjects & marks', icon: 'assignment_ind', show: can('SCORE_ASSIGNED') },
          { url: '/dashboard/short-course-enrolments', label: 'Short course enrolments', icon: 'playlist_add_check', show: can('ACADEMIC_MANAGE') },
          { url: '/dashboard/student/timetables', label: 'Timetables', icon: 'event', show: role === 'STUDENT' },
          { url: '/dashboard/student/academics', label: 'My subjects', icon: 'menu_book', show: role === 'STUDENT', query: { view: 'subjects' } },
          { url: '/dashboard/student/academics', label: 'My assessments', icon: 'assignment', show: role === 'STUDENT', query: { view: 'assessments' } },
          { url: '/dashboard/student/academics', label: 'My results & GPA', icon: 'grading', show: role === 'STUDENT' },
        ],
      },
      { label: 'Finance', icon: 'payments', links: [
        { url: '/dashboard/student/finance', label: 'My fees & payments', icon: 'account_balance_wallet', show: role === 'STUDENT' },
        { url: '/dashboard/admin/registration-finance', label: 'Fees, charges & statements', icon: 'receipt_long', show: can('FINANCE_VIEW') },
      ] },
      { label: 'Campus services', icon: 'hotel', links: [
        { url: '/dashboard/accommodation', label: 'Accommodation', icon: 'bed', show: role !== 'STUDENT' && can('ACCOMMODATION_MANAGE') },
      ] },
      { label: 'Administration', icon: 'manage_accounts', links: [
        { url: '/dashboard/users', label: 'Users, roles & permissions', icon: 'admin_panel_settings', show: can('USER_READ') },
        { url: '/dashboard/activity', label: 'Activity log', icon: 'history', show: can('AUDIT_VIEW') },
      ] },
    ].map(group => ({ ...group, links: group.links.filter(link => link.show && link.url !== this.home()) }))
      .filter(group => group.links.length > 0);
  });

  readonly initials = computed(() =>
    this.auth.displayName().trim().split(/\s+/).slice(0, 2).map(word => word[0] ?? '').join('').toUpperCase(),
  );

  showMenu(closeButton: HTMLButtonElement): void {
    this.menuOpen.set(true);
    requestAnimationFrame(() => closeButton.focus());
  }

  dismissMenu(trigger: HTMLButtonElement): void {
    this.menuOpen.set(false);
    requestAnimationFrame(() => trigger.focus());
  }

  openGroupFromRail(event: MouseEvent, section: HTMLDetailsElement): void {
    if (!this.collapsed() || this.menuOpen()) return;
    event.preventDefault();
    this.collapsed.set(false);
    section.open = true;
  }

  @HostListener('window:resize')
  closeDrawerOnDesktop(): void {
    if (this.menuOpen() && window.matchMedia('(min-width: 851px)').matches) {
      this.menuOpen.set(false);
    }
  }

  constructor() {
    if (this.auth.role() !== 'STUDENT') return;

    this.registration.mine().pipe(takeUntil(this.registration.completed$), takeUntilDestroyed()).subscribe({
      next: () => this.showStudentAdmissions.set(false),
      error: error => this.showStudentAdmissions.set(error.status === 404),
    });
    this.registration.completed$.pipe(takeUntilDestroyed()).subscribe({
      next: () => this.showStudentAdmissions.set(false),
    });
  }

}

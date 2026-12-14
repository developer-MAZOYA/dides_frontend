import { ThemeToggleComponent } from '../../components/theme-toggle/theme-toggle';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { takeUntil } from 'rxjs';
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
  private readonly registration = inject(RegistrationService);
  readonly showStudentAdmissions = signal(false);
  readonly menuOpen = signal(false);
  readonly roleTitle = computed(() => dashboardRoleLabel(this.auth.role()));
  readonly home = computed(() => homePathFor(this.auth.role()));
  readonly groups = computed(() => {
    const role = this.auth.role();
    const can = (permission: string) => this.auth.can(permission);
    return [
      {
        label: role === 'STUDENT' && !this.showStudentAdmissions() ? 'Registration' : 'Admissions & registration', icon: 'assignment',
        links: [
          { url: '/dashboard/admissions', label: 'Applications', show: role !== 'STUDENT' && can('ADMISSION_READ') },
          { url: '/portal/status', label: 'Application status', show: role === 'STUDENT' && this.showStudentAdmissions() },
          { url: '/dashboard/student/registration', label: 'Annual registration', show: role === 'STUDENT' },
          { url: '/dashboard/students', label: 'Student directory', show: can('STUDENT_READ') },
        ],
      },
      {
        label: 'Academic services', icon: 'school',
        links: [
          { url: '/dashboard/academic-office', label: 'Academic office', show: can('ACADEMIC_MANAGE') },
          { url: '/dashboard/programmes', label: 'Programmes & subjects', show: role !== 'STUDENT' && role !== 'LECTURER' && can('COURSE_READ') },
          { url: '/dashboard/admin/subjects', label: 'Curriculum & assessments', show: can('COURSE_CREATE') },
          { url: '/dashboard/admin/grades', label: 'Grades & supplementary exams', show: can('ACADEMIC_MANAGE') },
          { url: '/dashboard/academic-documents', label: 'Academic documents', show: can('ACADEMIC_MANAGE') },
          { url: '/dashboard/lecturer', label: 'Assigned subjects & marks', show: can('SCORE_ASSIGNED') },
          { url: '/dashboard/student/short-courses', label: 'Free short courses', show: role === 'STUDENT' },
          { url: '/dashboard/short-course-enrolments', label: 'Short course enrolments', show: can('ACADEMIC_MANAGE') },
          { url: '/dashboard/student/timetables', label: 'Timetables', show: role === 'STUDENT' },
          { url: '/dashboard/student/academics', label: 'Academic record & GPA', show: role === 'STUDENT' },
        ],
      },
      { label: 'Finance', icon: 'payments', links: [
        { url: '/dashboard/admin/registration-finance', label: 'Fees, charges & statements', show: can('FINANCE_VIEW') },
      ] },
      { label: 'Campus services', icon: 'hotel', links: [
        { url: '/dashboard/accommodation', label: 'Accommodation', show: can('ACCOMMODATION_MANAGE') },
      ] },
      { label: 'Administration', icon: 'manage_accounts', links: [
        { url: '/dashboard/users', label: 'Users, roles & permissions', show: can('USER_READ') },
        { url: '/dashboard/activity', label: 'Activity log', show: can('AUDIT_VIEW') },
      ] },
    ].map(group => ({ ...group, links: group.links.filter(link => link.show && link.url !== this.home()) }))
      .filter(group => group.links.length > 0);
  });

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

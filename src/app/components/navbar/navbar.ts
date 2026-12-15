import { DisplaySettingsComponent } from '../display-settings/display-settings';
import { MatIconModule } from '@angular/material/icon';
import { Component, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-navbar',
  imports: [DisplaySettingsComponent, MatIconModule, RouterLink, RouterLinkActive],
  templateUrl: './navbar.html',
  styleUrl: './navbar.scss',
})
export class NavbarComponent {
  readonly auth = inject(AuthService);
  readonly open = signal(false);
  readonly submenu = signal<'study' | 'admissions' | null>(null);
  readonly studyLinks = [
    { path: '/programmes', label: 'All programmes' },
    { path: '/programmes', fragment: 'community-development', label: 'Community Development' },
    { path: '/programmes', fragment: 'agriculture-production', label: 'Agriculture Production' },
    { path: '/programmes', fragment: 'short-courses', label: 'Short courses' },
  ];
  readonly admissionsLinks = [
    { path: '/portal', label: 'Admissions portal' },
    { path: '/portal/apply', label: 'Start an application' },
    { path: '/portal/status', label: 'Check application status' },
    { path: '/portal/forms', label: 'Forms and requirements' },
  ];

  toggleGroup(group: 'study' | 'admissions'): void {
    this.submenu.update(current => current === group ? null : group);
  }

  closeMenus(): void {
    this.open.set(false);
    this.submenu.set(null);
  }
}

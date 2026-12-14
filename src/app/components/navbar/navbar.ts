import { ThemeToggleComponent } from '../theme-toggle/theme-toggle';
import { MatIconModule } from '@angular/material/icon';
import { Component, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-navbar',
  imports: [ThemeToggleComponent, MatIconModule, RouterLink, RouterLinkActive],
  templateUrl: './navbar.html',
  styleUrl: './navbar.scss',
})
export class NavbarComponent {
  readonly auth = inject(AuthService);
  readonly open = signal(false);
  readonly links = [
    { path: '/', label: 'Home' },
    { path: '/about', label: 'About' },
    { path: '/programmes', label: 'Programmes' },
    { path: '/news', label: 'News' },
    { path: '/contact', label: 'Contact' },
  ];
}

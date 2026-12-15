import { A11yModule } from '@angular/cdk/a11y';
import { Component, HostListener, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { ThemeToggleComponent } from '../../components/theme-toggle/theme-toggle';

@Component({
  selector: 'app-portal-shell',
  imports: [A11yModule, ThemeToggleComponent, RouterOutlet, RouterLink, RouterLinkActive, MatIconModule],
  templateUrl: './portal-shell.html',
  styleUrl: './portal-shell.scss',
})
export class PortalShellComponent {
  private readonly router = inject(Router);
  private readonly url = toSignal(
    this.router.events.pipe(filter(event => event instanceof NavigationEnd), map(event => event.urlAfterRedirects)),
    { initialValue: this.router.url },
  );
  readonly path = computed(() => this.url().split(/[?#]/, 1)[0]);
  readonly menuOpen = signal(false);
  readonly collapsed = signal(false);

  readonly navGroups = [
    { label: 'Applications', icon: 'folder_open', items: [
      { label: 'Apply now', path: '/portal/apply', icon: 'edit_note' },
      { label: 'Check status', path: '/portal/status', icon: 'fact_check' },
    ] },
    { label: 'Information', icon: 'library_books', items: [
      { label: 'Announcements', path: '/portal/announcements', icon: 'campaign' },
      { label: 'Forms & requirements', path: '/portal/forms', icon: 'description' },
    ] },
  ];
  readonly page = computed(() =>
    this.navGroups.flatMap(group => group.items).find(item => item.path === this.path())?.label ?? 'Overview',
  );

  showMenu(closeButton: HTMLButtonElement): void {
    this.menuOpen.set(true);
    requestAnimationFrame(() => closeButton.focus());
  }

  closeMenu(focusTarget: HTMLElement): void {
    if (!this.menuOpen()) return;
    this.menuOpen.set(false);
    requestAnimationFrame(() => focusTarget.focus({ preventScroll: true }));
  }

  openGroupFromRail(event: MouseEvent, section: HTMLDetailsElement): void {
    if (!this.collapsed() || this.menuOpen()) return;
    event.preventDefault();
    this.collapsed.set(false);
    section.open = true;
  }

  @HostListener('window:resize')
  closeDrawerOnDesktop(): void {
    if (this.menuOpen() && !window.matchMedia('(max-width: 900px)').matches) {
      this.menuOpen.set(false);
    }
  }
}

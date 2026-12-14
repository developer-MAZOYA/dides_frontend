import { ThemeToggleComponent } from '../../components/theme-toggle/theme-toggle';

import { Component, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';

interface NavItem {
  label: string;
  path: string;
  icon: string;
}

@Component({
  selector: 'app-portal-shell',
  standalone: true,
  imports: [
    ThemeToggleComponent,
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MatIconModule
  ],
  template: `
    <div class="shell" [class.nav-open]="menuOpen()" (keydown.escape)="menuOpen.set(false)">

      <!-- Sidebar -->
      <aside class="sidebar" id="portal-navigation">

        <a routerLink="/" class="brand" (click)="menuOpen.set(false)">
         <img src="/dides.png" alt="DIDES Logo" class="brand-logo" />

          <div>
            <strong>DIDES</strong>
            <small>Admissions Portal</small>
          </div>
        </a>

        <button type="button" class="menu-btn" (click)="menuOpen.set(false)">Close menu</button>

        <nav aria-label="Main navigation">

          <a routerLink="/portal" routerLinkActive="active" ariaCurrentWhenActive="page"
            [routerLinkActiveOptions]="{ exact: true }" (click)="menuOpen.set(false)">
            <mat-icon class="nav-icon">dashboard</mat-icon><span>Overview</span>
          </a>
          @for (group of navGroups; track group.label) {
            <details class="portal-nav-group" routerLinkActive="active-group" #active="routerLinkActive" [open]="active.isActive">
              <summary><mat-icon>{{ group.icon }}</mat-icon><span>{{ group.label }}</span><mat-icon class="portal-chevron">expand_more</mat-icon></summary>
              <div class="portal-nav-links">
                @for (item of group.items; track item.path) {
                  <a [routerLink]="item.path" routerLinkActive="active" ariaCurrentWhenActive="page" (click)="menuOpen.set(false)">
                    <mat-icon class="nav-icon">{{ item.icon }}</mat-icon><span>{{ item.label }}</span>
                  </a>
                }
              </div>
            </details>
          }
        </nav>

        <!-- Help section -->
        <div class="side-help">

          <div class="help-heading">
            <mat-icon>support_agent</mat-icon>
            <p>Need help?</p>
          </div>

          <a href="tel:+255685506450">
            <mat-icon>phone</mat-icon>
            0685 506 450
          </a>

          <a href="tel:+255679550047">
            <mat-icon>phone</mat-icon>
            0679 550 047
          </a>

          <a href="mailto:info@dides.ac.tz">
            <mat-icon>email</mat-icon>
            info@dides.ac.tz
          </a>

        </div>

      </aside>

      <!-- Mobile overlay -->
      @if (menuOpen()) {
        <button type="button" class="scrim" aria-label="Close navigation" (click)="menuOpen.set(false)"></button>
      }

      <!-- Main content -->
      <div class="main">

        <!-- Topbar -->
        <header class="topbar">

          <button
            class="menu-btn"
            type="button"
            aria-controls="portal-navigation"
            [attr.aria-expanded]="menuOpen()"
            (click)="menuOpen.set(!menuOpen())"
          >
            {{ menuOpen() ? 'Close' : 'Menu' }}
          </button>

          <div class="title">
            Admissions
            <span>2026/2027</span>
          </div>

          <div class="top-actions">
            <app-theme-toggle />

            <a routerLink="/" class="back">
              <mat-icon>arrow_back</mat-icon>
              <span>Back to website</span>
            </a>

            <a
              routerLink="/portal/status"
              class="btn btn-primary small"
            >
              <mat-icon>fact_check</mat-icon>
              Check my application
            </a>

          </div>

        </header>

        <!-- Page content -->
        <main class="content">
          <router-outlet />
        </main>

      </div>

    </div>
  `,

  styles: [`

    :host {
      display: block;
    }

    /* Main layout */

    .shell {
      display: grid;
      grid-template-columns: 256px minmax(0, 1fr);
      min-height: 100vh;
      background: var(--work-bg);
    }

    /* Sidebar */

    .sidebar {
      position: sticky;
      top: 0;
      height: 100vh;
      display: flex;
      flex-direction: column;
      gap: 1.5rem;
      padding: 1.5rem 1.2rem;
      box-sizing: border-box;
      background: var(--surface);
      border-right: 1px solid var(--work-line);
      overflow-y: auto;
    }

    /* Brand */

    .brand {
      display: flex;
      align-items: center;
      gap: 0.85rem;
      padding: 0.3rem 0.5rem 1.2rem;
      border-bottom: 1px solid rgba(22, 61, 92, 0.12);
      text-decoration: none;

      img {
        width: 54px;
        height: 54px;
        object-fit: contain;
        background: var(--surface);
        border-radius: 12px;
        padding: 5px;
        flex-shrink: 0;
      }

      div {
        display: flex;
        flex-direction: column;
        line-height: 1.3;
      }

      strong {
        color: var(--purple);
        font-size: 1.2rem;
        font-weight: 800;
        letter-spacing: 0.5px;
      }

      small {
        color: var(--muted);
        font-size: 0.85rem;
      }
    }

    /* Navigation */

    nav {
      display: flex;
      flex-direction: column;
      gap: 0.45rem;

      a {
        display: flex;
        align-items: center;
        gap: 1rem;
        min-height: 48px;
        padding: 0.8rem 1rem;
        box-sizing: border-box;
        border-radius: 10px;
        border-left: 4px solid transparent;
        color: var(--navy);
        text-decoration: none;
        font-weight: 600;
        font-size: 0.98rem;
        transition: all 0.2s ease;

        &:hover {
          background: var(--surface-muted);
          transform: translateX(2px);
        }

        &.active {
          background: var(--pale);
          color: var(--navy);
          border-left-color: var(--purple);
          box-shadow: none;
        }

        .nav-icon {
          width: 25px;
          height: 25px;
          font-size: 25px;
          line-height: 25px;
          flex-shrink: 0;
          display: flex;
          align-items: center;
          justify-content: center;
        }
      }
    }

    .portal-nav-group summary {
      display: flex;
      align-items: center;
      gap: .55rem;
      padding: .65rem .75rem;
      cursor: pointer;
      border-radius: 8px;
      list-style: none;
      font-weight: 650;
    }
    .portal-nav-group summary::-webkit-details-marker { display: none; }
    .portal-nav-group.active-group summary, .portal-nav-group summary:hover { background: var(--pale); }
    .portal-chevron { margin-inline-start: auto; }
    .portal-nav-group[open] .portal-chevron { transform: rotate(180deg); }
    .portal-nav-links { margin: .3rem 0 .4rem .75rem; border-inline-start: 1px solid var(--work-line); }
    nav .portal-nav-links a { padding: .6rem .5rem; font-size: .86rem; min-height: 42px; }

    /* Help section */

    .side-help {
      margin-top: auto;
      padding: 1.2rem;
      background: var(--surface);
      border-radius: 14px;
      font-size: 0.9rem;
      box-shadow: 0 2px 10px rgba(25, 55, 75, .05);

      .help-heading {
        display: flex;
        align-items: center;
        gap: 0.6rem;
        margin-bottom: 0.8rem;
        color: var(--purple);

        mat-icon {
          font-size: 22px;
        }

        p {
          margin: 0;
          font-weight: 800;
          color: var(--navy);
        }
      }

      a {
        display: flex;
        align-items: center;
        gap: 0.65rem;
        color: var(--deep);
        font-weight: 600;
        text-decoration: none;
        margin: 0.65rem 0;
        overflow-wrap: anywhere;

        mat-icon {
          width: 19px;
          height: 19px;
          font-size: 19px;
          flex-shrink: 0;
          color: var(--purple);
        }

        &:hover {
          color: var(--purple);
        }
      }
    }

    /* Main section */

    .main {
      display: flex;
      flex-direction: column;
      min-width: 0;
    }

    /* Topbar */

    .topbar {
      position: sticky;
      top: 0;
      z-index: 20;
      display: flex;
      align-items: center;
      gap: 1rem;
      padding: 1rem 1.8rem;
      background: var(--surface);
      border-bottom: 1px solid var(--work-line);
      box-shadow: 0 2px 10px rgba(25, 55, 75, .05);
    }

    .title {
      flex: 1;
      font-weight: 800;
      color: var(--navy);
      font-size: 1.1rem;

      span {
        color: var(--purple);
        margin-left: 0.35rem;
      }
    }

    .top-actions {
      display: flex;
      align-items: center;
      gap: 1.3rem;
    }

    .back {
      display: flex;
      align-items: center;
      gap: 0.4rem;
      color: var(--deep);
      font-weight: 600;
      text-decoration: none;

      mat-icon {
        font-size: 19px;
        width: 19px;
        height: 19px;
      }
    }

    .btn.small {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 0.5rem;
      padding: 0.65rem 1rem;
      font-size: 0.9rem;
      text-decoration: none;

      mat-icon {
        font-size: 19px;
        width: 19px;
        height: 19px;
      }
    }

    /* Mobile menu button */

    .menu-btn {
      display: none;
      align-items: center;
      justify-content: center;
      min-width: 56px;
      min-height: 42px;
      padding-inline: .55rem;
      font: inherit;
      font-weight: 650;
      border: 0;
      border-radius: 9px;
      background: var(--sky);
      color: var(--navy);
      cursor: pointer;

      mat-icon {
        font-size: 25px;
        width: 25px;
        height: 25px;
      }
    }

    /* Content */

    .content {
      width: 100%;
      max-width: 1400px;
      margin-inline: auto;
      box-sizing: border-box;
      padding: 2rem 1.8rem 3rem;
    }

    /* Overlay */

    .scrim {
      display: none;
    }

    /* Tablet and mobile */

    @media (max-width: 900px) {

      .shell {
        grid-template-columns: minmax(0, 1fr);
      }

      .sidebar {
        position: fixed;
        left: 0;
        top: 0;
        bottom: 0;
        width: min(325px, 85vw);
        height: 100dvh;
        z-index: 40;
        display: none;
      }

      .nav-open .sidebar {
        display: flex;
      }

      .nav-open .scrim {
        display: block;
        position: fixed;
        inset: 0 0 0 min(325px, 85vw);
        background: rgba(22, 61, 92, 0.4);
        border: 0;
        z-index: 30;
      }

      .menu-btn {
        display: flex;
      }

      .back {
        display: none;
      }
    }

    @media (max-width: 560px) {

      .topbar {
        padding: 0.8rem 1rem;
        gap: 0.7rem;
      }

      .title {
        font-size: 0.95rem;
      }

      .top-actions .btn {
        display: none;
      }

      .content {
        padding: 1.2rem 1rem 2rem;
      }
    }

  `]
})
export class PortalShellComponent {

  menuOpen = signal(false);

  readonly navGroups: { label: string; icon: string; items: NavItem[] }[] = [
    { label: 'Applications', icon: 'assignment', items: [
      { label: 'Apply now', path: '/portal/apply', icon: 'edit_note' },
      { label: 'Check status', path: '/portal/status', icon: 'manage_search' },
    ] },
    { label: 'Admissions information', icon: 'info', items: [
      { label: 'Announcements', path: '/portal/announcements', icon: 'campaign' },
      { label: 'Forms & requirements', path: '/portal/forms', icon: 'description' },
    ] },
  ];
}

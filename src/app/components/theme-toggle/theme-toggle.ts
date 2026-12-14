import { Component, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { ThemeService } from '../../services/theme.service';

@Component({
  selector: 'app-theme-toggle',
  imports: [MatIconModule],
  template: `
    <button class="work-button secondary" type="button" (click)="theme.toggle()"
      [attr.aria-label]="theme.mode() === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'"
      [title]="theme.mode() === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'">
      <mat-icon aria-hidden="true">{{ theme.mode() === 'dark' ? 'light_mode' : 'dark_mode' }}</mat-icon>
    </button>
  `,
  styles: [`:host { display: inline-flex; flex: 0 0 auto; } button { width: 42px; padding: 0; } mat-icon { width: 20px; height: 20px; font-size: 20px; }`],
})
export class ThemeToggleComponent {
  readonly theme = inject(ThemeService);
}

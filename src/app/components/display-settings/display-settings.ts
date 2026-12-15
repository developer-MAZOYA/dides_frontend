import { DOCUMENT } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { ThemeService } from '../../services/theme.service';

@Component({
  selector: 'app-display-settings',
  imports: [MatIconModule],
  template: `
    <button type="button" class="work-button secondary trigger" aria-label="Display settings"
      title="Display settings" (click)="settings.showModal()"><mat-icon aria-hidden="true">accessibility_new</mat-icon></button>
    <dialog #settings aria-labelledby="display-settings-title">
      <header>
        <h2 id="display-settings-title">Display settings</h2>
        <button type="button" class="work-button secondary trigger" aria-label="Close display settings"
          (click)="settings.close()"><mat-icon aria-hidden="true">close</mat-icon></button>
      </header>
      <fieldset>
        <legend>Theme</legend>
        @for (choice of themes; track choice) {
          <button class="work-button" [class.secondary]="theme.selection() !== choice"
            [attr.aria-pressed]="theme.selection() === choice" type="button" (click)="theme.choose(choice)">{{ choice }}</button>
        }
      </fieldset>
      <fieldset>
        <legend>Text size</legend>
        @for (choice of sizes; track choice.key) {
          <button class="work-button" [class.secondary]="size() !== choice.key"
            [attr.aria-pressed]="size() === choice.key" type="button" (click)="setSize(choice.key)">{{ choice.label }}</button>
        }
      </fieldset>
    </dialog>
  `,
  styles: [`
    :host { display: inline-flex; }
    .trigger { width: 42px; padding: 0; flex: none; }
    dialog { inset: auto 1rem 1rem auto; width: min(24rem, calc(100% - 2rem)); margin: 0; padding: 1.2rem; border: 1px solid var(--work-line); border-radius: 14px; background: var(--surface); color: var(--text); box-shadow: var(--shadow-md); }
    dialog::backdrop { background: #08152388; }
    header { display: flex; align-items: center; justify-content: space-between; gap: 1rem; }
    h2 { margin: 0; font-size: 1.2rem; }
    fieldset { margin: 1rem 0 0; padding: .65rem; border: 1px solid var(--work-line); border-radius: 8px; display: flex; gap: .4rem; flex-wrap: wrap; }
    legend { font-weight: 650; font-size: .88rem; }
    fieldset button { text-transform: capitalize; }
  `],
})
export class DisplaySettingsComponent {
  private readonly document = inject(DOCUMENT);
  readonly theme = inject(ThemeService);
  readonly themes = ['system', 'light', 'dark'] as const;
  readonly sizes = [{ key: 'default', label: 'Default' }, { key: 'large', label: 'Large' }] as const;
  readonly size = signal(this.document.documentElement.dataset['textSize'] === 'large' ? 'large' : 'default');

  setSize(size: 'default' | 'large'): void {
    this.size.set(size);
    if (size === 'large') this.document.documentElement.dataset['textSize'] = size;
    else delete this.document.documentElement.dataset['textSize'];
    try { this.document.defaultView?.localStorage.setItem('dides.textSize', size); } catch { /* Storage can be unavailable. */ }
  }
}

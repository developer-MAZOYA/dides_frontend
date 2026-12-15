import { DOCUMENT } from '@angular/common';
import { Injectable, inject, signal } from '@angular/core';

type Theme = 'light' | 'dark';
const preferenceKey = 'dides.theme';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly window = this.document.defaultView;
  private readonly systemTheme = this.window?.matchMedia?.('(prefers-color-scheme: dark)');
  private preference = this.readPreference();
  readonly mode = signal<Theme>(this.preference ?? (this.systemTheme?.matches ? 'dark' : 'light'));
  readonly selection = signal<Theme | 'system'>(this.preference ?? 'system');

  constructor() {
    if (this.preference) this.document.documentElement.dataset['theme'] = this.preference;
    this.systemTheme?.addEventListener('change', event => {
      if (!this.preference) this.mode.set(event.matches ? 'dark' : 'light');
    });
  }

  toggle(): void {
    this.choose(this.mode() === 'dark' ? 'light' : 'dark');
  }

  choose(selection: Theme | 'system'): void {
    this.selection.set(selection);
    this.preference = selection === 'system' ? null : selection;
    this.mode.set(this.preference ?? (this.systemTheme?.matches ? 'dark' : 'light'));
    if (this.preference) this.document.documentElement.dataset['theme'] = this.preference;
    else delete this.document.documentElement.dataset['theme'];
    try {
      if (this.preference) this.window?.localStorage.setItem(preferenceKey, this.preference);
      else this.window?.localStorage.removeItem(preferenceKey);
    } catch { /* Storage can be unavailable. */ }
  }

  private readPreference(): Theme | null {
    try {
      const value = this.window?.localStorage.getItem(preferenceKey);
      return value === 'light' || value === 'dark' ? value : null;
    } catch { return null; }
  }
}

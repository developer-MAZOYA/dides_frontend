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

  constructor() {
    if (this.preference) this.document.documentElement.dataset['theme'] = this.preference;
    this.systemTheme?.addEventListener('change', event => {
      if (!this.preference) this.mode.set(event.matches ? 'dark' : 'light');
    });
  }

  toggle(): void {
    this.preference = this.mode() === 'dark' ? 'light' : 'dark';
    this.mode.set(this.preference);
    this.document.documentElement.dataset['theme'] = this.preference;
    try { this.window?.localStorage.setItem(preferenceKey, this.preference); } catch { /* Storage can be unavailable. */ }
  }

  private readPreference(): Theme | null {
    try {
      const value = this.window?.localStorage.getItem(preferenceKey);
      return value === 'light' || value === 'dark' ? value : null;
    } catch { return null; }
  }
}

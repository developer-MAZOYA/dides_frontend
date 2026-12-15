import { DOCUMENT } from '@angular/common';
import { Injectable, inject, signal } from '@angular/core';

type Theme = 'light' | 'dark';
type ThemeSelection = Theme | 'system';
const preferenceKey = 'dides.theme';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly window = this.document.defaultView;
  private readonly systemTheme = this.window?.matchMedia?.('(prefers-color-scheme: dark)');
  readonly selection = signal<ThemeSelection>(this.readPreference());
  readonly mode = signal<Theme>(this.resolve(this.selection()));

  constructor() {
    this.apply(this.selection());
    this.systemTheme?.addEventListener('change', () => {
      if (this.selection() === 'system') this.apply('system');
    });
  }

  toggle(): void {
    this.choose(this.mode() === 'dark' ? 'light' : 'dark');
  }

  choose(selection: ThemeSelection): void {
    this.selection.set(selection);
    this.apply(selection);
    try {
      this.window?.localStorage.setItem(preferenceKey, selection);
    } catch { /* Storage can be unavailable. */ }
  }

  private resolve(selection: ThemeSelection): Theme {
    return selection === 'system' ? (this.systemTheme?.matches ? 'dark' : 'light') : selection;
  }

  private apply(selection: ThemeSelection): void {
    const mode = this.resolve(selection);
    this.mode.set(mode);
    this.document.documentElement.dataset['theme'] = mode;
  }

  private readPreference(): ThemeSelection {
    try {
      const value = this.window?.localStorage.getItem(preferenceKey);
      return value === 'light' || value === 'dark' || value === 'system' ? value : 'light';
    } catch { return 'light'; }
  }
}

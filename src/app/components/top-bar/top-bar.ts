import { Component } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { ThemeToggleComponent } from '../theme-toggle/theme-toggle';

@Component({
  selector: 'app-top-bar',
  imports: [MatIconModule, ThemeToggleComponent],
  templateUrl: './top-bar.html',
  styleUrl: './top-bar.scss',
})
export class TopBarComponent {}

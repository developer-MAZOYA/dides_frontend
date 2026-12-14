import { ThemeToggleComponent } from '../../components/theme-toggle/theme-toggle';
import { MatIconModule } from '@angular/material/icon';
import { Component, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { homePathFor } from '../../services/session.store';

@Component({
  selector: 'app-login',
  imports: [ThemeToggleComponent, MatIconModule, ReactiveFormsModule, RouterLink],
  templateUrl: './login.html',
  styleUrl: './login.scss',
})
export class LoginComponent {
  readonly showPassword = signal(false);
  private fb = inject(FormBuilder).nonNullable;
  private auth = inject(AuthService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  form = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });

  loading = signal(false);
  error = signal<string | null>(null);

  submit(): void {
    if (this.loading()) return;
    const emailControl = this.form.controls.email;
    emailControl.setValue(emailControl.value.trim());
    this.error.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const { email, password } = this.form.getRawValue();
    this.loading.set(true);

    this.auth.login(email, password).subscribe({
      next: session => {
        this.loading.set(false);
        const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
        const target =
          returnUrl && (returnUrl === '/dashboard' || returnUrl.startsWith('/dashboard/')) ? returnUrl : homePathFor(session.role);
        this.router.navigateByUrl(target);
      },
      error: (err: HttpErrorResponse) => {
        this.loading.set(false);
        if (err.status === 0) {
          this.error.set('The sign-in service is unavailable. Please try again shortly.');
        } else if (err.status === 401 || err.status === 403) {
          this.error.set('Invalid email or password.');
        } else {
          this.error.set('Sign-in failed. Please try again.');
        }
      },
    });
  }
}
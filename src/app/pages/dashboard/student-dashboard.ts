import { Registration, RegistrationService } from '../../services/registration.service';
import { MatIconModule } from '@angular/material/icon';
import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AcademicResult, AcademicStanding, AcademicSubject } from '../../models/academic.models';
import { AcademicService } from '../../services/academic.service';

@Component({
  selector: 'app-student-dashboard',
  imports: [MatIconModule, DatePipe, DecimalPipe, RouterLink],
  templateUrl: './student-dashboard.html',
  styleUrl: './student-dashboard.scss',
})
export class StudentDashboardComponent implements OnInit {
  private readonly api = inject(AcademicService);
  private readonly registration = inject(RegistrationService);
  readonly profile = signal<Registration | null>(null);
  readonly registrationError = signal(false);
  readonly registrationLabels: Record<Registration['state'], string> = {
    AWAITING_FINANCE: 'Awaiting finance review',
    BALANCE_DUE: 'Balance due',
    READY: 'Ready to register',
    REGISTERED: 'Registered',
  };
  readonly room = signal<{ room?: string; bed?: string } | null>(null);
  readonly registered = signal<boolean | null>(null);
  readonly subjects = signal<AcademicSubject[] | null>(null);
  readonly results = signal<AcademicResult[] | null>(null);
  readonly standing = signal<AcademicStanding | null>(null);
  readonly errors = signal<string[]>([]);
  readonly creditLoad = computed(() => this.subjects()?.reduce((sum, subject) => sum + subject.credits, 0));

  ngOnInit(): void {
    this.loadRegistration();
  }

  loadRegistration(): void {
    this.registrationError.set(false);
    this.registration.mine().subscribe({
      next: registration => {
        this.profile.set(registration);
        const active = registration.state === 'REGISTERED';
        this.registered.set(active);
        if (active) this.refresh();
      },
      error: error => {
        if (error.status === 404) this.registered.set(false);
        else this.registrationError.set(true);
      },
    });
  }

  refresh(): void {
    if (!this.registered()) return;
    this.errors.set([]);
    const fail = (label: string) => this.errors.update(errors => [...errors, label]);
    this.api.getMyRoom().subscribe({ next: room => this.room.set(room), error: () => fail('accommodation') });
    this.api.getMySubjects().subscribe({ next: subjects => this.subjects.set(subjects), error: () => fail('registered subjects') });
    this.api.getMyHistory().subscribe({ next: results => this.results.set(results), error: () => fail('results') });
    this.api.getMyGpa().subscribe({ next: standing => this.standing.set(standing), error: () => fail('academic standing') });
  }
}

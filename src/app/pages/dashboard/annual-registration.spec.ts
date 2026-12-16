import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AuthService } from '../../services/auth.service';
import { Registration, RegistrationService } from '../../services/registration.service';
import { StudentReportsService } from '../../services/student-reports.service';
import { AnnualRegistrationComponent } from './annual-registration';

const student: Registration = {
  id: 1, name: 'Sample student', email: 'student@example.test', programme: 'Agriculture', yearOfStudy: 1,
  startsOn: '2026-09-01', expiresOn: '2027-09-01', state: 'BALANCE_DUE', registrationNumber: null,
  finance: { baseDue: 300, amountDue: 300, amountPaid: 50, registrationFee: 25, tuitionFee: 275, reference: 'R1' },
  charges: [], photoUploaded: false, certificatesVerified: false,
};

describe('annual registration steps', () => {
  it('opens at payment, shows both fees, and keeps completion disabled until cleared', () => {
    TestBed.configureTestingModule({
      imports: [AnnualRegistrationComponent],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { data: {} } } },
        { provide: AuthService, useValue: { can: () => false } },
        { provide: RegistrationService, useValue: { mine: () => of(student) } },
        { provide: StudentReportsService, useValue: {} },
      ],
    });
    const fixture = TestBed.createComponent(AnnualRegistrationComponent);
    fixture.detectChanges();

    const page: HTMLElement = fixture.nativeElement;
    expect(page.querySelector('[aria-current="step"]')?.textContent).toContain('Payment');
    expect(page.textContent).toContain('Registration fee');
    expect(page.textContent).toContain('Tuition fee');
    expect(page.textContent).toContain('TZS 250.00');

    const finalStep = [...page.querySelectorAll('nav button')]
      .find(button => button.textContent.includes('Complete registration')) as HTMLButtonElement;
    finalStep.click();
    fixture.detectChanges();
    const complete = [...page.querySelectorAll<HTMLButtonElement>('section button')]
      .find(button => button.textContent.trim() === 'Complete registration');
    expect(complete?.disabled).toBe(true);
  });
});

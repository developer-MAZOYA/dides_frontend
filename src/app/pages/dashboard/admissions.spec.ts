import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AuthService } from '../../services/auth.service';
import { AdmissionReviewComponent } from './admission-review';
import { AdmissionsListComponent } from './admissions-list';

const api = 'http://localhost:9090/api/admissions';
const submitted = {
  admissionId: '9007199254740993',
  applicationNumber: 'DIDES-42',
  status: 'SUBMITTED',
  submittedAt: '2026-12-11T12:30:00',
  personalInfo: { firstname: 'Sample', lastname: 'Applicant', homeAddress: 'Dodoma, House 12A' },
  nextOfKin: { name: 'Sample Guardian' },
  educationBackgrounds: [{
    qualificationType: 'CSEE', subjectResults: '[{"subject":"English","grade":"C"}]',
  }],
  sponsor: { sponsorFullName: 'Sample Sponsor' },
  selectedCourses: [{ priorityOrder: 1, course: { courseName: 'Community Development' } }],
  agreeTermsOfDides: true,
};

describe('admissions workspace', () => {
  it('filters the list and links to the full application using the original ID', () => {
    TestBed.configureTestingModule({
      imports: [AdmissionsListComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(AdmissionsListComponent);
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne(api).flush(JSON.stringify([submitted, { admissionId: 2, status: 'DRAFT' }]));
    fixture.componentInstance.setStatus('SUBMITTED');
    fixture.componentInstance.query.set('community');
    fixture.detectChanges();

    const view: HTMLElement = fixture.nativeElement;
    const rows = view.querySelectorAll('tbody tr');
    expect(rows.length).toBe(1);
    expect(rows[0].textContent).toContain('Sample Applicant');
    expect(rows[0].querySelector('a')?.getAttribute('href')).toBe('/dashboard/admissions/9007199254740993');
    http.verify();
  });

  it('resends approved offers from the list and keeps applications visible if sending fails', () => {
    TestBed.configureTestingModule({
      imports: [AdmissionsListComponent],
      providers: [
        provideRouter([]), provideHttpClient(), provideHttpClientTesting(),
        { provide: AuthService, useValue: { role: () => 'ADMIN', can: () => true } },
      ],
    });
    const fixture = TestBed.createComponent(AdmissionsListComponent);
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne(api).flush(JSON.stringify([
      { ...submitted, status: 'APPROVED' }, { admissionId: 2, status: 'CONFIRMED' },
    ]));
    fixture.detectChanges();
    const view: HTMLElement = fixture.nativeElement;
    const buttons = view.querySelectorAll<HTMLButtonElement>('button[aria-label^="Resend admission email"]');
    expect(buttons.length).toBe(1);
    const url = api + '/' + submitted.admissionId + '/resend-approval-email';
    buttons[0].click();
    http.expectOne({ method: 'POST', url })
      .flush({ message: 'Sender unavailable' }, { status: 502, statusText: 'Bad Gateway' });
    fixture.detectChanges();
    expect(view.textContent).toContain('Sender unavailable');
    expect(view.querySelectorAll('tbody tr').length).toBe(2);
    buttons[0].click();
    http.expectOne({ method: 'POST', url }).flush({ message: 'Confirmation email sent.' });
    fixture.detectChanges();
    expect(view.textContent).toContain('Confirmation email sent for DIDES-42.');
    http.verify();
  });

  it('loads submitted sections and saves a rejection from the preview', () => {
    TestBed.configureTestingModule({
      imports: [AdmissionReviewComponent],
      providers: [
        provideRouter([]), provideHttpClient(), provideHttpClientTesting(),
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id: submitted.admissionId })) } },
        { provide: AuthService, useValue: { can: (permission: string) => permission === 'ADMISSION_APPROVE' } },
      ],
    });
    const fixture = TestBed.createComponent(AdmissionReviewComponent);
    const http = TestBed.inject(HttpTestingController);
    http.expectOne(api + '/review/' + submitted.admissionId).flush(submitted);
    fixture.detectChanges();
    const view: HTMLElement = fixture.nativeElement;
    for (const value of ['Sample Applicant', 'Dodoma, House 12A', 'Sample Guardian', 'English', 'Sample Sponsor', 'Community Development']) {
      expect(view.textContent).toContain(value);
    }

    const preview = fixture.componentInstance;
    preview.beginDecision('reject');
    preview.reason.set('Missing entry requirement');
    preview.saveDecision();
    const request = http.expectOne({ method: 'PUT', url: api + '/' + submitted.admissionId + '/reject' });
    expect(request.request.body.reason).toBe('Missing entry requirement');
    request.flush({ status: 'REJECTED', decisionReason: request.request.body.reason });
    fixture.detectChanges();
    expect(view.textContent).toContain('Application rejected.');
    expect(view.textContent).toContain('Missing entry requirement');
    expect(preview.canDecide()).toBe(false);
    http.verify();
  });
});

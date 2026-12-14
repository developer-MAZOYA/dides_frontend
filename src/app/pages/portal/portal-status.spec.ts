import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PortalStatusComponent } from './portal-status';

describe('Portal offer confirmation', () => {
  it('shows the private code and opens registration after confirmation', () => {
    TestBed.configureTestingModule({
      imports: [PortalStatusComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    const url = window.location.href;
    try {
      history.replaceState(null, '', '/portal/status');
      const fixture = TestBed.createComponent(PortalStatusComponent);
      const page: HTMLElement = fixture.nativeElement;
      const http = TestBed.inject(HttpTestingController);

      fixture.componentInstance.form.controls.email.setValue('student@example.test');
      fixture.componentInstance.search();
      http.expectOne('http://localhost:9090/api/admissions/email/student%40example.test')
        .flush({ admissionId: 42, status: 'APPROVED' });
      fixture.detectChanges();
      expect(page.querySelector('.code-field input')).toBeNull();
      fixture.componentInstance.privateAccess.controls.link.setValue('https://example.test/portal/status#offer=test-private-token');
      fixture.componentInstance.showCode();

      const lookup = http.expectOne('http://localhost:9090/api/admissions/confirmation-offer');
      expect(lookup.request.body).toEqual({ accessToken: 'test-private-token' });
      lookup.flush({ admissionId: 42, applicationNumber: 'DIDES-42', status: 'APPROVED', confirmationCode: 'DIDES-CODE' });
      fixture.detectChanges();
      expect(page.querySelector<HTMLInputElement>('.code-field input')?.value).toBe('DIDES-CODE');
      expect(page.textContent).toContain('Copy code');

      const useCode = Array.from(page.querySelectorAll('button')).find(button => button.textContent?.includes('Use this code'));
      useCode?.click();
      fixture.componentInstance.confirmation.controls.password.setValue('example-password');
      fixture.componentInstance.confirm(fixture.componentInstance.found()!);
      const confirm = http.expectOne('http://localhost:9090/api/admissions/42/confirm');
      expect(confirm.request.body.confirmationCode).toBe('DIDES-CODE');
      confirm.flush({ admissionId: 42, status: 'CONFIRMED' });

      fixture.detectChanges();
      expect(page.textContent).toContain('Complete your student registration');
      expect(page.querySelector('.code-field input')).toBeNull();
      http.verify();
    } finally {
      history.replaceState(null, '', url);
      localStorage.removeItem('dides.offer.42');
    }
  });
});

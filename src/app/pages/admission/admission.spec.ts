import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AdmissionComponent } from './admission';

describe('AdmissionComponent', () => {
  it('retrieves NECTA results and fills the education row without a staff session', () => {
    TestBed.configureTestingModule({
      imports: [AdmissionComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });

    const fixture = TestBed.createComponent(AdmissionComponent);
    const component = fixture.componentInstance;
    const http = TestBed.inject(HttpTestingController);
    component.admissionId.set(42);
    component.currentStep.set('education');
    fixture.detectChanges();
    http.expectOne('http://localhost:9090/courses/CoursesAll').flush('[]');

    const page: HTMLElement = fixture.nativeElement;
    expect(page.querySelector('input[formControlName="schoolName"]')).toBeNull();
    expect(page.querySelector('input[formControlName="country"]')).toBeNull();
    expect(page.querySelector('input[formControlName="division"]')).toBeNull();

    const row = component.rows.at(0);
    row.patchValue({ qualificationType: 'CSEE', indexNumber: ' s0000/0001 ', fromYear: 2018, toYear: 2022 });

    const button = fixture.nativeElement.querySelector('.necta-retrieve') as HTMLButtonElement;
    button.click();

    const request = http.expectOne({
      method: 'POST',
      url: 'http://localhost:9090/api/necta/results',
    });
    expect(request.request.body).toEqual({
      examinationType: 'CSEE',
      examinationNumber: 'S0000/0001',
      examinationYear: 2022,
    });
    expect(row.disabled).toBe(true);

    request.flush({
      ...request.request.body,
      found: true,
      schoolName: 'Example Secondary School',
      division: 'II',
      subjects: [],
    });

    fixture.detectChanges();
    expect(page.querySelector('input[formControlName="fromYear"]')).not.toBeNull();
    expect(row.enabled).toBe(true);
    expect(component.nectaLoading()).toBeNull();
    component.saveEducation();
    const save = http.expectOne({
      method: 'PUT',
      url: 'http://localhost:9090/api/admissions/42/education',
    });
    expect(save.request.body[0]).toMatchObject({
      schoolName: 'Example Secondary School',
      country: 'Tanzania',
      division: 'II',
    });
    save.flush({});
    http.verify();
  });

  it('saves complete addresses and clears dependent choices when the region changes', () => {
    TestBed.configureTestingModule({
      imports: [AdmissionComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(AdmissionComponent);
    const component = fixture.componentInstance;
    const http = TestBed.inject(HttpTestingController);
    component.currentStep.set('personal');
    fixture.detectChanges();
    http.expectOne('http://localhost:9090/courses/CoursesAll').flush('[]');

    const form = component.personalForm.controls;
    form.contactAddress.setValue('Previously saved free-form address');
    fixture.detectChanges();
    const page: HTMLElement = fixture.nativeElement;
    const home = page.querySelector('app-address-fields[formControlName="homeAddress"]')!;
    const selects = home.querySelectorAll('select');
    const house = home.querySelector('input')!;
    expect(selects[1].disabled).toBe(true);
    expect(house.disabled).toBe(true);

    const select = (index: number, value: string) => {
      selects[index].value = value;
      selects[index].dispatchEvent(new Event('change'));
      fixture.detectChanges();
    };

    select(0, 'Dodoma');
    select(1, 'Dodoma Cbd');
    select(2, 'Uhuru');
    select(3, 'Kipande');
    expect(form.homeAddress.invalid).toBe(true);
    house.value = '12A';
    house.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(form.homeAddress.value).toBe('Dodoma, Dodoma Cbd, Uhuru, Kipande, 12A');

    select(0, 'Arusha');
    expect(selects[1].value).toBe('');
    expect(selects[2].disabled).toBe(true);
    expect(house.value).toBe('');
    expect(form.homeAddress.invalid).toBe(true);
    expect(form.contactAddress.value).toBe('Previously saved free-form address');
    http.verify();
  });
  it('resumes the server checkpoint and returns to it after saving an earlier section', () => {
    TestBed.configureTestingModule({
      imports: [AdmissionComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(AdmissionComponent);
    const component = fixture.componentInstance;
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http.expectOne('http://localhost:9090/courses/CoursesAll').flush('[]');
    component.resumeForm.setValue({ email: 'applicant@example.test' });
    component.resume();
    const saved = {
      admissionId: 42, applicationNumber: 'DIDES-42', status: 'DRAFT', currentStep: 'course_selection',
      personalInfo: {
        firstname: 'Test', lastname: 'Applicant', email: 'applicant@example.test', dateOfBirth: '2005-01-01',
        sex: 'FEMALE', maritalStatus: 'SINGLE', citizenship: 'Tanzanian', homeAddress: 'Home',
        contactAddress: 'Contact', mobileNumber: '0700000000',
      },
    };
    http.expectOne('http://localhost:9090/api/admissions/email/applicant%40example.test').flush(saved);
    expect(component.currentStep()).toBe('courses');
    expect(component.hasSponsor()).toBe(false);

    component.jumpBack('personal');
    component.personalForm.controls.mobileNumber.setValue('0700000002');
    component.savePersonal();
    const request = http.expectOne('http://localhost:9090/api/admissions/42/personal-info');
    expect(request.request.body.mobileNumber).toBe('0700000002');
    request.flush(saved);
    expect(component.currentStep()).toBe('courses');
    expect(component.checkpoint()).toBe('courses');
    http.verify();
  });

});

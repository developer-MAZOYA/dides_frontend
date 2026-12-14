import { privateApplicationLink, rememberApplicationAccess, savedApplicationAccess } from '../../models/admission-access';
import { TitleCasePipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { FormArray, FormGroup, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Observable, finalize } from 'rxjs';
import { AddressFields } from '../../components/address-fields/address-fields';
import { AdmissionService } from '../../services/admission.service';
import {
  AdmissionSummary,
  Course,
  EducationRow,
  NectaResultResponse,
  SubmittedEducation,
  PersonalInfo,
} from '../../models/admission.models';

import { MatIconModule } from '@angular/material/icon';
import { admissionSteps, applicationStatus, draftStep, type AdmissionStep } from '../../models/admission-progress';

const STEPS = admissionSteps.map(step => step.key);

@Component({
  selector: 'app-admission',
  imports: [ReactiveFormsModule, RouterLink, AddressFields, TitleCasePipe, MatIconModule],
  templateUrl: './admission.html',
  styleUrl: './admission.scss',
})
export class AdmissionComponent implements OnInit {
  private savedEducation: SubmittedEducation[] = [];

  readonly currentYear = new Date().getFullYear();
  readonly nectaLoading = signal<number | null>(null);
  readonly nectaResults = signal<Partial<Record<number, NectaResultResponse>>>({});
  readonly nectaErrors = signal<Partial<Record<number, string>>>({});

  private fb = inject(FormBuilder).nonNullable;
  private api = inject(AdmissionService);
  private route = inject(ActivatedRoute);

  readonly steps = admissionSteps;
  readonly checkpoint = signal<AdmissionStep>('start');
  readonly checkpointIndex = computed(() => STEPS.indexOf(this.checkpoint()));
  readonly savedNotice = signal('');
  readonly savedEmail = signal('');
  readonly privateLink = signal('');
  readonly copiedLink = signal(false);

  async copyPrivateLink(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.privateLink());
      this.copiedLink.set(true);
    } catch {
      this.error.set('Copy the private link from the field and keep it for confirmation.');
    }
  }

  readonly maritalOptions = ['SINGLE', 'MARRIED', 'DIVORCED', 'WIDOWED'];
  readonly sexOptions = ['MALE', 'FEMALE'];
  readonly examinationOptions = [
    { value: 'PSLE', label: 'Primary school — Standard Seven' },
    { value: 'FTNA', label: 'Form Two National Assessment (FTNA)' },
    { value: 'QT', label: 'Qualifying Test (QT)' },
    { value: 'CSEE', label: 'Secondary school — Form IV' },
    { value: 'ACSEE', label: 'Advanced secondary school — Form VI' },
    { value: 'NTA4', label: 'NACTVET — Basic Technician Certificate (NTA 4)' },
    { value: 'NTA5', label: 'NACTVET — Technician Certificate (NTA 5)' },
    { value: 'NTA6', label: 'NACTVET — Ordinary Diploma (NTA 6)' },
  ];
  readonly sponsorTypes = [
    { value: 'government', label: 'Government' },
    { value: 'private', label: 'Private company' },
    { value: 'other', label: 'Other (parent, guardian, organisation or self)' },
  ];
  readonly relationships = ['Parent', 'Sibling', 'Spouse', 'Guardian', 'Other'];

  // Forms
  resumeForm = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
  });

  startForm = this.fb.group({
    firstname: ['', Validators.required],
    lastname: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
  });

  personalForm = this.fb.group({
    firstname: ['', Validators.required],
    lastname: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    disability: [false],
    maritalStatus: ['SINGLE', Validators.required],
    dateOfBirth: ['', Validators.required],
    sex: ['', Validators.required],
    citizenship: ['Tanzanian', Validators.required],
    homeAddress: ['', Validators.required],
    mobileNumber: ['', Validators.required],
    contactAddress: ['', Validators.required],
  });

  kinForm = this.fb.group({
    name: ['', Validators.required],
    mobileNumber: ['', Validators.required],
    residence: ['', Validators.required],
    relationship: ['', Validators.required],
  });

  educationForm = this.fb.group({
    rows: this.fb.array<FormGroup>([this.newEduRow()]),
  });

  // The terms checkbox is on the Review step, not here
  sponsorForm = this.fb.group({
    sponsorType: ['', Validators.required],
    sponsorFullName: ['', Validators.required],
    sponsorPostalAddress: ['', Validators.required],
    sponsorMobileNumber: ['', Validators.required],
    sponsorEmailAddress: ['', [Validators.required, Validators.email]],
    applicantName: ['', Validators.required],
    institutionName: ['', Validators.required],
  });

  // State
  admissionId = signal<number | null>(null);
  applicationNumber = signal<string | null>(null);
  currentStep = signal<AdmissionStep>('start');
  hasSponsor = signal<boolean | null>(null);
  courses = signal<Course[]>([]);
  selectedCourseIds = signal<string[]>([]);
  coursesOpen = signal(false);
  termsAccepted = signal(false);
  saving = signal(false);
  error = signal<string | null>(null);
  completed = signal(false);

  stepIndex = computed(() => STEPS.indexOf(this.currentStep()));

  selectedNames = computed(() => {
    const names = new Map(this.courses().map(course => [course.id, course.name]));
    return this.selectedCourseIds().map(id => names.get(id)).filter(name => name != null);
  });

  get rows(): FormArray {
    return this.educationForm.controls.rows as FormArray;
  }

  ngOnInit() {
    this.api.getCourses().subscribe({
      next: list => {
        this.courses.set(list);
        // Drop selections that no longer match a real course
        const validIds = new Set(list.map(c => c.id));
        this.selectedCourseIds.update(ids => ids.filter(id => validIds.has(id)));
      },
      error: err => {
        console.error('Course list failed:', err);
        this.error.set('Could not load the course list. Check that the backend is running.');
      },
    });

    // Opened from "Continue application" on the status page
    const email = this.route.snapshot.queryParamMap.get('email') ?? history.state?.applicationEmail;
    if (email) {
      this.resumeForm.patchValue({ email });
      this.resume();
    }
  }

  // Continue a draft

  resume() {
    if (this.saving() || !this.valid(this.resumeForm)) return;
    const email = this.normaliseEmail(this.resumeForm.getRawValue().email);

    this.saving.set(true);
    this.error.set(null);

    this.api.findByEmail(email).subscribe({
      next: res => {
        this.saving.set(false);
        this.loadDraft(res);
      },
      error: (err: HttpErrorResponse) => {
        this.saving.set(false);
        if (err.status === 404) {
          this.error.set('No application was found for that email.');
        } else {
          this.error.set(this.messageOf(err));
        }
      },
    });
  }

  private loadDraft(res: AdmissionSummary | null) {
    if (!res) {
      this.error.set('No application was found for that email.');
      return;
    }

    if (applicationStatus(res) !== 'DRAFT') {
      this.error.set('This application has already been submitted and cannot be edited here.');
      return;
    }

    const id = this.extractId(res);
    if (id === null) {
      this.error.set('Found the application but could not read its number. Check the backend response.');
      return;
    }

    this.admissionId.set(id);
    const token = savedApplicationAccess(id);
    this.privateLink.set(token ? privateApplicationLink(token) : '');
    this.applicationNumber.set(res.applicationNumber ?? null);
    this.savedEmail.set(res.personalInfo?.email ?? this.resumeForm.getRawValue().email);

    // Restore personal details, converting the backend timestamp to yyyy-MM-dd
    const p = res.personalInfo;
    if (p) {
      this.personalForm.patchValue({
        firstname: p.firstname ?? '',
        lastname: p.lastname ?? '',
        email: p.email ?? '',
        disability: p.disability ?? false,
        maritalStatus: p.maritalStatus ?? 'SINGLE',
        dateOfBirth: this.toDateInput(p.dateOfBirth),
        sex: p.sex ?? '',
        citizenship: p.citizenship ?? 'Tanzanian',
        homeAddress: p.homeAddress ?? '',
        mobileNumber: p.mobileNumber ?? '',
        contactAddress: p.contactAddress ?? '',
      });
    }

    const pickedIds = [...(res.selectedCourses ?? [])]
      .sort((a, b) => (a.priorityOrder ?? 99) - (b.priorityOrder ?? 99))
      .map(choice => String(choice.course?.id ?? ''))
      .filter(Boolean);
    this.selectedCourseIds.set(pickedIds);

    this.savedEducation = res.educationBackgrounds ?? [];
    this.rows.clear();
    this.nectaResults.set({});
    this.nectaErrors.set({});
    for (const qualification of this.savedEducation) {
      const row = this.newEduRow();
      row.patchValue({
        qualificationType: qualification.qualificationType,
        fromYear: qualification.fromYear,
        toYear: qualification.toYear,
        indexNumber: qualification.indexNumber,
        schoolName: qualification.schoolName ?? '',
      });
      this.rows.push(row);
    }
    if (!this.rows.length) this.rows.push(this.newEduRow());
    this.kinForm.reset(res.nextOfKin ?? {});
    this.sponsorForm.reset(res.sponsor ?? {});
    const next = draftStep(res);
    this.hasSponsor.set(res.sponsor ? true : STEPS.indexOf(next) > STEPS.indexOf('sponsor') ? false : null);

    this.resumeForm.reset();
    this.checkpoint.set(next);
    this.savedNotice.set('Draft restored');
    this.go(next);
  }

  private toDateInput(value: string | null | undefined): string {
    if (!value) return '';
    return value.length >= 10 ? value.slice(0, 10) : value;
  }

  // Navigation

  jumpBack(step: AdmissionStep): void {
    if (!this.saving() && this.nectaLoading() === null && STEPS.indexOf(step) < this.stepIndex()) this.go(step);
  }

  back() {
    if (!this.saving() && this.nectaLoading() === null && this.stepIndex() > 1) {
      this.go(STEPS[this.stepIndex() - 1]);
    }
  }

  private go(step: AdmissionStep) {
    this.error.set(null);
    this.coursesOpen.set(false);
    this.currentStep.set(step);
    requestAnimationFrame(() => document.getElementById('application-section')?.focus());
  }

  // Step actions

  saveStart() {
    if (!this.valid(this.startForm)) return;
    const raw = this.startForm.getRawValue();
    const body = { ...raw, email: this.normaliseEmail(raw.email) };

    this.run(this.api.start(body), res => {
      const id = this.extractId(res);
      if (id === null) {
        this.error.set('The server created the application but did not return its number. Check the backend Start endpoint.');
        return;
      }
      this.admissionId.set(id);
      if (res.applicationAccessToken) {
        rememberApplicationAccess(id, res.applicationAccessToken);
        this.privateLink.set(privateApplicationLink(res.applicationAccessToken));
      }
      this.applicationNumber.set((res as unknown as AdmissionSummary).applicationNumber ?? null);
      this.personalForm.patchValue(body);
      this.advance(res);
    });
  }

  savePersonal() {
    if (!this.valid(this.personalForm)) return;
    const id = this.requireId();
    if (id === null) return;

    const v = this.personalForm.getRawValue();

    // No `id` in the body. The admission is identified by the URL path.
    const body: PersonalInfo = {
      firstname: v.firstname,
      lastname: v.lastname,
      email: v.email,
      disability: v.disability,
      maritalStatus: v.maritalStatus,
      dateOfBirth: v.dateOfBirth,
      sex: v.sex,
      citizenship: v.citizenship,
      homeAddress: v.homeAddress,
      mobileNumber: v.mobileNumber,
      contactAddress: v.contactAddress,
    };

    this.run(this.api.personalInfo(id, body), res => this.advance(res));
  }

  saveKin() {
    if (!this.valid(this.kinForm)) return;
    const id = this.requireId();
    if (id === null) return;

    this.run(this.api.nextOfKin(id, this.kinForm.getRawValue()), res => this.advance(res));
  }

  addRow(): void {
    if (this.rows.length >= 3 || this.nectaLoading() !== null || this.saving()) return;
    this.rows.push(this.newEduRow());
  }

  removeRow(index: number): void {
    if (this.rows.length <= 1 || this.nectaLoading() !== null || this.saving()) return;
    this.rows.removeAt(index);
    this.nectaResults.update(results => this.reindexAfterRemoval(results, index));
    this.nectaErrors.update(errors => this.reindexAfterRemoval(errors, index));
  }

  private reindexAfterRemoval<T>(entries: Partial<Record<number, T>>, removed: number) {
    return Object.fromEntries(Object.entries(entries).flatMap(([key, value]) => {
      const index = Number(key);
      return index === removed ? [] : [[index > removed ? index - 1 : index, value]];
    }));
  }

  examinationPlaceholder(type: string): string {
    if (type === 'PSLE') return 'PS0000000-0001';
    return type === 'QT' ? 'M0104/0001' : 'S0000/0001';
  }

  clearNecta(index: number): void {
    this.nectaResults.update(results => ({ ...results, [index]: undefined }));
    this.nectaErrors.update(errors => ({ ...errors, [index]: undefined }));
  }

  retrieveNecta(index: number): void {
    if (this.nectaLoading() !== null || this.saving()) return;

    const row = this.rows.at(index);
    const { qualificationType, indexNumber, toYear } = row.getRawValue();
    const examinationType = qualificationType === 'CPEE' ? 'PSLE' : qualificationType;
    const examinationNumber = String(indexNumber ?? '').trim().toUpperCase();
    const examinationYear = Number(toYear);

    this.clearNecta(index);
    const showError = (message: string) => {
      this.nectaErrors.update(errors => ({ ...errors, [index]: message }));
    };

    if (examinationType !== 'PSLE' && examinationType !== 'CSEE' && examinationType !== 'ACSEE'
        && examinationType !== 'FTNA' && examinationType !== 'QT') {
      showError('Select your examination type.');
      return;
    }
    if (!examinationNumber) {
      showError('Enter your examination number.');
      return;
    }
    if (!Number.isInteger(examinationYear) || examinationYear < 1980 || examinationYear > this.currentYear) {
      showError('Enter a valid examination year.');
      return;
    }

    this.nectaLoading.set(index);
    row.disable({ emitEvent: false });
    this.api.retrieveNectaResults({
      examinationType,
      examinationNumber,
      examinationYear,
    }).pipe(
      finalize(() => {
        row.enable({ emitEvent: false });
        this.nectaLoading.set(null);
      }),
    ).subscribe({
      next: result => {
        if (!result.found) {
          showError(result.message);
          return;
        }

        row.patchValue({
          indexNumber: result.examinationNumber,
          toYear: result.examinationYear,
        });
        this.nectaResults.update(results => ({ ...results, [index]: result }));
      },
      error: (err: HttpErrorResponse) => {
        showError(this.messageOf(err));
      },
    });
  }

  saveEducation() {
    if (this.nectaLoading() !== null || this.saving()) return;
    if (!this.valid(this.educationForm)) return;
    const id = this.requireId();
    if (id === null) return;

    if (this.rows.getRawValue().some(row => row.qualificationType.startsWith('NTA') && !row.schoolName.trim())) {
      this.error.set('Enter the awarding institution for each NACTVET certificate.');
      return;
    }
    const results = this.nectaResults();
    const rows: SubmittedEducation[] = (this.rows.getRawValue() as EducationRow[]).map((row, index) => {
      const result = results[index];
      if (result) return {
        ...row,
        schoolName: result.schoolName ?? '',
        country: 'Tanzania',
        division: result.division || result.averageGrade || '',
        examinationType: result.examinationType,
        examinationYear: result.examinationYear,
        points: result.points,
        averageGrade: result.averageGrade,
        subjectResults: JSON.stringify(result.subjects),
      };
      const saved = this.savedEducation.find(item =>
        item.qualificationType === row.qualificationType && item.indexNumber === row.indexNumber && item.toYear === row.toYear);
      return {
        ...saved, ...row,
        schoolName: row.qualificationType.startsWith('NTA') ? row.schoolName?.trim() : saved?.schoolName,
      };
    });

    if (rows.some(r => (r.toYear ?? 0) < (r.fromYear ?? 0))) {
      this.error.set('End year cannot be earlier than start year.');
      return;
    }

    this.run(this.api.education(id, rows), res => {
      this.savedEducation = rows;
      this.advance(res);
    });
  }

 saveSponsor() {
  if (!this.valid(this.sponsorForm)) return;
  const id = this.requireId();
  if (id === null) return;

  const raw = this.sponsorForm.getRawValue();
  const body = {
    hasSponsor: true as const,
    sponsor: {
      sponsorType: raw.sponsorType,
      sponsorFullName: raw.sponsorFullName,
      sponsorPostalAddress: raw.sponsorPostalAddress,
      sponsorMobileNumber: raw.sponsorMobileNumber,
      sponsorEmailAddress: raw.sponsorEmailAddress,
      applicantName: raw.applicantName,
      institutionName: raw.institutionName,
    },
  };

  this.run(this.api.sponsor(id, body), res => {
    this.hasSponsor.set(true);
    this.advance(res);
  });
}

skipSponsor() {
  const id = this.requireId();
  if (id === null) return;
  this.run(this.api.sponsor(id, { hasSponsor: false, sponsor: null }), res => {
    this.hasSponsor.set(false);
    this.advance(res);
  });
}

  toggleDropdown() {
    this.coursesOpen.update(open => !open);
  }

  closeDropdown() {
    this.coursesOpen.set(false);
  }

  isSelected(id: string): boolean {
    return this.selectedCourseIds().includes(id);
  }

  toggleCourse(id: string, checked: boolean) {
    this.selectedCourseIds.update(ids =>
      checked ? [...new Set([...ids, id])] : ids.filter(x => x !== id),
    );
  }

  saveCourses() {
    const eligible = new Set([...this.eligibleCourses('NTA'), ...this.eligibleCourses('VETA')].map(course => course.id));
    this.selectedCourseIds.update(ids => ids.filter(id => eligible.has(id)));
    if (this.selectedCourseIds().length === 0) {
      this.error.set('Select at least one course.');
      return;
    }
    const id = this.requireId();
    if (id === null) return;

    this.run(
      this.api.courses(id, { selectedCourseIds: this.selectedCourseIds() }),
      res => this.advance(res),
    );
  }

  // Review and submit

  readonly attachments = signal<Record<string, File>>({});
  readonly documentLabels: Record<string, string> = {
    BIRTH: 'Birth certificate', CSEE: 'Form IV certificate', ACSEE: 'Form VI certificate',
    NTA4: 'Basic Technician Certificate', NTA5: 'Technician Certificate', NTA6: 'Ordinary Diploma certificate',
  };

  requiredDocuments(): string[] {
    const levels = new Set(this.rows.getRawValue().map(row => row.qualificationType));
    if (levels.has('ACSEE')) levels.add('CSEE');
    return ['BIRTH', ...Object.keys(this.documentLabels).filter(type => levels.has(type))];
  }

  setDocument(type: string, input: HTMLInputElement): void {
    this.attachments.update(current => {
      const next = { ...current };
      delete next[type];
      const file = input.files?.[0];
      if (file) next[type] = file;
      return next;
    });
  }

  eligibleCourses(category: 'NTA' | 'VETA'): Course[] {
    const levels = this.rows.getRawValue().map(row => row.qualificationType);
    const diploma = levels.some(level => ['ACSEE', 'NTA4', 'NTA5', 'NTA6'].includes(level));
    return this.courses().filter(course => {
      const type = course.type?.trim().toUpperCase();
      return category === 'VETA'
        ? type === 'VETA' || type === 'SHORT'
        : (type === 'DIPLOMA' && diploma) || (type === 'CERTIFICATE' && (diploma || levels.includes('CSEE')));
    });
  }

  submit() {
    if (!this.termsAccepted()) {
      this.error.set('Please tick the terms and conditions before submitting.');
      return;
    }

    const id = this.requireId();
    if (id === null) return;

    const documents = new FormData();
    documents.append('application', new Blob([JSON.stringify({ agreeTermsOfDides: true })], { type: 'application/json' }));
    for (const type of this.requiredDocuments()) {
      const file = this.attachments()[type];
      if (!file || !file.size || file.size > 2 * 1024 * 1024 || !file.name.toLowerCase().endsWith('.pdf')) {
        this.error.set(`Upload the ${this.documentLabels[type]} as a PDF of at most 2 MB.`);
        return;
      }
      documents.append(type, file);
    }
    this.run(this.api.validate(id), valid => {
      if (!valid) {
        this.error.set('Some sections are incomplete. Please review each step before submitting.');
        return;
      }
      this.run(this.api.submit(id, documents), () => this.completed.set(true));
    });
  }

  private advance(response: AdmissionSummary): void {
    const next = draftStep(response);
    this.checkpoint.set(next);
    this.savedNotice.set('Changes saved');
    this.savedEmail.set(response.personalInfo?.email ?? this.savedEmail());
    this.go(next);
  }

  // Helpers

  bad(form: FormGroup, key: string): boolean {
    const control = form.get(key);
    return !!control && control.invalid && control.touched;
  }

  private newEduRow(): FormGroup {
    return this.fb.group({
      qualificationType: ['', Validators.required],
      fromYear: [null, [Validators.required, Validators.min(1900), Validators.max(this.currentYear)]],
      toYear: [null, [Validators.required, Validators.min(1980), Validators.max(this.currentYear)]],
      indexNumber: ['', Validators.required],
      schoolName: [''],
    });
  }

  private normaliseEmail(value: string): string {
    return value.trim().toLowerCase();
  }

  private valid(form: FormGroup): boolean {
    if (form.invalid) {
      form.markAllAsTouched();
      this.error.set('Complete the highlighted fields to continue.');
      requestAnimationFrame(() => document.querySelector<HTMLElement>('.application-panel .ng-invalid[formControlName]')?.focus());
      return false;
    }
    this.error.set(null);
    return true;
  }

  /** Returns the admission ID, or shows an error and returns null if Start has not run. */
  private requireId(): number | null {
    const id = this.admissionId();
    if (id === null) {
      this.error.set('Start the application first (step 1).');
      this.currentStep.set('start');
      return null;
    }
    return id;
  }

  /** Finds the admission ID in the response, whatever the backend calls it. */
  private extractId(res: unknown): number | null {
    const r = (res ?? {}) as Record<string, unknown>;
    const candidates = ['admissionId', 'id', 'applicationId', 'admission_id'];

    for (const key of candidates) {
      const value = r[key];
      if (typeof value === 'number' && Number.isFinite(value)) {
        return value;
      }
      if (typeof value === 'string' && /^\d+$/.test(value)) {
        return Number(value);
      }
    }

    console.error('Response had no usable ID. Response was:', res);
    return null;
  }

  private run<T>(request: Observable<T>, onSuccess: (res: T) => void) {
    if (this.saving()) return;
    this.saving.set(true);
    this.error.set(null);

    request.subscribe({
      next: res => {
        this.saving.set(false);
        onSuccess(res);
      },
      error: (err: HttpErrorResponse) => {
        this.saving.set(false);
        this.error.set(this.messageOf(err));
      },
    });
  }

  private messageOf(err: HttpErrorResponse): string {
    console.error('Admission request failed:', err.status, err.url, err.error);

    if (err.status === 0) {
      return 'The admissions service is unavailable. Your current entries are still here. Please try again.';
    }

    const body = err.error;

    if (typeof body === 'string' && body.trim()) {
      return body;
    }

    if (body && typeof body === 'object') {
      const msg = body.message ?? body.error ?? body.detail;
      if (typeof msg === 'string' && msg.trim()) {
        return msg;
      }
    }

    return 'The request could not be completed. Please try again.';
  }
}
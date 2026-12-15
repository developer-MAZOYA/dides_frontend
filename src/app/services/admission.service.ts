import { API_URL } from '../api-url';
import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import {
  AdmissionResponse,
  AdmissionSummary,
  PrivateAdmissionOffer,
  Course,
  CourseSelection,
  SubmittedEducation,
  NectaResultRequest,
  NectaResultResponse,
  NextOfKin,
  PersonalInfo,
  Sponsor,
  StartRequest,
} from '../models/admission.models';

/** Body sent to PUT /api/admissions/{id}/sponsor */
export type SponsorStep =
  | { hasSponsor: true; sponsor: Sponsor }
  | { hasSponsor: false; sponsor: null };

interface ProgrammeConfiguration {
  headOfDepartment?: string | null;
  courseName: string;
  courseType: string;
  natureOfCourse: string | null;
  active: boolean;
  isFree: boolean;
}

@Injectable({ providedIn: 'root' })
export class AdmissionService {
  private http = inject(HttpClient);

  private readonly backend = API_URL;
  private readonly api = `${this.backend}/api/admissions`;

  getCourses(includeInactive = false): Observable<Course[]> {
    return this.http
      .get(`${this.backend}/courses/CoursesAll`, { responseType: 'text' })
      .pipe(
        map(raw => {
          const safe = raw.replace(
            /"(courseId|course_id|id)"\s*:\s*(\d{10,})/g,
            '"$1":"$2"',
          );
          const list = JSON.parse(safe) as Array<Record<string, unknown>>;
          return list
            .filter(c => includeInactive || c['active'] !== false)
            .map((c): Course => ({
              id: String(c['courseId'] ?? c['course_id'] ?? c['id'] ?? ''),
              name: String(c['courseName'] ?? c['course_name'] ?? c['name'] ?? 'Unnamed course'),
              type: typeof c['courseType'] === 'string' ? c['courseType'] : undefined,
              nature: typeof c['natureOfCourse'] === 'string' ? c['natureOfCourse'] : undefined,
              headOfDepartment: typeof c['headOfDepartment'] === 'string' ? c['headOfDepartment'] : undefined,
              active: c['active'] !== false,
              free: c['isFree'] === true,
            }))
            .filter(c => c.id !== '');
        }),
      );
  }

  saveProgramme(body: ProgrammeConfiguration, id?: string): Observable<ProgrammeConfiguration & { id: number }> {
    type SavedProgramme = ProgrammeConfiguration & { id: number };
    return id
      ? this.http.put<SavedProgramme>(`${this.backend}/courses/Course-Update/${encodeURIComponent(id)}`, body)
      : this.http.post<SavedProgramme>(`${this.backend}/courses/AddCourse`, body);
  }

  deleteProgramme(id: string): Observable<void> {
    return this.http.delete<void>(`${this.backend}/courses/Course-Delete/${encodeURIComponent(id)}`);
  }

  start(body: StartRequest): Observable<AdmissionResponse> {
    return this.http.post<AdmissionResponse>(`${this.api}/Start`, body);
  }

  findByEmail(email: string): Observable<AdmissionSummary | null> {
    return this.http.get<AdmissionSummary | null>(
      `${this.api}/email/${encodeURIComponent(email)}`,
    );
  }

  personalInfo(id: number, body: PersonalInfo): Observable<AdmissionResponse> {
    return this.http.put<AdmissionResponse>(`${this.api}/${id}/personal-info`, body);
  }

  nextOfKin(id: number, body: NextOfKin): Observable<AdmissionResponse> {
    return this.http.put<AdmissionResponse>(`${this.api}/${id}/next-of-kin`, body);
  }

  retrieveNectaResults(
    body: NectaResultRequest,
  ): Observable<NectaResultResponse> {
    return this.http.post<NectaResultResponse>(`${this.backend}/api/necta/results`, body);
  }

  education(id: number, body: SubmittedEducation[]): Observable<AdmissionResponse> {
    return this.http.put<AdmissionResponse>(`${this.api}/${id}/education`, body);
  }

  // ✅ NEW SHAPE
  sponsor(id: number, body: SponsorStep): Observable<AdmissionResponse> {
    return this.http.put<AdmissionResponse>(`${this.api}/${id}/sponsor`, body);
  }

  courses(id: number, body: CourseSelection): Observable<AdmissionResponse> {
    return this.http.put<AdmissionResponse>(`${this.api}/${id}/courses`, body);
  }

  validate(id: number): Observable<boolean> {
    return this.http.get<boolean>(`${this.api}/${id}/validate`);
  }

  review(id: string): Observable<AdmissionSummary> {
    return this.http.get<AdmissionSummary>(`${this.api}/review/${encodeURIComponent(id)}`);
  }

  listAll(): Observable<AdmissionSummary[]> {
    return this.http.get(`${this.api}`, { responseType: 'text' }).pipe(
      map(raw => {
        const safe = raw.replace(/"(\w*[iI]d|\w*Id)"\s*:\s*(\d{10,})/g, '"$1":"$2"');
        return JSON.parse(safe) as AdmissionSummary[];
      }),
    );
  }

  downloadAttachment(id: string, type: string): Observable<Blob> {
    return this.http.get(`${this.api}/review/${encodeURIComponent(id)}/attachments/${encodeURIComponent(type)}`, { responseType: 'blob' });
  }

  submit(id: number, body: FormData): Observable<AdmissionResponse> {
    return this.http.post<AdmissionResponse>(`${this.api}/${id}/submit`, body);
  }

  // ---------------- STAFF DECISION ----------------

  approve(id: number | string, reason?: string): Observable<AdmissionResponse> {
    return this.http.put<AdmissionResponse>(`${this.api}/${id}/approve`, {
      reason: reason ?? null,
    });
  }

  confirmationOffer(accessToken: string): Observable<PrivateAdmissionOffer> {
    return this.http.post<PrivateAdmissionOffer>(`${this.api}/confirmation-offer`, { accessToken });
  }

  confirmationLink(id: string): Observable<{ accessToken: string }> {
    return this.http.post<{ accessToken: string }>(`${this.api}/${encodeURIComponent(id)}/confirmation-link`, {});
  }

  resendApproval(id: string, channel: 'email' | 'sms'): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.api}/${encodeURIComponent(id)}/resend-approval-${channel}`, {});
  }

  reject(id: number | string, reason: string): Observable<AdmissionResponse> {
    return this.http.put<AdmissionResponse>(`${this.api}/${id}/reject`, { reason });
  }

  // ---------------- APPLICANT CONFIRMATION ----------------

  confirm(id: number, confirmationCode: string, password: string): Observable<AdmissionResponse> {
    return this.http.post<AdmissionResponse>(`${this.api}/${id}/confirm`, {
      confirmationCode,
      password,
    });
  }
}
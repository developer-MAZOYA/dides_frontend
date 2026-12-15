import { StudentAssessment } from '../models/academic.models';
import { API_URL } from '../api-url';
import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { AcademicResult, AcademicStanding, AcademicSubject, ProgressionPolicy, ProgressionResult, StudentDirectoryEntry } from '../models/academic.models';
import { SessionStore } from './session.store';

export interface PendingStudentProfile {
  id: string | number;
  userId: string | number;
  courseId: string | number;
  firstname?: string;
  lastname?: string;
  programme?: string;
}

interface GradingStudentProfile {
  id: number | string;
  courseId: number | string;
  registrationNumber: string;
  currentSemester: number;
  firstname?: string;
  lastname?: string;
  programme?: string;
}

@Injectable({ providedIn: 'root' })
export class AcademicService {
  private http = inject(HttpClient);
  private store = inject(SessionStore);
  private api = `${API_URL}/api`;

  private headers() {
    return new HttpHeaders({ 'Authorization': `Bearer ${this.store.token()}` });
  }

  // --- ADMIN: SUBJECTS ---
  getSubjectsByCourse(courseId: number | string): Observable<any[]> {
    return this.http.get<any[]>(`${this.api}/subjects/course/${courseId}`, { headers: this.headers() });
  }
  createSubject(data: any): Observable<any> {
    return this.http.post(`${this.api}/subjects`, data, { headers: this.headers() });
  }
  updateSubject(id: string | number, data: Omit<AcademicSubject, 'id'>) {
    return this.http.put<AcademicSubject>(`${this.api}/subjects/${id}`, data, { headers: this.headers() });
  }
  deleteSubject(id: number | string): Observable<any> {
    return this.http.delete(`${this.api}/subjects/${id}`, { headers: this.headers() });
  }

  // --- ADMIN: ASSESSMENTS ---
  getAssessmentsBySubject(subjectId: number | string): Observable<any[]> {
    return this.http.get<any[]>(`${this.api}/assessments/subject/${subjectId}`, { headers: this.headers() });
  }
  createAssessment(data: any): Observable<any> {
    return this.http.post(`${this.api}/assessments`, data, { headers: this.headers() });
  }

  updateAssessment(id: string | number, data: { name: string; type: string; maxScore: number; weight: number; dateGiven: string }) {
    return this.http.put(`${this.api}/assessments/${id}`, data, { headers: this.headers() });
  }
  deleteAssessment(id: string | number) {
    return this.http.delete<void>(`${this.api}/assessments/${id}`, { headers: this.headers() });
  }

  getStudentDirectory(): Observable<StudentDirectoryEntry[]> {
    return this.http.get<StudentDirectoryEntry[]>(`${this.api}/student-profiles/directory`, { headers: this.headers() });
  }

  getPendingProfiles() {
    return this.http.get<PendingStudentProfile[]>(`${this.api}/student-profiles/pending`, { headers: this.headers() });
  }

  createStudentProfile(userId: string, courseId: string) {
    return this.http.post<PendingStudentProfile>(`${this.api}/student-profiles`, {
      user: { id: userId }, course: { id: courseId },
    }, { headers: this.headers() });
  }

  updatePendingProfile(id: string | number, courseId: string) {
    return this.http.put<PendingStudentProfile>(`${this.api}/student-profiles/pending/${id}`, { courseId }, { headers: this.headers() });
  }

  deletePendingProfile(id: string | number) {
    return this.http.delete<void>(`${this.api}/student-profiles/pending/${id}`, { headers: this.headers() });
  }

  getStudentProfiles(): Observable<GradingStudentProfile[]> {
    return this.http.get<GradingStudentProfile[]>(
      `${this.api}/student-profiles`, { headers: this.headers() });
  }

  // --- ADMIN: GRADES ---
  getGpaSummary(year?: string, semester?: string): Observable<{ subjects: number; credits: number; qualityPoints: number; gpa: number | null }> {
    const params: Record<string, string> = {};
    if (year) params['year'] = year;
    if (year && semester) params['semester'] = semester;
    return this.http.get<{ subjects: number; credits: number; qualityPoints: number; gpa: number | null }>(
      `${this.api}/academic/gpa/summary`, { headers: this.headers(), params },
    );
  }

  getMyRoom(): Observable<{ room?: string; bed?: string }> {
    return this.http.get<{ room?: string; bed?: string }>(
      `${this.api}/departments/student/accommodation`, { headers: this.headers() },
    );
  }

  progressionPolicy(): Observable<ProgressionPolicy | null> {
    return this.http.get<ProgressionPolicy | null>(`${this.api}/academic/progression-policy`, { headers: this.headers() });
  }

  saveProgressionPolicy(policy: ProgressionPolicy): Observable<ProgressionPolicy> {
    return this.http.put<ProgressionPolicy>(`${this.api}/academic/progression-policy`, policy, { headers: this.headers() });
  }

  getSubjectResult(subjectId: string, studentId: string, year: number, semester: number): Observable<ProgressionResult | null> {
    return this.http.get<ProgressionResult | null>(`${this.api}/academic/subject-result/${subjectId}`, {
      headers: this.headers(), params: { studentId, year, semester },
    });
  }

  supplementary(subjectId: string, studentId: string, year: number, semester: number, percentage: number): Observable<ProgressionResult> {
    return this.http.put<ProgressionResult>(`${this.api}/academic/subject-result/${subjectId}/supplementary`, { percentage }, {
      headers: this.headers(), params: { studentId, year, semester },
    });
  }

  getGradingYear(): Observable<number> {
    return this.http.get<number>(`${this.api}/academic/grading-year`, { headers: this.headers() });
  }

  getAssessmentScore(assessmentId: string, studentId: string): Observable<{ score?: number }> {
    return this.http.get<{ score?: number }>(
      `${this.api}/assessment-results/assessment/${assessmentId}/student/${studentId}`,
      { headers: this.headers() },
    );
  }
  submitAssessmentResult(data: any): Observable<any> {
    return this.http.post(`${this.api}/assessment-results`, data, { headers: this.headers() });
  }
  calculateFinalGrade(subjectId: number | string, studentId: number | string, year: number, semester: number): Observable<any> {
    return this.http.post(
      `${this.api}/academic/calculate/${subjectId}?studentId=${studentId}&year=${year}&semester=${semester}`, 
      {}, { headers: this.headers() }
    );
  }

  // --- STUDENT: READS ---
  getMySubjects(fullYear = false): Observable<AcademicSubject[]> {
    return this.http.get<AcademicSubject[]>(`${this.api}/academic/my-subjects`, {
      headers: this.headers(),
      params: fullYear ? { fullYear: true } : {},
    });
  }
  getMyAssessments(): Observable<StudentAssessment[]> {
    return this.http.get<StudentAssessment[]>(`${this.api}/academic/my-assessments`, { headers: this.headers() });
  }
  getMyResults(): Observable<any[]> {
    return this.http.get<any[]>(`${this.api}/academic/results`, { headers: this.headers() });
  }
  getMyHistory(): Observable<AcademicResult[]> {
    return this.http.get<AcademicResult[]>(`${this.api}/academic/history`, { headers: this.headers() });
  }
  getMyGpa(): Observable<AcademicStanding> {
    return this.http.get<AcademicStanding>(`${this.api}/academic/gpa`, { headers: this.headers() });
  }
}
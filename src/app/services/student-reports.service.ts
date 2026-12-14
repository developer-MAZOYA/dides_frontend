import { API_URL } from '../api-url';
import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';

export type AcademicDocumentType = 'ONGOING' | 'FINALIST' | 'TRANSCRIPT';

@Injectable({ providedIn: 'root' })
export class StudentReportsService {
  private readonly http = inject(HttpClient);
  private readonly url = `${API_URL}/api/student-reports`;

  statement(studentId: number, year: number) {
    return this.http.get(`${this.url}/${studentId}/statement`, {
      params: { year },
      responseType: 'blob',
    });
  }

  academic(studentId: number | string, type: AcademicDocumentType, year?: number, semester?: number) {
    const params: Record<string, number | string> = { type };
    if (year !== undefined) params['year'] = year;
    if (semester !== undefined) params['semester'] = semester;
    return this.http.get(`${this.url}/${encodeURIComponent(studentId)}/academic`, {
      params,
      responseType: 'blob',
    });
  }

  download(file: Blob, filename: string): void {
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

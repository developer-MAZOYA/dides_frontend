export interface AcademicSubject {
  id: string | number;
  name: string;
  code: string;
  credits: number;
  yearOfStudy: number;
  semester: number;
}

export interface ProgressionPolicy {
  courseworkMin: number;
  examMin: number;
  supplementaryMin: number;
  gpaMin: number;
  scope: 'SEMESTER' | 'ACADEMIC_YEAR' | 'CUMULATIVE';
}

export interface ProgressionResult {
  finalScore: number;
  grade: string;
  gradePoint: number;
  progressionStatus?: string;
  courseworkPercent?: number | null;
  examinationPercent?: number | null;
  supplementaryPercent?: number | null;
}

export interface AcademicResult extends ProgressionResult {
  id: string;
  subjectName: string;
  subjectCode: string;
  credits: number;
  academicYear: number;
  semester: number;
}

export interface AcademicStanding {
  enrolled: boolean;
  year: number;
  semester: number;
  semesterGpa: number;
  progressionStatus?: string;
  cumulativeGpa: number;
  registrationNumber?: string;
  programme?: string;
}

export interface StudentDirectoryEntry {
  registrationNumber: string;
  firstname: string | null;
  lastname: string | null;
  programme: string;
  yearOfStudy: number;
  semester: number;
  enrolledAt: string;
}

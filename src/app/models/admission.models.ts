
export interface AdmissionResponse {
  id?: number;
  admissionId?: number;
  applicationNumber?: string;
  registrationNumber?: string | null;
  status?: string;
  message?: string;
  approvalEmailSent?: boolean;
  applicationAccessToken?: string;
  [key: string]: unknown;
}

export interface PrivateAdmissionOffer {
  admissionId: number;
  applicationNumber: string;
  status: string;
  currentStep?: string;
  email?: string;
  confirmationCode?: string;
}

export interface StartRequest {
  email: string;
  firstname: string;
  lastname: string;
}

export interface PersonalInfo {
  id?: number;
  firstname: string;
  lastname: string;
  disability: boolean;
  maritalStatus: string;
  dateOfBirth: string;
  sex: string;
  citizenship: string;
  homeAddress: string;
  mobileNumber: string;
  email: string;
  contactAddress: string;
}

export interface NextOfKin {
  name: string;
  mobileNumber: string;
  residence: string;
  relationship: string;
}

export interface EducationRow {
  qualificationType: string;
  fromYear: number;
  toYear: number;
  schoolName: string;
  country: string;
  division: string;
  indexNumber: string;
}

export interface Sponsor {
  sponsorType: string;
  sponsorFullName: string;
  sponsorPostalAddress: string;
  sponsorMobileNumber: string;
  sponsorEmailAddress: string;
  applicantName: string;
  institutionName: string;
}

export interface Course {
  headOfDepartment?: string;
  id: string;
  name: string;
  type?: string;
  nature?: string;
  active?: boolean;
  free?: boolean;
}

export interface CourseSelection {
  selectedCourseIds: string[];
}

export interface DraftPersonalInfo {
  id?: number;
  firstname?: string;
  lastname?: string;
  email?: string;
  disability?: boolean;
  maritalStatus?: string | null;
  dateOfBirth?: string | null;
  sex?: string | null;
  citizenship?: string | null;
  homeAddress?: string | null;
  mobileNumber?: string | null;
  contactAddress?: string | null;
}

export interface SubmittedEducation extends Partial<EducationRow> {
  examinationType?: ExaminationType | null;
  examinationYear?: number | null;
  points?: string | null;
  averageGrade?: string | null;
  verificationStatus?: string | null;
  subjectResults?: string | null;
}

export interface SelectedProgramme {
  priorityOrder?: number;
  selectedAt?: string;
  course?: { id?: number | string; courseName?: string; courseType?: string } | null;
}

export interface AdmissionSummary {
  id?: number | string;
  admissionId?: number | string;
  applicationNumber?: string;
  registrationNumber?: string | null;

  personalInfo?: DraftPersonalInfo | null;

  currentStep?: string | null;
  current_step?: string | null;
  status?: string | null;

  createdAt?: string | null;
  attachmentTypes?: string[];
  submittedAt?: string | null;

  nextOfKin?: Partial<NextOfKin> | null;
  educationBackgrounds?: SubmittedEducation[] | null;
  sponsor?: Partial<Sponsor> | null;
  selectedCourses?: SelectedProgramme[] | null;

  hasSponsor?: boolean;
  agreeTermsOfDides?: boolean;

  decisionAt?: string | null;
  decisionBy?: string | null;
  decisionReason?: string | null;

  confirmedAt?: string | null;
  confirmationCode?: string | null;
}

// ========================================
// NECTA EXAMINATION RESULTS
// ========================================

export type ExaminationType =
  | 'PSLE'
  | 'FTNA'
  | 'QT'
  | 'CSEE'
  | 'ACSEE';

export interface NectaResultRequest {
  examinationType: ExaminationType;
  examinationNumber: string;
  examinationYear: number;
}

export interface NectaSubjectResult {
  subject: string;
  grade: string;
}

export interface NectaResultResponse {
  found: boolean;
  verified: boolean;
  verificationStatus: string;
  message: string;

  examinationType: ExaminationType;
  examinationNumber: string;
  examinationYear: number;

  schoolName: string | null;
  division: string | null;
  points: string | null;
  averageGrade: string | null;

  subjects: NectaSubjectResult[];

  source: string;
  sourceUrl: string | null;
}

import { annualRegistrationGuard } from './guards/annual-registration.guard';
import { Routes } from '@angular/router';
import { authGuard, dashboardGuard, permissionGuard, roleGuard } from './guards/auth.guard';
import { PublicLayoutComponent } from './layouts/public-layout';

const admissionsAccess = { permissions: ['ADMISSION_READ'], staffOnly: true };
const loadOperations = () => import('./pages/dashboard/operations-dashboard').then(m => m.OperationsDashboardComponent);

export const routes: Routes = [
  // ============== PUBLIC ==============
  {
    path: '',
    component: PublicLayoutComponent,
    children: [
      { path: '', loadComponent: () => import('./pages/home/home').then(m => m.HomeComponent), title: 'DIDES | Home' },
      { path: 'about', loadComponent: () => import('./pages/about/about').then(m => m.AboutComponent), title: 'About Us | DIDES' },
      { path: 'programmes', loadComponent: () => import('./pages/programmes/programmes').then(m => m.ProgrammesComponent), title: 'Programmes | DIDES' },
      { path: 'news', loadComponent: () => import('./pages/news/news').then(m => m.NewsComponent), title: 'News | DIDES' },
      { path: 'contact', loadComponent: () => import('./pages/contact/contact').then(m => m.ContactComponent), title: 'Contact | DIDES' },
      { path: 'apply', loadComponent: () => import('./pages/apply/apply').then(m => m.ApplyComponent), title: 'Apply | DIDES' },
    ],
  },

  // ============== LOGIN ==============
  {
    path: 'login',
    loadComponent: () => import('./pages/login/login').then(m => m.LoginComponent),
    title: 'Sign in | DIDES',
  },

  // ============== DASHBOARDS ==============
  {
    path: 'dashboard',
    loadComponent: () => import('./pages/dashboard/dashboard-shell').then(m => m.DashboardShellComponent),
    canActivate: [authGuard],
    children: [
      // Redirect /dashboard to role-specific home
      { path: '', pathMatch: 'full', canActivate: [dashboardGuard], children: [] },

      // ---------------- STUDENT ROUTES ----------------
      {
        path: 'student',
        canActivate: [roleGuard],
        data: { roles: ['STUDENT'] },
        loadComponent: () => import('./pages/dashboard/student-dashboard').then(m => m.StudentDashboardComponent),
        title: 'My Dashboard | DIDES',
      },
      {
        path: 'student/registration',
        canActivate: [roleGuard],
        data: { roles: ['STUDENT'] },
        loadComponent: () => import('./pages/dashboard/annual-registration').then(m => m.AnnualRegistrationComponent),
        title: 'Annual Student Registration | DIDES',
      },
      {
        path: 'student/finance',
        canActivate: [roleGuard],
        data: { roles: ['STUDENT'] },
        loadComponent: () => import('./pages/dashboard/student-finance').then(m => m.StudentFinanceComponent),
        title: 'My Finances | DIDES',
      },
      {
        path: 'admin/registration-finance',
        canActivate: [permissionGuard],
        data: { permissions: ['FINANCE_VIEW'], finance: true },
        loadComponent: () => import('./pages/dashboard/annual-registration').then(m => m.AnnualRegistrationComponent),
        title: 'Registration Finance | DIDES',
      },
      {
        path: 'student/academics',
        canActivate: [roleGuard, annualRegistrationGuard],
        data: { roles: ['STUDENT'] },
        loadComponent: () => import('./pages/dashboard/student-academics').then(m => m.StudentAcademicsComponent),
        title: 'My Academic Record | DIDES',
      },

      {
        path: 'academic-office', canActivate: [permissionGuard],
        data: { permissions: ['ACADEMIC_MANAGE'], department: 'academic' },
        loadComponent: () => import('./pages/dashboard/department-workspace').then(m => m.DepartmentWorkspace),
        title: 'Academic Office | DIDES',
      },
      {
        path: 'academic-documents', canActivate: [permissionGuard],
        data: { permissions: ['ACADEMIC_MANAGE'] },
        loadComponent: () => import('./pages/dashboard/academic-documents').then(m => m.AcademicDocumentsComponent),
        title: 'Academic Documents | DIDES',
      },
      {
        path: 'lecturer', canActivate: [permissionGuard],
        data: { permissions: ['SCORE_ASSIGNED'], department: 'lecturer' },
        loadComponent: () => import('./pages/dashboard/department-workspace').then(m => m.DepartmentWorkspace),
        title: 'Lecturer Workspace | DIDES',
      },
      {
        path: 'accommodation', canActivate: [permissionGuard],
        data: { permissions: ['ACCOMMODATION_MANAGE'], department: 'accommodation' },
        loadComponent: () => import('./pages/dashboard/department-workspace').then(m => m.DepartmentWorkspace),
        title: 'Accommodation | DIDES',
      },
      {
        path: 'student/short-courses', canActivate: [roleGuard, annualRegistrationGuard],
        data: { roles: ['STUDENT'] },
        loadComponent: () => import('./pages/dashboard/short-courses').then(m => m.ShortCoursesComponent),
        title: 'Register Free Course | DIDES',
      },
      {
        path: 'short-course-enrolments', canActivate: [permissionGuard],
        data: { permissions: ['ACADEMIC_MANAGE'], staff: true },
        loadComponent: () => import('./pages/dashboard/short-courses').then(m => m.ShortCoursesComponent),
      },
      {
        path: 'student/timetables', canActivate: [roleGuard, annualRegistrationGuard],
        data: { roles: ['STUDENT'], department: 'timetables' },
        loadComponent: () => import('./pages/dashboard/department-workspace').then(m => m.DepartmentWorkspace),
        title: 'Timetables | DIDES',
      },

      // ---------------- ADMIN ROUTES ----------------
      // ⚠️ IMPORTANT: Specific paths MUST come BEFORE the generic 'admin' route
      {
        path: 'admin/subjects',
        canActivate: [permissionGuard],
        data: { permissions: ['COURSE_CREATE'] },
        loadComponent: () => import('./pages/dashboard/manage-subjects').then(m => m.ManageSubjectsComponent),
        title: 'Manage Subjects | DIDES',
      },
      {
        path: 'admin/grades',
        canActivate: [permissionGuard],
        data: { permissions: ['ACADEMIC_MANAGE'] },
        loadComponent: () => import('./pages/dashboard/enter-grades').then(m => m.EnterGradesComponent),
        title: 'Enter Grades | DIDES',
      },
      {
        path: 'admin',
        canActivate: [roleGuard],
        data: { roles: ['ADMIN'] },
        loadComponent: loadOperations,
        title: 'Admin Dashboard | DIDES',
      },

      { path: 'director', canActivate: [roleGuard], data: { roles: ['DIRECTOR'] }, loadComponent: loadOperations, title: 'Director Dashboard | DIDES' },
      { path: 'admissions-office', canActivate: [roleGuard], data: { roles: ['ADMISSIONUSER'] }, loadComponent: loadOperations, title: 'Admissions Dashboard | DIDES' },
      { path: 'staff', canActivate: [roleGuard], data: { roles: ['STAFF'] }, loadComponent: loadOperations, title: 'Staff Dashboard | DIDES' },
      {
        path: 'programmes',
        canActivate: [permissionGuard],
        data: { permissions: ['COURSE_READ'], staffOnly: true },
        loadComponent: () => import('./pages/dashboard/programme-directory').then(m => m.ProgrammeDirectoryComponent),
        title: 'Programme Directory | DIDES',
      },
      {
        path: 'students',
        canActivate: [permissionGuard],
        data: { permissions: ['STUDENT_READ'] },
        loadComponent: () => import('./pages/dashboard/student-directory').then(m => m.StudentDirectoryComponent),
        title: 'Student Directory | DIDES',
      },
      {
        path: 'admissions/:id',
        canActivate: [permissionGuard],
        data: admissionsAccess,
        loadComponent: () => import('./pages/dashboard/admission-review').then(m => m.AdmissionReviewComponent),
        title: 'Application Preview | DIDES',
      },

      // ---------------- SHARED STAFF ROUTES ----------------
      {
        path: 'activity',
        canActivate: [permissionGuard],
        data: { permissions: ['AUDIT_VIEW'] },
        loadComponent: () => import('./pages/dashboard/activity-log').then(m => m.ActivityLogComponent),
        title: 'Activity Log | DIDES',
      },
      {
        path: 'users',
        canActivate: [permissionGuard],
        data: { permissions: ['USER_READ'] },
        loadComponent: () => import('./pages/dashboard/staff-dashboard').then(m => m.StaffDashboardComponent),
        title: 'User Management | DIDES',
      },
      {
        path: 'admissions',
        canActivate: [permissionGuard],
        data: admissionsAccess,
        loadComponent: () => import('./pages/dashboard/admissions-list').then(m => m.AdmissionsListComponent),
        title: 'Admissions | DIDES',
      },
    ],
  },

  // ============== PORTAL ==============
  {
    path: 'portal',
    loadComponent: () => import('./pages/portal/portal-shell').then(m => m.PortalShellComponent),
    children: [
      { path: '', loadComponent: () => import('./pages/portal/portal-dashboard').then(m => m.PortalDashboardComponent), title: 'Admissions Portal | DIDES' },
      { path: 'apply', loadComponent: () => import('./pages/admission/admission').then(m => m.AdmissionComponent), title: 'Apply for Admission | DIDES' },
      { path: 'status', loadComponent: () => import('./pages/portal/portal-status').then(m => m.PortalStatusComponent), title: 'Check Status | DIDES' },
      { path: 'announcements', loadComponent: () => import('./pages/portal/portal-announcements').then(m => m.PortalAnnouncementsComponent), title: 'Announcements | DIDES' },
      { path: 'forms', loadComponent: () => import('./pages/portal/portal-forms').then(m => m.PortalFormsComponent), title: 'Forms & Requirements | DIDES' },
    ],
  },

  { path: 'admission', redirectTo: 'portal/apply', pathMatch: 'full' },
  { path: '**', redirectTo: '' },
];
import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { RegistrationService } from '../services/registration.service';

export const annualRegistrationGuard: CanActivateFn = () => {
  const router = inject(Router);
  const registrationPage = router.createUrlTree(['/dashboard/student/registration']);
  return inject(RegistrationService).mine().pipe(
    map(registration => registration.state === 'REGISTERED' ? true : registrationPage),
    catchError(() => of(registrationPage)),
  );
};

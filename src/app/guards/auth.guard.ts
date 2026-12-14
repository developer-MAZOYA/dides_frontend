import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { SessionStore, homePathFor } from '../services/session.store';

export const authGuard: CanActivateFn = (_route, state) => {
  const store = inject(SessionStore);
  const router = inject(Router);

  if (store.isLoggedIn()) return true;
  return router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
};

export const roleGuard: CanActivateFn = route => {
  const store = inject(SessionStore);
  const router = inject(Router);
  if (!store.isLoggedIn()) return router.createUrlTree(['/login']);

  const allowed = (route.data['roles'] as string[] | undefined) ?? [];
  return !allowed.length || [store.role(), ...store.roles()].some(role => allowed.includes(role))
    ? true
    : router.createUrlTree([homePathFor(store.role())]);
};

export const dashboardGuard: CanActivateFn = () => {
  const store = inject(SessionStore);
  const router = inject(Router);
  return router.createUrlTree([store.isLoggedIn() ? homePathFor(store.role()) : '/login']);
};

export const permissionGuard: CanActivateFn = (route, state) => {
  const store = inject(SessionStore);
  const router = inject(Router);
  if (!store.isLoggedIn()) return router.createUrlTree(['/login']);

  const required = (route.data['permissions'] as string[]) ?? [];
  const home = homePathFor(store.role());
  const allowed = (!route.data['staffOnly'] || store.role() !== 'STUDENT')
    && (!required.length || required.some(permission => store.can(permission)));
  return allowed ? true : router.createUrlTree([state.url.split('?')[0] === home ? '/portal' : home]);
};

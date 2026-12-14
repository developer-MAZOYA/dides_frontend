export function privateApplicationLink(accessToken: string): string {
  const url = new URL('/portal/status', window.location.origin);
  url.hash = new URLSearchParams({ offer: accessToken }).toString();
  return url.href;
}

export function rememberApplicationAccess(id: string | number, token: string): void {
  try { localStorage.setItem(`dides.offer.${id}`, token); } catch { /* Private browsing may disable storage. */ }
}

export function savedApplicationAccess(id: string | number): string | null {
  try { return localStorage.getItem(`dides.offer.${id}`); } catch { return null; }
}

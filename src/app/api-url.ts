const runtime = globalThis as typeof globalThis & {
  DIDES_CONFIG?: { apiUrl?: string };
};

export const API_URL = runtime.DIDES_CONFIG?.apiUrl ?? 'http://localhost:9090';

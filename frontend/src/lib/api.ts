const RAW_API_URL = import.meta.env.VITE_API_URL;

if (!RAW_API_URL) {
  throw new Error('VITE_API_URL is not defined in frontend/.env');
}

const BASE_URL = new URL(RAW_API_URL);

if (BASE_URL.protocol !== 'http:' && BASE_URL.protocol !== 'https:') {
  throw new Error('VITE_API_URL must use http or https');
}

const MUTATING_METHODS = new Set(['POST','PUT','PATCH','DELETE']);

export class ApiError extends Error {
  readonly status: number;
  readonly errors?: Record<string,string[]>;

  constructor(message: string,status: number,errors?: Record<string,string[]>) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errors = errors;
  }
}

function getCookie(name: string): string | null {
  const prefix = `${name}=`;
  for (const part of document.cookie.split(';')) {
    const trimmed = part.trim();
    if (trimmed.startsWith(prefix)) {
      return decodeURIComponent(trimmed.slice(prefix.length));
    }
  }
  return null;
}

function buildTrustedUrl(endpoint: string): string {
  if (!endpoint.startsWith('/') || endpoint.startsWith('//')) {
    throw new Error('Invalid API endpoint path');
  }

  const url = new URL(endpoint,BASE_URL.origin);

  if (url.origin !== BASE_URL.origin) {
    throw new Error('Blocked cross-origin API request');
  }

  return url.toString();
}

export async function ensureCsrfCookie(): Promise<void> {
  const response = await fetch(buildTrustedUrl('/sanctum/csrf-cookie'),{
    method: 'GET',
    credentials: 'include',
    referrerPolicy: 'no-referrer',
    redirect: 'error',
    headers: {
      Accept: 'application/json',
    },
  });

  if (!response.ok) {
    throw new ApiError('Failed to initialize CSRF protection.',response.status);
  }
}

type SafeRequestInit = Omit<RequestInit,'credentials'|'redirect'|'referrerPolicy'>;

export async function apiFetch<T>(
  endpoint: string,
  options: SafeRequestInit = {}
): Promise<T> {
  const method = (options.method ?? 'GET').toUpperCase();
  const url = buildTrustedUrl(endpoint);

  if (MUTATING_METHODS.has(method)) {
    await ensureCsrfCookie();
  }

  const headers = new Headers(options.headers);
  headers.set('Accept','application/json');

  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type','application/json');
  }

  if (MUTATING_METHODS.has(method)) {
    const xsrfToken = getCookie('XSRF-TOKEN');
    if (!xsrfToken) {
      throw new ApiError('Missing CSRF token.',419);
    }
    headers.set('X-XSRF-TOKEN',xsrfToken);
  }

  const response = await fetch(url,{
    ...options,
    method,
    headers,
    credentials: 'include',
    referrerPolicy: 'no-referrer',
    redirect: 'error',
  });

  const contentType = response.headers.get('content-type') ?? '';
  const isJson = contentType.includes('application/json');
  const data = isJson ? await response.json().catch(() => null) : null;

  if (!response.ok) {
    const firstFieldError =
      data?.errors && typeof data.errors === 'object'
        ? (Object.values(data.errors).flat()[0] as string | undefined)
        : undefined;

    throw new ApiError(
      firstFieldError || data?.message || `Request failed (${response.status})`,
      response.status,
      data?.errors
    );
  }

  return data as T;
}

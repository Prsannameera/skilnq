export type AccountRole = 'student' | 'mentor' | 'counsellor' | 'sales_manager' | 'super_admin';
export type AccountUser = { id: number; fullName: string; email: string; role: AccountRole };

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      ...options,
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', ...options.headers },
    });
  } catch {
    throw new Error('Cannot connect to SkilnQ right now. Please try again shortly.');
  }
  const data = await response.json().catch(() => ({}));
  if ([502, 503, 504].includes(response.status) && typeof data.error !== 'string') {
    throw new Error('SkilnQ account service is unavailable. Please try again shortly.');
  }
  if (!response.ok) throw new Error(typeof data.error === 'string' ? data.error : `Request failed (${response.status}).`);
  return data as T;
}

export function post<T>(path: string, body: unknown) {
  return api<T>(path, { method: 'POST', body: JSON.stringify(body) });
}

export function accountDestination(role: AccountRole): string {
  if (role === 'student' || role === 'mentor') return `/dashboard/${role}`;
  return role === 'super_admin' ? '/admin/dashboard' : '/sales/dashboard';
}

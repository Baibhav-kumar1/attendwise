import type { PersistedAppState, UserProfile } from '../types/attendance';

const TOKEN_STORAGE_KEY = 'attendwise_auth_token';

export interface AuthResponse {
  token: string;
  user: UserProfile;
  data?: PersistedAppState | null;
}

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`/api${path}`, {
    ...options,
    headers,
  });

  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(body.error || `Request failed with status ${response.status}`);
  }
  return body as T;
}

export async function checkApiHealth(): Promise<boolean> {
  try {
    const res = await fetch('/api/health');
    return res.ok;
  } catch {
    return false;
  }
}

export async function registerUser(input: {
  name: string;
  email: string;
  password: string;
  institution?: string;
  semester?: string;
}): Promise<AuthResponse> {
  return apiRequest<AuthResponse>('/auth/register', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function loginUser(input: {
  email: string;
  password: string;
}): Promise<AuthResponse> {
  return apiRequest<AuthResponse>('/auth/login', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function requestPasswordRecovery(email: string): Promise<{
  message: string;
  recoveryCode?: string;
}> {
  return apiRequest('/auth/recover', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

export async function resetPassword(input: {
  email: string;
  recoveryCode: string;
  newPassword: string;
}): Promise<{ message: string }> {
  return apiRequest('/auth/reset', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function fetchSession(): Promise<{
  user: UserProfile;
  data: PersistedAppState | null;
}> {
  return apiRequest('/auth/me');
}

export async function saveCloudState(state: PersistedAppState): Promise<{ savedAt: string }> {
  return apiRequest('/data', {
    method: 'PUT',
    body: JSON.stringify({ state }),
  });
}

export async function exportAccountData(): Promise<Record<string, unknown>> {
  return apiRequest('/data/export');
}

export async function deleteAccount(): Promise<{ message: string }> {
  return apiRequest('/account', {
    method: 'DELETE',
  });
}

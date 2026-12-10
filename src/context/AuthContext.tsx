import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { signInWithPopup, signOut } from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase';
import { apiFetch, setMemoryBearerToken } from '../lib/api';
import type { StaffUser } from '../types';

export class AuthError extends Error {
  code?: string;
  email?: string;
  applicantName?: string;

  constructor(message: string, details?: { code?: string; email?: string; applicantName?: string }) {
    super(message);
    this.name = 'AuthError';
    this.code = details?.code;
    this.email = details?.email;
    this.applicantName = details?.applicantName;
  }
}

interface BootstrapPayload {
  ownerName: string;
  ownerEmail: string;
  ownerPassword: string;
  cookName?: string;
  cookEmail?: string;
  cookPassword?: string;
  receptionName?: string;
  receptionEmail?: string;
  receptionPassword?: string;
}

interface AccessRequestOutcome {
  status: string;
  message: string;
}

interface AuthContextValue {
  user: StaffUser | null;
  loading: boolean;
  needsSetup: boolean;
  login: (email: string, password: string) => Promise<StaffUser>;
  loginWithGoogle: () => Promise<StaffUser>;
  requestAccessWithGoogle: (params: {
    name?: string;
    role: 'cook' | 'reception';
  }) => Promise<AccessRequestOutcome>;
  requestAccessWithEmail: (params: {
    name: string;
    email: string;
    password: string;
    role: 'cook' | 'reception';
  }) => Promise<AccessRequestOutcome>;
  bootstrap: (payload: BootstrapPayload) => Promise<StaffUser>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<StaffUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);

  async function refreshSession() {
    try {
      const [statusRes, meRes] = await Promise.all([
        fetch('/api/auth/bootstrap-status', { credentials: 'include' }),
        fetch('/api/auth/me', { credentials: 'include' }),
      ]);

      if (statusRes.ok) {
        const statusData = (await statusRes.json()) as { needsSetup: boolean };
        setNeedsSetup(Boolean(statusData.needsSetup));
      }

      if (meRes.ok) {
        const meData = (await meRes.json()) as { user: StaffUser };
        setUser(meData.user);
      } else {
        setUser(null);
      }
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refreshSession();
  }, []);

  async function login(email: string, password: string): Promise<StaffUser> {
    setMemoryBearerToken(null);
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: JSON.stringify({ email, password }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      user?: StaffUser;
      error?: string;
      code?: string;
    };
    if (!res.ok || !data.user) {
      throw new AuthError(data.error || 'Authentication failed.', { code: data.code, email });
    }
    setUser(data.user);
    setNeedsSetup(false);
    return data.user;
  }

  async function loginWithGoogle(): Promise<StaffUser> {
    setMemoryBearerToken(null);
    const result = await signInWithPopup(auth, googleAuthProvider);
    const idToken = await result.user.getIdToken();
    try {
      const res = await fetch('/api/auth/google-session', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
          Authorization: `Bearer ${idToken}`,
        },
      });
      const data = (await res.json().catch(() => ({}))) as {
        user?: StaffUser;
        error?: string;
        code?: string;
        email?: string;
        name?: string;
      };
      if (!res.ok || !data.user) {
        throw new AuthError(
          data.error || 'Access denied. Ask an existing staff member to verify your email.',
          {
            code: data.code,
            email: data.email || result.user.email || undefined,
            applicantName: data.name || result.user.displayName || undefined,
          }
        );
      }
      setMemoryBearerToken(idToken);
      setUser(data.user);
      setNeedsSetup(false);
      return data.user;
    } catch (err) {
      setMemoryBearerToken(null);
      setUser(null);
      await signOut(auth).catch(() => {});
      throw err;
    }
  }

  async function requestAccessWithGoogle(params: {
    name?: string;
    role: 'cook' | 'reception';
  }): Promise<AccessRequestOutcome> {
    setMemoryBearerToken(null);
    const result = await signInWithPopup(auth, googleAuthProvider);
    const idToken = await result.user.getIdToken();
    try {
      const res = await fetch('/api/auth/request-access', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          name: params.name?.trim() || result.user.displayName || '',
          role: params.role,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        status?: string;
        message?: string;
        error?: string;
      };
      if (!res.ok) {
        throw new AuthError(data.error || 'Unable to submit Google verification request.');
      }
      return {
        status: data.status || 'submitted',
        message:
          data.message ||
          'Verification request submitted. An existing staff member must approve your email before you can sign in.',
      };
    } finally {
      setMemoryBearerToken(null);
      await signOut(auth).catch(() => {});
    }
  }

  async function requestAccessWithEmail(params: {
    name: string;
    email: string;
    password: string;
    role: 'cook' | 'reception';
  }): Promise<AccessRequestOutcome> {
    setMemoryBearerToken(null);
    return apiFetch<AccessRequestOutcome>('/api/auth/request-access', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  }

  async function bootstrap(payload: BootstrapPayload): Promise<StaffUser> {
    setMemoryBearerToken(null);
    const data = await apiFetch<{ user: StaffUser }>('/api/auth/bootstrap', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setUser(data.user);
    setNeedsSetup(false);
    return data.user;
  }

  async function logout(): Promise<void> {
    setMemoryBearerToken(null);
    await apiFetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    await signOut(auth).catch(() => {});
    setUser(null);
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        needsSetup,
        login,
        loginWithGoogle,
        requestAccessWithGoogle,
        requestAccessWithEmail,
        bootstrap,
        logout,
        refreshSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User as FirebaseUser } from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase.ts';
import type { LifestylePrefs, UserAccount, UserProfile } from '../types/roomsync.ts';

interface AuthContextValue {
  user: UserAccount | null;
  profile: UserProfile | null;
  lifestyle: LifestylePrefs | null;
  loading: boolean;
  token: string | null;
  wsEvent: { type: string; [key: string]: unknown } | null;
  apiFetch: <T = unknown>(url: string, init?: RequestInit) => Promise<T>;
  refreshMe: () => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  setSessionToken: (token: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserAccount | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [lifestyle, setLifestyle] = useState<LifestylePrefs | null>(null);
  const [loading, setLoading] = useState(true);
  const [token, setToken] = useState<string | null>(null);
  const [wsEvent, setWsEvent] = useState<{ type: string; [key: string]: unknown } | null>(null);

  const tokenRef = useRef<string | null>(null);
  const firebaseUserRef = useRef<FirebaseUser | null>(null);
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    tokenRef.current = token;
  }, [token]);

  const getActiveToken = useCallback(async (): Promise<string | null> => {
    if (firebaseUserRef.current) {
      const fresh = await firebaseUserRef.current.getIdToken();
      tokenRef.current = fresh;
      setToken(fresh);
      return fresh;
    }
    return tokenRef.current;
  }, []);

  const apiFetch = useCallback(
    async <T = unknown>(url: string, init: RequestInit = {}): Promise<T> => {
      const activeToken = await getActiveToken();
      const headers = new Headers(init.headers);
      if (!headers.has('Content-Type') && init.body && typeof init.body === 'string') {
        headers.set('Content-Type', 'application/json');
      }
      if (activeToken) {
        headers.set('Authorization', `Bearer ${activeToken}`);
      }
      const res = await fetch(url, { ...init, headers });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `Request failed (${res.status})`);
      }
      return data as T;
    },
    [getActiveToken]
  );

  const refreshMe = useCallback(async () => {
    const activeToken = await getActiveToken();
    if (!activeToken) {
      setUser(null);
      setProfile(null);
      setLifestyle(null);
      return;
    }
    try {
      const data = await apiFetch<{
        user: UserAccount;
        profile: UserProfile | null;
        lifestyle: LifestylePrefs | null;
      }>('/api/me');
      setUser(data.user);
      setProfile(data.profile);
      setLifestyle(data.lifestyle);
    } catch {
      setUser(null);
      setProfile(null);
      setLifestyle(null);
    }
  }, [apiFetch, getActiveToken]);

  // Listen to Firebase Auth state (Google Sign-In)
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      firebaseUserRef.current = fbUser;
      if (fbUser) {
        try {
          const idToken = await fbUser.getIdToken();
          tokenRef.current = idToken;
          setToken(idToken);
          await fetch('/api/auth/google-sync', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${idToken}`,
            },
          });
          await refreshMe();
        } catch (err) {
          console.error('Auth state sync error:', err);
        }
      } else if (!tokenRef.current?.startsWith('rs_')) {
        tokenRef.current = null;
        setToken(null);
        setUser(null);
        setProfile(null);
        setLifestyle(null);
      }
      setLoading(false);
    });
    return () => unsub();
  }, [refreshMe]);

  // Real-time WebSocket connection for instant match & chat updates
  useEffect(() => {
    if (!token || !user) {
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      return;
    }

    let closedIntentionally = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    const connect = () => {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/ws?token=${encodeURIComponent(token)}`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onmessage = (event) => {
        try {
          const parsed = JSON.parse(event.data);
          setWsEvent({ ...parsed, _ts: Date.now() });
        } catch {
          // ignore malformed event
        }
      };

      ws.onclose = () => {
        if (!closedIntentionally) {
          reconnectTimer = setTimeout(connect, 3000);
        }
      };
    };

    connect();

    return () => {
      closedIntentionally = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [token, user?.id]);

  const loginWithGoogle = useCallback(async () => {
    const result = await signInWithPopup(auth, googleAuthProvider);
    firebaseUserRef.current = result.user;
    const idToken = await result.user.getIdToken();
    tokenRef.current = idToken;
    setToken(idToken);
    await fetch('/api/auth/google-sync', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
    });
    await refreshMe();
  }, [refreshMe]);

  const setSessionToken = useCallback(
    async (newToken: string) => {
      firebaseUserRef.current = null;
      tokenRef.current = newToken;
      setToken(newToken);
      await refreshMe();
    },
    [refreshMe]
  );

  const logout = useCallback(async () => {
    if (firebaseUserRef.current) {
      await signOut(auth);
    }
    firebaseUserRef.current = null;
    tokenRef.current = null;
    setToken(null);
    setUser(null);
    setProfile(null);
    setLifestyle(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        lifestyle,
        loading,
        token,
        wsEvent,
        apiFetch,
        refreshMe,
        loginWithGoogle,
        setSessionToken,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

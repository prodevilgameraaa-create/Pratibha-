import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { choosePreferredWorkspaceSnapshot } from '../lib/authAndSyncRules.ts';
import {
  changePasswordClient,
  fetchCloudWorkspace,
  fetchCurrentUser,
  loginAccountClient,
  logoutAccountClient,
  registerAccountClient,
  resetPasswordWithRecoveryClient,
  saveCloudWorkspace,
} from '../services/authClient.ts';
import type { AuthUser, SyncStatus } from '../types/pratibha.ts';
import { usePratibhaStore } from './usePratibhaStore.tsx';
import { useSubscription } from './useSubscription.tsx';

interface AuthContextValue {
  user: AuthUser | null;
  authLoading: boolean;
  syncStatus: SyncStatus;
  lastSyncedAt: string | null;
  syncError: string | null;
  register: (payload: {
    email: string;
    password: string;
    displayName?: string;
    role?: 'student' | 'educator';
  }) => Promise<{ user: AuthUser; recoveryCode: string }>;
  login: (payload: { email: string; password: string }) => Promise<AuthUser>;
  logout: () => Promise<void>;
  resetPassword: (payload: {
    email: string;
    recoveryCode: string;
    newPassword: string;
  }) => Promise<void>;
  changePassword: (payload: {
    currentPassword: string;
    newPassword: string;
  }) => Promise<void>;
  syncNow: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { state, localChangeCounter, replaceWorkspaceFromCloud, updateDisplayName } =
    usePratibhaStore();
  const { refreshSubscription } = useSubscription();

  const [user, setUser] = useState<AuthUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('local-only');
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  const stateRef = useRef(state);
  stateRef.current = state;
  const userRef = useRef(user);
  userRef.current = user;
  const syncInFlightRef = useRef(false);

  const pushWorkspaceToCloud = useCallback(async () => {
    if (!userRef.current || syncInFlightRef.current) return;
    syncInFlightRef.current = true;
    setSyncStatus('syncing');
    setSyncError(null);
    try {
      const syncedAt = await saveCloudWorkspace(stateRef.current);
      setLastSyncedAt(syncedAt);
      setSyncStatus('synced');
    } catch (err) {
      setSyncStatus('sync-error');
      setSyncError(
        err instanceof Error
          ? err.message
          : 'Unable to save progress to the server right now. Changes remain saved locally.',
      );
    } finally {
      syncInFlightRef.current = false;
    }
  }, []);

  // Hydrate authenticated session on initial app boot
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const current = await fetchCurrentUser();
        if (!active) return;
        setUser(current);
        if (current) {
          setSyncStatus('syncing');
          const remote = await fetchCloudWorkspace();
          if (!active) return;
          const preferred = choosePreferredWorkspaceSnapshot({
            localState: stateRef.current,
            remoteState: remote,
          });
          if (remote && preferred === remote) {
            replaceWorkspaceFromCloud(remote);
          } else {
            await saveCloudWorkspace(preferred);
          }
          if (current.displayName && !stateRef.current.user?.displayName) {
            updateDisplayName(current.displayName);
          }
          setLastSyncedAt(new Date().toISOString());
          setSyncStatus('synced');
          await refreshSubscription();
        } else {
          setSyncStatus('local-only');
        }
      } catch (err) {
        if (!active) return;
        setSyncStatus(userRef.current ? 'sync-error' : 'local-only');
        setSyncError(
          err instanceof Error ? err.message : 'Unable to check cloud account session.',
        );
      } finally {
        if (active) setAuthLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [refreshSubscription, replaceWorkspaceFromCloud, updateDisplayName]);

  // Debounced cloud sync whenever local workspace state changes while authenticated
  useEffect(() => {
    if (!user || localChangeCounter === 0) return;
    setSyncStatus('syncing');
    const timer = window.setTimeout(() => {
      void pushWorkspaceToCloud();
    }, 900);
    return () => {
      window.clearTimeout(timer);
    };
  }, [user, localChangeCounter, pushWorkspaceToCloud]);

  const register = useCallback(
    async (payload: {
      email: string;
      password: string;
      displayName?: string;
      role?: 'student' | 'educator';
    }) => {
      const res = await registerAccountClient({
        ...payload,
        initialWorkspace: stateRef.current,
      });
      setUser(res.user);
      if (res.user.displayName && !stateRef.current.user?.displayName) {
        updateDisplayName(res.user.displayName);
      }
      setLastSyncedAt(new Date().toISOString());
      setSyncStatus('synced');
      setSyncError(null);
      await refreshSubscription();
      return { user: res.user, recoveryCode: res.recoveryCode };
    },
    [refreshSubscription, updateDisplayName],
  );

  const login = useCallback(
    async (payload: { email: string; password: string }) => {
      const res = await loginAccountClient(payload);
      setUser(res.user);
      const preferred = choosePreferredWorkspaceSnapshot({
        localState: stateRef.current,
        remoteState: res.workspace,
      });
      if (res.workspace && preferred === res.workspace) {
        replaceWorkspaceFromCloud(res.workspace);
      } else {
        await saveCloudWorkspace(preferred);
      }
      if (res.user.displayName && !stateRef.current.user?.displayName) {
        updateDisplayName(res.user.displayName);
      }
      setLastSyncedAt(new Date().toISOString());
      setSyncStatus('synced');
      setSyncError(null);
      await refreshSubscription();
      return res.user;
    },
    [refreshSubscription, replaceWorkspaceFromCloud, updateDisplayName],
  );

  const logout = useCallback(async () => {
    await logoutAccountClient();
    setUser(null);
    setSyncStatus('local-only');
    setSyncError(null);
  }, []);

  const resetPassword = useCallback(
    async (payload: { email: string; recoveryCode: string; newPassword: string }) => {
      await resetPasswordWithRecoveryClient(payload);
    },
    [],
  );

  const changePassword = useCallback(
    async (payload: { currentPassword: string; newPassword: string }) => {
      await changePasswordClient(payload);
    },
    [],
  );

  const syncNow = useCallback(async () => {
    if (!userRef.current) return;
    await pushWorkspaceToCloud();
  }, [pushWorkspaceToCloud]);

  const refreshUser = useCallback(async () => {
    try {
      const current = await fetchCurrentUser();
      setUser(current);
      if (!current) {
        setSyncStatus('local-only');
      }
      await refreshSubscription();
    } catch {
      // Leave current state untouched if refresh fails transiently
    }
  }, [refreshSubscription]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      authLoading,
      syncStatus,
      lastSyncedAt,
      syncError,
      register,
      login,
      logout,
      resetPassword,
      changePassword,
      syncNow,
      refreshUser,
    }),
    [
      user,
      authLoading,
      syncStatus,
      lastSyncedAt,
      syncError,
      register,
      login,
      logout,
      resetPassword,
      changePassword,
      syncNow,
      refreshUser,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}

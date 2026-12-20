import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, updateDoc } from 'firebase/firestore';
import {
  auth,
  authPersistenceReady,
  BOOTSTRAP_SUPER_ADMIN_EMAIL,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';

export type StaffRole = 'super_admin' | 'teacher' | 'clerk';

export interface StaffAccountRecord {
  uid: string;
  email: string;
  displayName: string;
  officialNameBn?: string;
  officialNameEn?: string;
  gmailName?: string;
  designationBn?: string;
  teacherProfileId?: string;
  role: StaffRole;
  active: boolean;
  deleted?: boolean;
  deletedBy?: string;
  deletedAt?: unknown;
  canManageContent?: boolean;
  canManageResults?: boolean;
  canManageAdmissions?: boolean;
  lastLoginAt?: unknown;
  updatedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type AccessStatus =
  | 'signed_out'
  | 'loading'
  | 'authorized'
  | 'unauthorized'
  | 'disabled'
  | 'deleted';

export const DASHBOARD_STORAGE_KEYS = [
  'mka_last_dashboard_tab',
  'mka_last_admin_section',
  'mka_draft_notice',
  'mka_draft_attendance',
  'mka_draft_teacher_profile',
  'mka_draft_result_editor',
  'mka_draft_student_form',
  'mka_results_tab_sub',
] as const;

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  staffProfile: StaffAccountRecord | null;
  role: StaffRole | null;
  accessStatus: AccessStatus;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signOutUser: () => Promise<void>;
  refreshStaffProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [staffProfile, setStaffProfile] = useState<StaffAccountRecord | null>(null);
  const [role, setRole] = useState<StaffRole | null>(null);
  const [accessStatus, setAccessStatus] = useState<AccessStatus>('loading');

  const recordLastLogin = useCallback(async (uid: string) => {
    try {
      await updateDoc(doc(db, 'staffUsers', uid), {
        lastLoginAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Non-fatal: doc may not exist yet (bootstrap admin) or rules may reject
    }
  }, []);

  const resolveStaffAccess = useCallback(
    async (firebaseUser: User | null, recordLogin = false) => {
      if (!firebaseUser) {
        setStaffProfile(null);
        setRole(null);
        setAccessStatus('signed_out');
        return;
      }

      const isBootstrapAdmin =
        firebaseUser.emailVerified &&
        firebaseUser.email?.toLowerCase() === BOOTSTRAP_SUPER_ADMIN_EMAIL.toLowerCase();

      if (!firebaseUser.emailVerified) {
        setStaffProfile(null);
        setRole(null);
        setAccessStatus('unauthorized');
        return;
      }

      const docPath = `staffUsers/${firebaseUser.uid}`;
      try {
        const snap = await getDoc(doc(db, 'staffUsers', firebaseUser.uid));
        if (snap.exists()) {
          const data = snap.data() as StaffAccountRecord;
          setStaffProfile(data);
          if (isBootstrapAdmin) {
            setRole('super_admin');
            setAccessStatus('authorized');
            if (recordLogin) void recordLastLogin(firebaseUser.uid);
          } else if (data.deleted) {
            setRole(null);
            setAccessStatus('deleted');
          } else if (data.active) {
            setRole(data.role);
            setAccessStatus('authorized');
            if (recordLogin) void recordLastLogin(firebaseUser.uid);
          } else {
            setRole(null);
            setAccessStatus('disabled');
          }
        } else if (isBootstrapAdmin) {
          setStaffProfile({
            uid: firebaseUser.uid,
            email: firebaseUser.email ?? BOOTSTRAP_SUPER_ADMIN_EMAIL,
            displayName: firebaseUser.displayName ?? 'Super Admin',
            role: 'super_admin',
            active: true,
            updatedBy: firebaseUser.uid,
          });
          setRole('super_admin');
          setAccessStatus('authorized');
        } else {
          setStaffProfile(null);
          setRole(null);
          setAccessStatus('unauthorized');
        }
      } catch (error) {
        if (isBootstrapAdmin) {
          setRole('super_admin');
          setAccessStatus('authorized');
        } else {
          setStaffProfile(null);
          setRole(null);
          setAccessStatus('unauthorized');
          handleFirestoreError(error, OperationType.GET, docPath);
        }
      }
    },
    [recordLastLogin],
  );

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;

    void authPersistenceReady.then(() => {
      if (!active) return;
      unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
        if (!active) return;
        setUser(nextUser);
        setAccessStatus(nextUser ? 'loading' : 'signed_out');
        try {
          await resolveStaffAccess(nextUser, Boolean(nextUser));
        } catch {
          if (active) setAccessStatus(nextUser ? 'unauthorized' : 'signed_out');
        } finally {
          if (active) setAuthReady(true);
        }
      });
    });

    return () => {
      active = false;
      if (unsubscribe) unsubscribe();
    };
  }, [resolveStaffAccess]);

  const signInWithGoogle = useCallback(async () => {
    await authPersistenceReady;
    await signInWithPopup(auth, googleProvider);
  }, []);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    await authPersistenceReady;
    await signInWithEmailAndPassword(auth, email.trim(), password);
  }, []);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
    try {
      for (const key of DASHBOARD_STORAGE_KEYS) {
        window.localStorage.removeItem(key);
      }
      window.localStorage.removeItem('mka_last_route');
    } catch {
      // Ignore storage access errors
    }
    setStaffProfile(null);
    setRole(null);
    setAccessStatus('signed_out');
  }, []);

  const refreshStaffProfile = useCallback(async () => {
    await resolveStaffAccess(auth.currentUser, false);
  }, [resolveStaffAccess]);

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        staffProfile,
        role,
        accessStatus,
        signInWithGoogle,
        signInWithEmail,
        signOutUser,
        refreshStaffProfile,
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

import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { auth, db, googleProvider } from '../firebase';
import { handleFirestoreError, OperationType } from '../lib/firestoreError';
import { FIELD_LIMITS, UserProfile } from '../types';

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  authReady: boolean;
  isAdmin: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  updateDisplayName: (displayName: string, bio: string) => Promise<void>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const BOOTSTRAP_ADMIN_EMAIL = 'jroaimail@gmail.com';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const ensureUserDocuments = useCallback(async (firebaseUser: User) => {
    const uid = firebaseUser.uid;
    const userRef = doc(db, 'users', uid);
    const privateRef = doc(db, 'users', uid, 'private', 'info');

    try {
      const snap = await getDoc(userRef);
      if (snap.exists()) {
        const data = snap.data() as UserProfile;
        setProfile(data);
        const adminMarker = await getDoc(doc(db, 'admins', uid));
        const hasAdminClaim =
          (firebaseUser.emailVerified &&
            firebaseUser.email === BOOTSTRAP_ADMIN_EMAIL) ||
          data.role === 'admin' ||
          adminMarker.exists();
        setIsAdmin(hasAdminClaim);
      } else {
        const cleanName = (
          firebaseUser.displayName?.trim() ||
          firebaseUser.email?.split('@')[0] ||
          'Community Member'
        ).slice(0, FIELD_LIMITS.displayName.maxLength);

        const newProfile = {
          uid,
          displayName: cleanName,
          bio: '',
          role: 'member' as const,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };

        await setDoc(userRef, newProfile);
        if (firebaseUser.email) {
          await setDoc(privateRef, {
            uid,
            email: firebaseUser.email.slice(0, 254),
            updatedAt: serverTimestamp(),
          });
        }

        setProfile({
          uid,
          displayName: cleanName,
          bio: '',
          role: 'member',
          createdAt: new Date(),
          updatedAt: new Date(),
        });

        const hasBootstrapAdmin =
          firebaseUser.emailVerified &&
          firebaseUser.email === BOOTSTRAP_ADMIN_EMAIL;
        setIsAdmin(hasBootstrapAdmin);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser && firebaseUser.emailVerified) {
        try {
          await ensureUserDocuments(firebaseUser);
        } catch (err) {
          console.error('Failed to sync user profile:', err);
        }
      } else {
        setProfile(null);
        setIsAdmin(false);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, [ensureUserDocuments]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to sign in with Google.';
      if (!message.includes('popup-closed-by-user')) {
        setAuthError('Sign-in did not complete. Please allow popups and try again.');
      }
    }
  }, []);

  const signOutUser = useCallback(async () => {
    setAuthError(null);
    try {
      await signOut(auth);
      setProfile(null);
      setIsAdmin(false);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Unable to sign out right now.'
      );
    }
  }, []);

  const updateDisplayName = useCallback(
    async (displayName: string, bio: string) => {
      if (!user) return;
      const trimmedName = displayName
        .trim()
        .slice(0, FIELD_LIMITS.displayName.maxLength);
      const trimmedBio = bio.trim().slice(0, FIELD_LIMITS.bio.maxLength);
      if (trimmedName.length < FIELD_LIMITS.displayName.minLength) {
        throw new Error('Display name cannot be empty.');
      }
      const userRef = doc(db, 'users', user.uid);
      try {
        await updateDoc(userRef, {
          displayName: trimmedName,
          bio: trimmedBio,
          updatedAt: serverTimestamp(),
        });
        setProfile((prev) =>
          prev
            ? {
                ...prev,
                displayName: trimmedName,
                bio: trimmedBio,
                updatedAt: new Date(),
              }
            : null
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
      }
    },
    [user]
  );

  const clearAuthError = useCallback(() => setAuthError(null), []);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        authReady,
        isAdmin,
        authError,
        signInWithGoogle,
        signOutUser,
        updateDisplayName,
        clearAuthError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}

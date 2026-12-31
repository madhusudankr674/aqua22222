import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { OperationType, auth, db, googleProvider, handleFirestoreError } from '../lib/firebase';

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  mobile?: string;
  locality?: string;
  role: 'citizen' | 'engineer';
}

interface AuthContextValue {
  firebaseUser: User | null;
  profile: UserProfile | null;
  authReady: boolean;
  signingIn: boolean;
  authError: string | null;
  isEngineer: boolean;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);
const ADMIN_EMAIL = 'madhusudankrmk@gmail.com';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isEngineer, setIsEngineer] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setProfile(null);
        setIsEngineer(false);
        setAuthReady(true);
        return;
      }

      try {
        const userRef = doc(db, 'users', user.uid);
        const snap = await getDoc(userRef);
        const isAdminEmail = user.emailVerified && user.email === ADMIN_EMAIL;

        let adminDocExists = false;
        try {
          const adminSnap = await getDoc(doc(db, 'admins', user.uid));
          adminDocExists = adminSnap.exists();
        } catch {
          adminDocExists = false;
        }

        const engineerFlag = isAdminEmail || adminDocExists;
        setIsEngineer(engineerFlag);

        if (snap.exists()) {
          setProfile(snap.data() as UserProfile);
        } else {
          const newProfile = {
            uid: user.uid,
            name: (user.displayName || 'Citizen').slice(0, 100),
            email: (user.email || '').slice(0, 160),
            role: 'citizen' as const,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          try {
            await setDoc(userRef, newProfile);
            setProfile({
              uid: newProfile.uid,
              name: newProfile.name,
              email: newProfile.email,
              role: 'citizen',
            });
          } catch (writeErr) {
            handleFirestoreError(writeErr, OperationType.CREATE, `users/${user.uid}`);
          }
        }
      } catch (err) {
        console.error('Auth profile sync warning:', err);
      } finally {
        setAuthReady(true);
      }
    });

    return unsubscribe;
  }, []);

  const signInWithGoogle = async () => {
    setAuthError(null);
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to sign in with Google.';
      if (msg.includes('popup-closed-by-user')) {
        setAuthError('Sign-in popup was closed before completing login.');
      } else {
        setAuthError(msg);
      }
      throw err;
    } finally {
      setSigningIn(false);
    }
  };

  const signOutUser = async () => {
    await signOut(auth);
  };

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        authReady,
        signingIn,
        authError,
        isEngineer,
        signInWithGoogle,
        signOutUser,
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

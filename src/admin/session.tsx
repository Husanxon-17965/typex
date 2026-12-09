import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { User } from 'firebase/auth';
import { getFirebase } from '../firebase/app';
import { watchUser } from '../firebase/auth';
import { isAdmin } from '../realtime/admins';

export type AdminSession =
  | { status: 'off' }
  | { status: 'loading' }
  | { status: 'signed-out' }
  | { status: 'not-admin'; user: User }
  | { status: 'admin'; user: User };

const SessionContext = createContext<AdminSession>({ status: 'loading' });

export function useAdminSession(): AdminSession {
  return useContext(SessionContext);
}

/** Tracks the signed-in account and whether it is listed in `admins/`. */
export function AdminSessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AdminSession>(() =>
    getFirebase() ? { status: 'loading' } : { status: 'off' },
  );
  useEffect(() => {
    if (!getFirebase()) return;
    let seq = 0;
    const off = watchUser((user) => {
      const mine = ++seq;
      // An anonymous player identity on the same site is not an admin login.
      if (!user || user.isAnonymous) {
        setSession({ status: 'signed-out' });
        return;
      }
      setSession({ status: 'loading' });
      isAdmin(user.uid).then(
        (ok) => mine === seq && setSession(ok ? { status: 'admin', user } : { status: 'not-admin', user }),
        () => mine === seq && setSession({ status: 'not-admin', user }),
      );
    });
    return () => {
      seq++;
      off();
    };
  }, []);
  return <SessionContext.Provider value={session}>{children}</SessionContext.Provider>;
}

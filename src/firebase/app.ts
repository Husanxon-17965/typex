// Firebase init + emulator switch. Only online screens import this, so solo never starts Firebase.
import { initializeApp, type FirebaseApp } from 'firebase/app';
import {
  browserLocalPersistence,
  browserSessionPersistence,
  connectAuthEmulator,
  indexedDBLocalPersistence,
  initializeAuth,
  type Auth,
} from 'firebase/auth';
import { connectDatabaseEmulator, getDatabase, goOffline, goOnline, type Database } from 'firebase/database';
import { readFirebaseEnv } from './config';

export interface FirebaseHandles {
  app: FirebaseApp;
  auth: Auth;
  db: Database;
  useEmulators: boolean;
}

export const EMULATOR_HOST = '127.0.0.1';
export const AUTH_EMULATOR_PORT = 9099;
export const DB_EMULATOR_PORT = 9000;

let handles: FirebaseHandles | null | undefined;

/** The Firebase handles, created on first use. Null when online modes are not configured. */
export function getFirebase(): FirebaseHandles | null {
  if (handles !== undefined) return handles;
  const env = readFirebaseEnv();
  if (!env) {
    handles = null;
    return handles;
  }
  const app = initializeApp(env.config);
  // Emulators: identity per tab (session storage), so three tabs are three players.
  // Production: one identity per browser, kept across restarts.
  const auth = initializeAuth(app, {
    persistence: env.useEmulators
      ? browserSessionPersistence
      : [indexedDBLocalPersistence, browserLocalPersistence],
  });
  const db = getDatabase(app);
  if (env.useEmulators) {
    connectAuthEmulator(auth, `http://${EMULATOR_HOST}:${AUTH_EMULATOR_PORT}`, { disableWarnings: true });
    connectDatabaseEmulator(db, EMULATOR_HOST, DB_EMULATOR_PORT);
  }
  // Leaving the page: drop the connection now, so presence goes offline at once even when the browser
  // keeps the page in its back/forward cache. Coming back from that cache: reconnect.
  window.addEventListener('pagehide', () => goOffline(db));
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) goOnline(db);
  });
  handles = { app, auth, db, useEmulators: env.useEmulators };
  return handles;
}

/** Like getFirebase, but throws: for code that only runs behind an online gate. */
export function requireFirebase(): FirebaseHandles {
  const fb = getFirebase();
  if (!fb) throw new Error('Online modes are not configured');
  return fb;
}

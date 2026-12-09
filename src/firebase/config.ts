// Reads the Firebase web config from Vite env vars. No Firebase SDK import here, so solo mode
// never loads Firebase (init is in src/firebase/app.ts).

export interface FirebaseWebConfig {
  apiKey: string;
  authDomain: string;
  databaseURL: string;
  projectId: string;
  appId: string;
}

export interface FirebaseEnvConfig {
  config: FirebaseWebConfig;
  useEmulators: boolean;
}

type Env = Partial<Record<string, string | boolean | undefined>>;

function str(env: Env, key: string): string {
  const v = env[key];
  return typeof v === 'string' ? v.trim() : '';
}

/** The emulator database with the security rules applied: `<project>-default-rtdb`. */
export function emulatorDatabaseUrl(projectId: string): string {
  return `http://127.0.0.1:9000/?ns=${projectId}-default-rtdb`;
}

/** Returns the config, or null when online modes are not configured. */
export function readFirebaseEnv(env: Env = import.meta.env): FirebaseEnvConfig | null {
  const useEmulators = str(env, 'VITE_USE_EMULATORS').toLowerCase() === 'true';
  const config: FirebaseWebConfig = {
    apiKey: str(env, 'VITE_FIREBASE_API_KEY'),
    authDomain: str(env, 'VITE_FIREBASE_AUTH_DOMAIN'),
    databaseURL: str(env, 'VITE_FIREBASE_DATABASE_URL'),
    projectId: str(env, 'VITE_FIREBASE_PROJECT_ID'),
    appId: str(env, 'VITE_FIREBASE_APP_ID'),
  };
  if (useEmulators) {
    // The emulators accept any values; fall back to the demo project. The database is always the
    // project's default instance: the emulator applies database.rules.json only to that one (any
    // other namespace would run without security rules).
    const projectId = config.projectId || 'demo-typex';
    return {
      useEmulators,
      config: {
        apiKey: config.apiKey || 'demo-key',
        authDomain: config.authDomain || `${projectId}.firebaseapp.com`,
        databaseURL: emulatorDatabaseUrl(projectId),
        projectId,
        appId: config.appId || 'demo-app',
      },
    };
  }
  if (!config.apiKey || !config.databaseURL || !config.projectId || !config.appId) return null;
  return { useEmulators, config };
}

export function isOnlineConfigured(env?: Env): boolean {
  return readFirebaseEnv(env) !== null;
}

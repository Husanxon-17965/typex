// Reads the Firebase web config from Vite env vars. No Firebase SDK import here, so solo mode
// never loads Firebase. (Firebase init itself comes in Phase 3, in src/firebase/app.ts.)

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
    // The emulators accept any values; fall back to the demo project.
    return {
      useEmulators,
      config: {
        apiKey: config.apiKey || 'demo-key',
        authDomain: config.authDomain || 'demo-typex.firebaseapp.com',
        databaseURL: config.databaseURL || 'http://127.0.0.1:9000/?ns=demo-typex',
        projectId: config.projectId || 'demo-typex',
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

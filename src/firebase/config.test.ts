import { describe, expect, it } from 'vitest';
import { isOnlineConfigured, readFirebaseEnv } from './config';

const real = {
  VITE_USE_EMULATORS: 'false',
  VITE_FIREBASE_API_KEY: 'k',
  VITE_FIREBASE_AUTH_DOMAIN: 'x.firebaseapp.com',
  VITE_FIREBASE_DATABASE_URL: 'https://x-default-rtdb.firebaseio.com',
  VITE_FIREBASE_PROJECT_ID: 'x',
  VITE_FIREBASE_APP_ID: '1:2:web:3',
};

describe('readFirebaseEnv', () => {
  it('is not configured without values', () => {
    expect(readFirebaseEnv({})).toBeNull();
    expect(isOnlineConfigured({ VITE_FIREBASE_API_KEY: 'k' })).toBe(false);
  });
  it('reads a real config', () => {
    const r = readFirebaseEnv(real);
    expect(r?.useEmulators).toBe(false);
    expect(r?.config.projectId).toBe('x');
  });
  it('emulator mode works with demo defaults', () => {
    const r = readFirebaseEnv({ VITE_USE_EMULATORS: 'true' });
    expect(r?.useEmulators).toBe(true);
    expect(r?.config.projectId).toBe('demo-typex');
  });
  it('emulator mode always uses the rules-protected default database', () => {
    const r = readFirebaseEnv({ VITE_USE_EMULATORS: 'true', VITE_FIREBASE_DATABASE_URL: 'http://127.0.0.1:9000/?ns=demo-typex' });
    expect(r?.config.databaseURL).toBe('http://127.0.0.1:9000/?ns=demo-typex-default-rtdb');
    // real values left in .env.local: still the demo project the emulators run as
    const r2 = readFirebaseEnv({ ...real, VITE_USE_EMULATORS: 'true' });
    expect(r2?.config.projectId).toBe('demo-typex');
    expect(r2?.config.databaseURL).toBe('http://127.0.0.1:9000/?ns=demo-typex-default-rtdb');
  });
});

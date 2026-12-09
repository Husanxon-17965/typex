import { describe, expect, it } from 'vitest';
import { authErrorMessage, errorCode } from './auth';

describe('auth errors', () => {
  it('maps codes to short messages', () => {
    expect(authErrorMessage('auth/invalid-credential')).toBe('Wrong email or password.');
    expect(authErrorMessage('not-admin')).toBe('This account is not an admin.');
    expect(authErrorMessage('auth/whatever')).toBe('Could not sign in. Try again.');
  });
  it('reads the code from unknown errors', () => {
    expect(errorCode({ code: 'auth/too-many-requests' })).toBe('auth/too-many-requests');
    expect(errorCode(new Error('x'))).toBe('unknown');
    expect(errorCode(null)).toBe('unknown');
  });
});

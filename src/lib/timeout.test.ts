import { describe, expect, it, vi } from 'vitest';
import { withTimeout } from './timeout';

describe('withTimeout', () => {
  it('passes results and errors through', async () => {
    await expect(withTimeout(Promise.resolve(3), 100)).resolves.toBe(3);
    await expect(withTimeout(Promise.reject(new Error('x')), 100)).rejects.toThrow('x');
  });
  it('rejects when too slow', async () => {
    vi.useFakeTimers();
    const p = withTimeout(new Promise(() => undefined), 100);
    vi.advanceTimersByTime(101);
    await expect(p).rejects.toThrow('timeout');
    vi.useRealTimers();
  });
});

import { defineConfig } from 'vitest/config';

// Security rules tests only. They need the database emulator: use `npm run test:rules`.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/rules/**/*.spec.ts'],
    testTimeout: 15_000,
    fileParallelism: false,
  },
});

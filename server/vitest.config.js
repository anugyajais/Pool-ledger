import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    env: { NODE_ENV: 'test', JWT_SECRET: 'test-only-secret-test-only-secret-1234' },
    // The first run may download MongoDB, so the setup hooks get plenty of time.
    hookTimeout: 600_000,
  },
});

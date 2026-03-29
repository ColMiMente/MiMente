import { defineConfig } from 'vitest/config';
import { resolve } from 'path';

/**
 * Vitest Configuration for brain-api (api-bun)
 * Testing framework for TypeScript/Bun API
 */
export default defineConfig({
  test: {
    // Globals (describe, test, expect without imports)
    globals: true,

    // Environment
    environment: 'node',

    // Include patterns
    include: ['**/*.test.ts', '**/*.spec.ts'],

    // Exclude patterns
    exclude: [
      '**/node_modules/**',
      '**/dist/**',
      '**/.git/**'
    ],

    // Coverage configuration
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      exclude: [
        '**/node_modules/**',
        '**/dist/**',
        '**/*.d.ts',
        '**/*.test.ts',
        '**/*.spec.ts',
        'test/**'
      ],
      thresholds: {
        statements: 70,
        branches: 70,
        functions: 70,
        lines: 70
      }
    },

    // Timeouts
    testTimeout: 30000,
    hookTimeout: 10000,

    // Reporters
    reporters: ['default', 'verbose'],

    // Pool configuration for parallelism
    pool: 'forks',
    poolOptions: {
      forks: {
        singleFork: false
      }
    },

    // Mocking
    clearMocks: true,
    restoreMocks: true,

    // Type checking
    typecheck: {
      tsconfig: './tsconfig.json'
    }
  },

  // Resolve aliases to match the source code structure
  resolve: {
    alias: {
      '@': resolve(__dirname, '../../apps/api-bun/src'),
      '@/domain': resolve(__dirname, '../../apps/api-bun/src/domain'),
      '@/application': resolve(__dirname, '../../apps/api-bun/src/application'),
      '@/infrastructure': resolve(__dirname, '../../apps/api-bun/src/infrastructure')
    }
  }
});

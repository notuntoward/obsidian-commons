import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
    test: {
        environment: 'jsdom',
        globals: true,
        setupFiles: ['./tests/setup.ts'],
        include: ['tests/**/*.test.ts'],
        coverage: {
            provider: 'v8',
            include: ['src/**/*.ts'],
            exclude: ['src/testing/**'],
        },
    },
    resolve: {
        alias: {
            obsidian: path.resolve(import.meta.dirname, 'src/testing/obsidian-mock.ts'),
        },
    },
});

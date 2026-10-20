import globals from 'globals';
import tseslint from 'typescript-eslint';

// Popout-window safety: bare `document`, `window`, and `navigator` refer to the
// MAIN window. Library code must derive the window from an element, event, leaf,
// or an explicit parameter. See docs/ARCHITECTURE.md ("Window rules").
const BARE_WINDOW_GLOBALS = ['document', 'window', 'navigator', 'localStorage'].map((name) => ({
    name,
    message: 'Bare main-window global. Use activeWindow/activeDocument, el.ownerDocument, evt.view, or a passed-in Window.',
}));

export default [
    { ignores: ['node_modules/**', 'dist/**', 'coverage/**'] },
    {
        files: ['src/**/*.ts'],
        languageOptions: {
            parser: tseslint.parser,
            parserOptions: { project: './tsconfig.json', tsconfigRootDir: import.meta.dirname },
            globals: { ...globals.browser, ...globals.es2021 },
        },
        plugins: { '@typescript-eslint': tseslint.plugin },
        rules: {
            'no-restricted-globals': ['error', ...BARE_WINDOW_GLOBALS],
            'no-restricted-properties': [
                'error',
                { object: 'window', property: 'setTimeout', message: 'Use win.setTimeout on the owning window.' },
                { object: 'window', property: 'requestAnimationFrame', message: 'Use win.requestAnimationFrame on the owning window.' },
            ],
            '@typescript-eslint/no-explicit-any': 'error',
            '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
            '@typescript-eslint/no-floating-promises': 'error',
        },
    },
    {
        // The test kit deliberately stands in for the whole environment.
        files: ['src/testing/**/*.ts'],
        rules: {
            'no-restricted-globals': 'off',
            '@typescript-eslint/no-explicit-any': 'off',
        },
    },
];

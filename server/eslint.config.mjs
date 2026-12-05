//  reference:
//  https://typescript-eslint.io/getting-started/
//  uused imports: https://safeguard.sh/resources/blog/eslint-plugin-unused-imports

import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';
import prettier from 'eslint-config-prettier/flat';
import globals from 'globals'; // remarks: pre-defined globals setups (official)
import unusedImports from 'eslint-plugin-unused-imports';

export default defineConfig(
  globalIgnores(['dist/', 'build/', 'coverage/', 'logs/', 'src/tests/reports/']),
  {
    files: ['**/*.{js,ts}'],
    extends: [js.configs.recommended, tseslint.configs.recommended],
    //  remarks: handling imcompatible syntax across runtimes, versions, frameworks
    languageOptions: {
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },
    plugins: { 'unused-imports': unusedImports },
    rules: {
      '@typescript-eslint/no-explicit-any': 'warn',
      '@typescript-eslint/no-unused-vars': 'off',
      'unused-imports/no-unused-imports': 'warn',
      'unused-imports/no-unused-vars': [
        'warn',
        {
          vars: 'all',
          varsIgnorePattern: '^_',
          args: 'after-used',
          argsIgnorePattern: '^_',
        },
      ],
    },
  },
  {
    files: ['src/tests/**/*.ts', '**/*.test.ts'],
    //  remarks: handling imcompatible syntax across runtimes, versions, frameworks
    languageOptions: {
      globals: {
        ...globals.browser,
        ...globals.jest,
      },
    },
  },
  prettier
);

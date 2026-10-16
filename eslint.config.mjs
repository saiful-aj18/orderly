import { defineConfig, globalIgnores } from 'eslint/config';
import nextPlugin from '@next/eslint-plugin-next';

export default defineConfig([
  {
    files: ['**/*.{js,jsx}'],

    languageOptions: {
      parserOptions: {
        ecmaFeatures: {
          jsx: true
        }
      }
    },

    plugins: {
      '@next/next': nextPlugin
    },

    settings: {
      next: {
        rootDir: '.'
      }
    },

    rules: {
      ...nextPlugin.configs.recommended.rules
    }
  },

  globalIgnores([
    '.next/**',
    'out/**',
    'build/**',
    'next-env.d.ts'
  ])
]);

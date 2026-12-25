import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

export default defineConfig([
   globalIgnores([
      '.expo/',
      'android/',
      'modules/*/android/build/',
      'dist/',
      'figma_boceto/',
      'ios/',
   ]),
   js.configs.recommended,
   tseslint.configs.recommended,
   {
      files: ['**/*.{ts,tsx}'],
      extends: [reactHooks.configs.flat.recommended],
   },
   {
      rules: {
         'no-console': 'error',
      },
   },
]);

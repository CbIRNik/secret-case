import vueParser from 'vue-eslint-parser';
import tsParser from '@typescript-eslint/parser';

export default [
  {
    files: ['app/**/*.{ts,tsx,vue}'],
    languageOptions: {
      parser: vueParser,
      parserOptions: {
        parser: tsParser,
        ecmaVersion: 'latest',
        sourceType: 'module',
        extraFileExtensions: ['.vue'],
      },
    },
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['~~/core/*', '~/core/*', '!~~/core/registry', '!~/core/registry'],
              message:
                'Do not import from core directly in app. Use $core registry (plugin contract) instead.',
            },
          ],
        },
      ],
    },
  },
];

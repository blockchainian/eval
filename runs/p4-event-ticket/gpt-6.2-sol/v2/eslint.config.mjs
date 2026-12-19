import fs from 'node:fs';
import path from 'node:path';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';
import checkFile from 'eslint-plugin-check-file';

const featuresDir = path.join(import.meta.dirname, 'src/features');
const features = fs.existsSync(featuresDir)
  ? fs
      .readdirSync(featuresDir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
  : [];

const eslintConfig = [
  {
    ignores: ['.next/**', '.next-e2e/**', 'out/**', 'build/**', 'next-env.d.ts', 'mock-api/**', 'scripts/**', 'playwright-report/**', 'test-results/**'],
  },
  ...nextVitals,
  ...nextTs,
  {
    settings: {
      'import/ignore': ['node_modules'],
    },
    rules: {
      'import/no-cycle': ['error', { ignoreExternal: true }],
      'import/no-restricted-paths': [
        'error',
        {
          basePath: import.meta.dirname,
          zones: [
            ...features.map((feature) => ({
              target: `./src/features/${feature}`,
              from: './src/features',
              except: [`./${feature}`],
              message:
                'Features must not import from other features; compose them in src/app or extract shared code.',
            })),
            {
              target: './src/features',
              from: './src/app',
              message:
                'Features must not import from src/app (unidirectional architecture: shared -> features -> app).',
            },
            {
              target: [
                './src/components',
                './src/config',
                './src/hooks',
                './src/lib',
                './src/stores',
                './src/testing',
                './src/types',
                './src/utils',
              ],
              from: ['./src/features', './src/app'],
              message:
                'Shared modules must not import from src/features or src/app.',
            },
          ],
        },
      ],
    },
  },
  {
    plugins: {
      'check-file': checkFile,
    },
    rules: {
      'check-file/filename-naming-convention': [
        'error',
        {
          'src/**/*.{ts,tsx,js,jsx}': 'KEBAB_CASE',
        },
        {
          ignoreMiddleExtensions: true,
        },
      ],
      'check-file/folder-naming-convention': [
        'error',
        {
          'src/app/**/': 'NEXT_JS_APP_ROUTER_CASE',
          'src/!(app)/**/': 'KEBAB_CASE',
          'src/*/': 'KEBAB_CASE',
        },
        {
          ignoreWords: [
            '.well-known',
            '__fixtures__',
            '__snapshots__',
            '__tests__',
          ],
        },
      ],
    },
  },
  {
    files: ['src/**/*.{ts,tsx,js,jsx,mts,cts}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['..', '../*', '../**'],
              message:
                'Use @/ absolute imports instead of parent-directory relative imports.',
            },
          ],
        },
      ],
    },
  },
];

export default eslintConfig;

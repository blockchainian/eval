import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'eslint/config';
import expoConfig from 'eslint-config-expo/flat.js';
import checkFile from 'eslint-plugin-check-file';

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const featuresDir = path.join(rootDir, 'src', 'features');

const sharedLayers = [
  './src/components',
  './src/config',
  './src/hooks',
  './src/lib',
  './src/theme',
  './src/types',
  './src/utils',
];

const sharedRestrictionZones = sharedLayers.flatMap((target) => [
  {
    target,
    from: './src/features',
    message: 'Shared modules must not import from features.',
  },
  {
    target,
    from: './src/screens',
    message: 'Shared modules must not import from screens.',
  },
  {
    target,
    from: './src/app',
    message: 'Shared modules must not import from app routes.',
  },
]);

const featureIsolationZones = (() => {
  if (!fs.existsSync(featuresDir)) {
    return [];
  }

  return fs
    .readdirSync(featuresDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => ({
      target: `./src/features/${entry.name}`,
      from: './src/features',
      except: [`./${entry.name}`],
      message: 'Features must not cross-import from other features.',
    }));
})();

export default defineConfig([
  ...expoConfig,
  {
    ignores: [
      'dist/**',
      '.expo/**',
      'ios/**',
      'android/**',
      'mock-api/**',
      'scripts/**',
      'jest*.js',
      'coverage/**',
      '.scratchpad/**',
    ],
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    plugins: {
      'check-file': checkFile,
    },
    rules: {
      'import/no-cycle': ['error', { ignoreExternal: true }],
      'import/no-restricted-paths': [
        'error',
        {
          zones: [
            ...sharedRestrictionZones,
            {
              target: './src/features',
              from: './src/app',
              message: 'Features must not import from app routes.',
            },
            {
              target: './src/screens',
              from: './src/app',
              message: 'Screens must not import from app routes.',
            },
            ...featureIsolationZones,
          ],
        },
      ],
      'check-file/filename-naming-convention': [
        'error',
        {
          'src/!(app)/**/*.{ts,tsx}': 'KEBAB_CASE',
        },
        { ignoreMiddleExtensions: true },
      ],
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'react-native',
              importNames: ['SafeAreaView'],
              message:
                'Import SafeAreaView from react-native-safe-area-context instead of react-native.',
            },
          ],
          patterns: [
            {
              group: ['../*', '../../*', '../../../*'],
              message:
                'Use @/ path aliases instead of parent-directory relative imports.',
            },
          ],
        },
      ],
    },
  },
]);

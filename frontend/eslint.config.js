import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

const featureNames = ['appearance', 'auth', 'chat']

const featureBoundaryConfigs = featureNames.map((feature) => {
  const others = featureNames.filter((name) => name !== feature)
  return {
    files: [`src/features/${feature}/**/*.{ts,tsx}`],
    rules: {
      'no-restricted-imports': ['error', {
        patterns: [
          {
            group: ['@/features/*/*', '@/app', '@/app/**'],
            message: 'Use feature public exports and keep features independent of app.',
          },
          {
            group: [
              ...others.flatMap((other) => [1, 2, 3].flatMap((depth) => {
                const path = '../'.repeat(depth) + other
                return [path, path + '/**']
              })),
              '../../app', '../../app/**', '../../../app', '../../../app/**',
              '../../features/**', '../../../features/**', '../../../../features/**',
              '../../shared/**', '../../../shared/**',
            ],
            message: 'Use the configured alias for cross-boundary imports.',
          },
        ],
      }],
    },
  }
})

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
    },
  },
  ...featureBoundaryConfigs,
  {
    files: ['src/shared/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': ['error', {
        patterns: [{
          group: [
            '@/features', '@/features/**', '@/app', '@/app/**',
            '../features', '../features/**', '../../features', '../../features/**', '../../../features', '../../../features/**',
            '../app', '../app/**', '../../app', '../../app/**', '../../../app', '../../../app/**',
          ],
          message: 'Shared code cannot depend on features or app.',
        }],
      }],
    },
  },
])

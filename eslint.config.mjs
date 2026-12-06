// Configuração do ESLint (v9, flat config). Rodar: npx eslint .
import globals from 'globals';

export default [
  // themes-config.js e themes-handler.js são trechos de referência descritos no README, não são carregados.
  { ignores: ['dist/**', 'node_modules/**', 'themes-config.js', 'themes-handler.js'] },
  {
    files: ['**/*.js'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'script',
      globals: { ...globals.browser, chrome: 'readonly' },
    },
    rules: {
      'no-undef': 'error',
      'no-redeclare': 'error',
      'no-dupe-keys': 'error',
      'no-unreachable': 'error',
      'no-self-assign': 'error',
      'no-unused-vars': ['warn', { args: 'none', caughtErrors: 'none' }],
    },
  },
  {
    files: ['tests/**/*.js', 'tools/**/*.js'],
    languageOptions: { globals: { ...globals.node } },
  },
];

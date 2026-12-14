import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import globals from 'globals';
import tseslint from 'typescript-eslint';

// T8.73: reglas recomendadas de accesibilidad en modo aviso (warn) para diagnóstico UX sin bloquear CI.
const reglasA11yAviso = Object.fromEntries(
  Object.entries(jsxA11y.flatConfigs.recommended.rules ?? {}).map(([regla, configuracion]) => {
    if (Array.isArray(configuracion)) return [regla, ['warn', ...configuracion.slice(1)]];
    return [regla, configuracion === 'off' || configuracion === 0 ? 'off' : 'warn'];
  }),
);

export default tseslint.config(
  { ignores: ['**/node_modules/', '**/dist/', '**/coverage/', 'pruebas-e2e/capturas/'] },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    languageOptions: { globals: globals.browser },
    plugins: {
      'jsx-a11y': jsxA11y,
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      ...reglasA11yAviso,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      // D-81: los correos de Firebase exponen la apiKey ligada a Gemini; deben enviarse desde la API.
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'firebase/auth',
              importNames: ['sendEmailVerification', 'sendPasswordResetEmail'],
              message:
                'D-81: no uses sendEmailVerification ni sendPasswordResetEmail (exponen apiKey); usa POST /autenticacion/correo-verificacion o /recuperar-clave.',
            },
          ],
        },
      ],
      // D-12 y D-81: nada de HTML sin escapar ni envios de correo directos desde Firebase.
      'no-restricted-syntax': [
        'error',
        {
          selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']",
          message: 'D-12: no se usa dangerouslySetInnerHTML.',
        },
        {
          selector:
            'CallExpression[callee.name=/^(sendEmailVerification|sendPasswordResetEmail)$/], CallExpression[callee.property.name=/^(sendEmailVerification|sendPasswordResetEmail)$/]',
          message:
            'D-81: no llames a sendEmailVerification ni sendPasswordResetEmail; usa los endpoints propios de la API.',
        },
      ],
    },
  },
  {
    files: ['**/*.prueba.{ts,tsx}', 'src/pruebas/firebase-falso.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']",
          message: 'D-12: no se usa dangerouslySetInnerHTML.',
        },
      ],
    },
  },
  {
    files: ['*.config.{ts,mjs}', 'pruebas-e2e/**/*.mjs'],
    languageOptions: { globals: globals.node },
  },
  prettier,
);

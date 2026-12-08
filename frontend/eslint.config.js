import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import prettier from 'eslint-config-prettier';

export default tseslint.config(
    { ignores: ['dist', 'coverage'] },
    {
        files: ['**/*.{ts,tsx}'],
        extends: [js.configs.recommended, ...tseslint.configs.recommended],
        languageOptions: { ecmaVersion: 2023, globals: globals.browser },
        plugins: { 'react-hooks': reactHooks, 'react-refresh': reactRefresh },
        rules: {
            ...reactHooks.configs.recommended.rules,
            'react-refresh/only-export-components': [
                'warn',
                { allowConstantExport: true },
            ],
        },
    },
    {
        files: ['src/{pages,features,app}/**/*.tsx'],
        ignores: ['**/*.test.tsx'],
        rules: {
            'no-restricted-syntax': [
                'error',
                {
                    selector:
                        "CallExpression[callee.name='useEffect'], MemberExpression[property.name='useEffect'], MemberExpression[property.value='useEffect'], ImportSpecifier[imported.name='useEffect']:not([local.name='useEffect'])",
                    message:
                        '화면의 외부 동기화는 해당 기능의 전용 훅에서 관리하세요.',
                },
            ],
        },
    },
    prettier,
);

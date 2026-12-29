import eslint from '@eslint/js';
import prettier from 'eslint-config-prettier';
import perfectionist from 'eslint-plugin-perfectionist';
import reactHooks from 'eslint-plugin-react-hooks';
import unusedImports from 'eslint-plugin-unused-imports';
import tseslint from 'typescript-eslint';

/**
 * @type {import('eslint').Linter.Config[]}
 */
export default [
	eslint.configs.recommended,

	...tseslint.configs.recommended,
	prettier,
	{
		ignores: ['*.config.*',  '**/generated/', 'ios/'],
	},
	{
		languageOptions: {
			parserOptions: {
				projectService: true,
				tsconfigRootDir: import.meta.dirname,
			},
		},
		plugins: {
			perfectionist: perfectionist,
			'react-hooks': reactHooks,
			'unused-imports': unusedImports,
		},
		rules: {
			'no-unreachable': 'warn',
			'perfectionist/sort-imports': ['error', {newlinesBetween: 'never'}],
			'perfectionist/sort-named-imports': 'error',
			'no-async-promise-executor': 'off',
			'react-hooks/exhaustive-deps': 'error',
			'@typescript-eslint/switch-exhaustiveness-check': 'error',
			'@typescript-eslint/no-explicit-any': 'off',
			'@typescript-eslint/no-empty-object-type': 'off',
			'no-restricted-syntax': [
				'error',
				{
					selector: 'JSXAttribute[value.type="JSXExpressionContainer"][value.expression.raw="true"]',
					message: 'Use the shorthand for true boolean props.',
				},
			],
			'no-unused-vars': 'off',
			'@typescript-eslint/no-unused-vars': 'off',
			'unused-imports/no-unused-imports': 'error',
			'unused-imports/no-unused-vars': [
				'warn',
				{
					caughtErrors: 'none',
					vars: 'all',
					varsIgnorePattern: '^_|^[A-Z].*',
					args: 'after-used',
					argsIgnorePattern: '^_',
				},
			],
		},
	},
];

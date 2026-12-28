import React from 'react';

export function EliminationIcon({className}: {className: string}) {
	return (
		<svg
			aria-hidden="true"
			className={className}
			viewBox="0 0 40 40"
			fill="none"
			strokeLinejoin="round"
		>
			<g strokeWidth="1.4">
				<path d="m4 15 7 4v8l-7-4zm9 5 7 4v8l-7-4z" fill="#60a5fa" stroke="#60a5fa" />
				<path d="m22 24 7-4v8l-7 4zm9-5 5-3v8l-5 3z" fill="#2563eb" stroke="#2563eb" />
				<path d="m4 12 7-4 7 4-7 4zm9 5 7-4 7 4-7 4z" fill="#bae6fd" stroke="#bae6fd" />
			</g>
			<path d="m22 5 6-3 6 3-6 3z" fill="#e0f2fe" />
			<path d="m22 5 6 3v7l-6-3z" fill="#60a5fa" />
			<path d="m34 5-6 3v7l6-3z" fill="#2563eb" />
			<path d="m6 27 4 2v5l-4-2zm8 6 3 2v3l-3-2z" fill="#93c5fd" />
		</svg>
	);
}

export function BlitzIcon({className}: {className: string}) {
	return (
		<svg
			aria-hidden="true"
			className={className}
			viewBox="0 0 40 40"
			fill="none"
			strokeLinecap="round"
		>
			<path
				d="M16 10a14 14 0 0 0-3 19m15 1a14 14 0 0 0 3-20"
				stroke="#a78bfa"
				strokeWidth="3.5"
			/>
			<path d="M2 16h9M4 22h4m-1 6h5" stroke="#c4b5fd" strokeWidth="2.5" />
			<path
				d="M29 1 12 22h9l-5 17 16-22h-9z"
				fill="#8b5cf6"
				stroke="#8b5cf6"
				strokeWidth="1.6"
				strokeLinejoin="round"
			/>
			<path d="M29 1 12 22h9l-5 17 10-20h-8z" fill="#ddd6fe" />
		</svg>
	);
}

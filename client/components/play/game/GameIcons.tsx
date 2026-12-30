import React from 'react';

export function DailyScrambleIcon({className}: {className: string}) {
	return (
		<svg aria-hidden="true" className={className} viewBox="0 0 40 40" fill="none">
			<g transform="rotate(-9 16 19)">
				<rect x="3" y="6" width="26" height="28" rx="5" fill="#7dd3fc" />
				<rect x="3" y="5" width="26" height="26" rx="5" fill="#e0f2fe" />
				<path d="M3 14v-4a5 5 0 0 1 5-5h16a5 5 0 0 1 5 5v4z" fill="#0284c7" />
				<path d="M10 3v5m12-5v5" stroke="#7dd3fc" strokeWidth="3.5" strokeLinecap="round" />
				<path d="M8 17h4v4H8zm7 0h4v4h-4zm-7 7h4v4H8z" fill="#38bdf8" />
			</g>
			<path d="m27 16 11 6-11 6-11-6z" fill="#67e8f9" />
			<path d="m16 22 11 6v11l-11-6z" fill="#0ea5e9" />
			<path d="m38 22-11 6v11l11-6z" fill="#2563eb" />
			<path d="m34 2 1.6 4.4L40 8l-4.4 1.6L34 14l-1.6-4.4L28 8l4.4-1.6z" fill="#fbbf24" />
		</svg>
	);
}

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

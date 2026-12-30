import React from 'react';
import './midnight.css';

export default function Midnight() {
	return (
		<div
			aria-hidden
			className="welcome-sky pointer-events-none absolute inset-0 overflow-hidden"
		>
			<svg
				className="welcome-tide"
				viewBox="0 0 1440 960"
				preserveAspectRatio="none"
				fill="none"
			>
				<defs>
					<linearGradient id="welcome-light">
						<stop stopColor="#5c5b77" />
						<stop offset=".21" stopColor="#47577a" />
						<stop offset=".46" stopColor="#252b3e" stopOpacity=".12" />
						<stop offset=".76" stopColor="#384e75" />
						<stop offset=".94" stopColor="#7790aa" />
					</linearGradient>
					<path
						id="welcome-crest"
						d="M-80 220 C255 255 160 800 646 801 S1060 292 1540 352"
					/>
				</defs>
				<g stroke="url(#welcome-light)">
					<use
						href="#welcome-crest"
						strokeWidth="190"
						opacity=".46"
						style={{filter: 'blur(90px)'}}
					/>
					<use
						href="#welcome-crest"
						strokeWidth="55"
						opacity=".58"
						style={{filter: 'blur(38px)'}}
					/>
					<use
						href="#welcome-crest"
						strokeWidth="9"
						opacity=".85"
						style={{filter: 'blur(9px)'}}
					/>
					<path
						d="M-80 235 C324 213 54 724 600 805 S1149 245 1560 322"
						strokeWidth="4"
						opacity=".68"
						style={{filter: 'blur(4px)'}}
					/>
				</g>
			</svg>
			<svg
				className="welcome-tide welcome-undertow"
				viewBox="0 0 1440 960"
				preserveAspectRatio="none"
				fill="none"
			>
				<path
					stroke="url(#welcome-light)"
					d="M-70 780 C500 750 352 310 896 600 S1253 633 1560 590"
					strokeWidth="112"
					style={{filter: 'blur(70px)'}}
				/>
				<path
					stroke="url(#welcome-light)"
					d="M-70 780 C370 740 422 326 896 600 S1253 633 1560 590"
					strokeWidth="18"
					style={{filter: 'blur(22px)'}}
				/>
			</svg>
			<svg className="absolute inset-0 size-full">
				{Array.from({length: 90}, (_, i) => (
					<circle
						key={i}
						cx={`${(i * 61.803) % 100}%`}
						cy={`${((i * i + i) * 13.007) % 100}%`}
						r={i % 5 === 0 ? 1.3 : 0.75}
						fill="#f1f3fa"
						opacity={0.12 + 0.065 * (i % 6)}
					/>
				))}
			</svg>
		</div>
	);
}

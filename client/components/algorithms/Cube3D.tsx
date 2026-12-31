import type {IsometricFaces} from '@/components/algorithms/util/nxn';
import {F2L_SLOTS} from '@/shared/algorithms/f2l';
import {useTheme} from '@/util/hooks/useTheme';
import React from 'react';

interface Props {
	faces: IsometricFaces;
	size: number;
}

type Point = [number, number];

const COS = Math.cos(Math.PI / 6);
const GAP = 0.08;

function project(x: number, y: number, z: number): Point {
	return [(x - z) * COS, -y + (x + z) / 2];
}

const FACE_POINTS: Record<keyof IsometricFaces, (u: number, v: number) => Point> = {
	U: (u, v) => project(u, 1, v),
	F: (u, v) => project(u, -v, 1),
	R: (u, v) => project(1, -v, -u),
};

const F2L_NEUTRAL = {
	dark: {U: '#59606D', F: '#3C424E', R: '#2C313D'},
	light: {U: '#676E7B', F: '#494F5B', R: '#363B46'},
};
const F2L_SHADES: Record<string, Record<keyof IsometricFaces, string>> = {
	[F2L_SLOTS.FR.F]: {U: '#51EDA6', F: '#21D88B', R: '#0CAF70'},
	[F2L_SLOTS.FR.R]: {U: '#FFB658', F: '#FF9837', R: '#FF7D1C'},
	[F2L_SLOTS.FR.B]: {U: '#80BAFF', F: '#5497FF', R: '#3372F0'},
	[F2L_SLOTS.FR.L]: {U: '#FF867E', F: '#FF6259', R: '#ED463E'},
	'#FFFFFF': {U: '#FFFFFF', F: '#F3F5FA', R: '#E1E7EF'},
};

function f2lSticker(face: keyof IsometricFaces, index: number) {
	const cell = 2 / 3;
	const gap = cell * 0.115;
	const side = cell - gap;
	const r = 0.135;
	const x = (index % 3) * cell - 1 + gap / 2;
	const y = Math.floor(index / 3) * cell - 1 + gap / 2;
	function at(u: number, v: number) {
		const [left, top] = FACE_POINTS[face](x + side * u, y + side * v);
		const scale = 94 / 4;
		return `${(50 + left * scale).toFixed(3)} ${(50 + top * scale).toFixed(3)}`;
	}

	return [
		`M${at(r, 0)}L${at(1 - r, 0)}Q${at(1, 0)} ${at(1, r)}`,
		`L${at(1, 1 - r)}Q${at(1, 1)} ${at(1 - r, 1)}`,
		`L${at(r, 1)}Q${at(0, 1)} ${at(0, 1 - r)}`,
		`L${at(0, r)}Q${at(0, 0)} ${at(r, 0)}Z`,
	].join('');
}

const F2L_MODEL = (['U', 'F', 'R'] as const).map((face) => ({
	face,
	stickers: Array.from({length: 9}, (_, i) => f2lSticker(face, i)),
}));

function F2LCube({faces, size}: Props) {
	const {isDark} = useTheme('module_color');
	const neutral = F2L_NEUTRAL[isDark ? 'dark' : 'light'];
	return (
		<svg
			aria-hidden="true"
			className="max-h-full max-w-full"
			width={size}
			height={size}
			viewBox="0 0 100 100"
			stroke="none"
		>
			{F2L_MODEL.map(({face, stickers}) => (
				<g key={face}>
					{stickers.map((path, i) => {
						const color = faces[face][i];
						const fill =
							color === '#3F464F'
								? neutral[face]
								: (F2L_SHADES[color]?.[face] ?? color);
						return <path key={i} d={path} fill={fill} />;
					})}
				</g>
			))}
		</svg>
	);
}

export default function Cube3D(props: Props) {
	const {faces, size} = props;
	const cubeSize = Math.round(Math.sqrt(faces.U.length));
	if (cubeSize === 3) return <F2LCube {...props} />;

	const cell = 2 / cubeSize;
	const pad = 0.06;
	const width = COS * 4 + pad * 2;
	const height = 4 + pad * 2;

	const stickers = (Object.keys(FACE_POINTS) as (keyof IsometricFaces)[]).flatMap((face) =>
		faces[face].map((color, index) => {
			const row = Math.floor(index / cubeSize);
			const col = index % cubeSize;
			const u0 = -1 + col * cell + GAP / 2;
			const u1 = u0 + cell - GAP;
			const v0 = -1 + row * cell + GAP / 2;
			const v1 = v0 + cell - GAP;
			const points = [
				[u0, v0],
				[u1, v0],
				[u1, v1],
				[u0, v1],
			]
				.map(([u, v]) => FACE_POINTS[face](u, v).join(','))
				.join(' ');
			return (
				<polygon
					key={`${face}-${index}`}
					points={points}
					fill={color}
					stroke={color}
					strokeWidth={0.05}
					strokeLinejoin="round"
				/>
			);
		}),
	);

	return (
		<svg
			aria-hidden="true"
			width={size}
			height={(size * height) / width}
			viewBox={`${-COS * 2 - pad} ${-2 - pad} ${width} ${height}`}
		>
			{stickers}
		</svg>
	);
}

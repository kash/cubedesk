import type {IsometricFaces} from '@/components/algorithms/util/l2e';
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

export default function Cube3D(props: Props) {
	const {faces, size} = props;
	const cubeSize = Math.round(Math.sqrt(faces.U.length));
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

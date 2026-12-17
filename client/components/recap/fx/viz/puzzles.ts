import {css, normalize, RGB, scaleRgb, Scene, Vec3} from './engine';

export const CUBE_FACES: RGB[] = [
	[250, 250, 250],
	[46, 229, 157],
	[255, 90, 79],
	[77, 163, 255],
	[255, 159, 67],
];

const PYRA_FACES: RGB[] = [
	[46, 229, 157],
	[255, 90, 79],
	[77, 163, 255],
];

export type PuzzleKind = {type: 'cube'; n: number} | {type: 'pyraminx'};

export function puzzleFor(name: string): PuzzleKind {
	const lower = name.toLowerCase();
	if (lower.includes('pyra')) return {type: 'pyraminx'};
	const match = /(\d+)\s*x\s*\d+/.exec(lower);
	if (match) {
		const n = Number(match[1]);
		if (n >= 2 && n <= 7) return {type: 'cube', n};
	}
	return {type: 'cube', n: 3};
}

interface PuzzleOptions {
	cx: number;
	cy: number;
	z: number;
	size: number;
	rot: number;
	twist: number;
	alpha: number;
	glow: number;
	body: RGB;
}

export function drawCube(scene: Scene, n: number, o: PuzzleOptions) {
	const layer = o.size / n;
	for (let k = 0; k < n; k++) {
		scene.box({
			x: o.cx - o.size / 2,
			y: o.cy - o.size / 2,
			z: o.z + k * layer,
			w: o.size,
			d: o.size,
			h: layer,
			color: o.body,
			faceStickers: CUBE_FACES,
			cols: n,
			rows: 1,
			stickerInset: 0.09,
			stickerTop: k === n - 1,
			stickerGlow: o.glow,
			rot: o.rot + (k === n - 1 ? o.twist : 0),
			alpha: o.alpha,
			edge: 0.08,
			bias: 0.5,
		});
	}
}

function sub(a: Vec3, b: Vec3): Vec3 {
	return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function cross(a: Vec3, b: Vec3): Vec3 {
	return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

function blend(a: Vec3, b: Vec3, c: Vec3, u: number, v: number): Vec3 {
	const w = 1 - u - v;
	return [
		a[0] * w + b[0] * u + c[0] * v,
		a[1] * w + b[1] * u + c[1] * v,
		a[2] * w + b[2] * u + c[2] * v,
	];
}

export function drawPyraminx(scene: Scene, o: PuzzleOptions) {
	const radius = o.size * 0.72;
	const height = radius * 1.5;
	const base: Vec3[] = [0, 1, 2].map((i) => {
		const angle = o.rot + Math.PI / 2 + (i * Math.PI * 2) / 3;
		return [o.cx + Math.cos(angle) * radius, o.cy + Math.sin(angle) * radius, o.z];
	});
	const apex: Vec3 = [o.cx, o.cy, o.z + height];
	const center: Vec3 = [o.cx, o.cy, o.z + height * 0.3];
	const ctx = scene.ctx;
	const faces = [0, 1, 2].map((i) => {
		const p0 = base[i];
		const p1 = base[(i + 1) % 3];
		const mid: Vec3 = [
			(p0[0] + p1[0] + apex[0]) / 3,
			(p0[1] + p1[1] + apex[1]) / 3,
			(p0[2] + p1[2] + apex[2]) / 3,
		];
		let normal = normalize(cross(sub(p1, p0), sub(apex, p0)));
		const out = sub(mid, center);
		if (normal[0] * out[0] + normal[1] * out[1] + normal[2] * out[2] < 0) {
			normal = [-normal[0], -normal[1], -normal[2]];
		}
		return {tri: [p0, p1, apex] as Vec3[], mid, normal, color: PYRA_FACES[i]};
	});
	scene.custom(scene.groundKey(o.cx, o.cy, o.z, 0.5), () => {
		ctx.globalAlpha = o.alpha;
		ctx.lineJoin = 'round';
		for (const face of faces) {
			const [p0, p1, p2] = face.tri;
			if (!scene.facing(face.mid, face.normal)) continue;
			const s0 = scene.project(p0);
			const s1 = scene.project(p1);
			const s2 = scene.project(p2);
			ctx.beginPath();
			ctx.moveTo(s0[0], s0[1]);
			ctx.lineTo(s1[0], s1[1]);
			ctx.lineTo(s2[0], s2[1]);
			ctx.closePath();
			ctx.fillStyle = css(Scene.shade(o.body, face.normal));
			ctx.fill();
			ctx.strokeStyle = 'rgba(255,255,255,0.1)';
			ctx.lineWidth = 0.75;
			ctx.stroke();
			const lit = Scene.shade(face.color, face.normal, o.glow);
			const n = 3;
			const inset = 0.16;
			const cell = (a: [number, number], b: [number, number], c: [number, number]) => {
				const corners = [a, b, c].map(([u, v]) => blend(p0, p1, p2, u / n, v / n));
				const cu = (a[0] + b[0] + c[0]) / 3 / n;
				const cv = (a[1] + b[1] + c[1]) / 3 / n;
				const mid = blend(p0, p1, p2, cu, cv);
				const pts = corners.map((p) =>
					scene.project([
						p[0] + (mid[0] - p[0]) * inset,
						p[1] + (mid[1] - p[1]) * inset,
						p[2] + (mid[2] - p[2]) * inset,
					]),
				);
				ctx.beginPath();
				ctx.moveTo(pts[0][0], pts[0][1]);
				ctx.lineTo(pts[1][0], pts[1][1]);
				ctx.lineTo(pts[2][0], pts[2][1]);
				ctx.closePath();
				const g = ctx.createLinearGradient(pts[2][0], pts[2][1], pts[0][0], pts[0][1]);
				g.addColorStop(0, css(scaleRgb(lit, 1.14)));
				g.addColorStop(1, css(scaleRgb(lit, 0.86)));
				ctx.fillStyle = g;
				ctx.fill();
			};
			for (let row = 0; row < n; row++) {
				for (let col = 0; col < n - row; col++) {
					cell([col, row], [col + 1, row], [col, row + 1]);
					if (col < n - row - 1) cell([col + 1, row], [col + 1, row + 1], [col, row + 1]);
				}
			}
		}
		ctx.globalAlpha = 1;
	});
}

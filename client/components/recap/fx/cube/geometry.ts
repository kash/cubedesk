import {BufferAttribute, BufferGeometry, Shape, ShapeGeometry} from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry';

export const CUBIE_SIZE = 0.955;
export const CUBIE_RADIUS = 0.105;
export const STICKER_HALF = 0.405;
export const STICKER_POWER = 4.6;
export const STICKER_SHOULDER = 0.024;
export const STICKER_DOME = 0.016;
export const STICKER_SINK = 0.004;
export const STICKER_SEGMENTS = 20;
export const PLATE_SIZE = 0.9;

function roundedRect(size: number, radius: number): Shape {
	const h = size / 2;
	const shape = new Shape();
	shape.moveTo(-h + radius, -h);
	shape.lineTo(h - radius, -h);
	shape.absarc(h - radius, -h + radius, radius, -Math.PI / 2, 0, false);
	shape.lineTo(h, h - radius);
	shape.absarc(h - radius, h - radius, radius, 0, Math.PI / 2, false);
	shape.lineTo(-h + radius, h);
	shape.absarc(-h + radius, h - radius, radius, Math.PI / 2, Math.PI, false);
	shape.lineTo(-h, -h + radius);
	shape.absarc(-h + radius, -h + radius, radius, Math.PI, Math.PI * 1.5, false);
	return shape;
}

export function createBodyGeometry(): BufferGeometry {
	return new RoundedBoxGeometry(CUBIE_SIZE, CUBIE_SIZE, CUBIE_SIZE, 5, CUBIE_RADIUS);
}

export function createStickerGeometry(): BufferGeometry {
	const n = STICKER_SEGMENTS;
	const positions = new Float32Array((n + 1) * (n + 1) * 3);
	const indices: number[] = [];
	const base = CUBIE_SIZE / 2 - STICKER_SINK;
	let k = 0;
	for (let iy = 0; iy <= n; iy++) {
		for (let ix = 0; ix <= n; ix++) {
			const u = (ix / n) * 2 - 1;
			const v = (iy / n) * 2 - 1;
			const t = Math.max(Math.abs(u), Math.abs(v));
			let x = u;
			let y = v;
			const length = Math.hypot(u, v);
			if (length > 1e-6) {
				const dx = Math.abs(u) / length;
				const dy = Math.abs(v) / length;
				const squircle =
					1 /
					Math.pow(
						Math.pow(dx, STICKER_POWER) + Math.pow(dy, STICKER_POWER),
						1 / STICKER_POWER,
					);
				const square = 1 / Math.max(dx, dy);
				const blend = Math.pow(t, 3);
				const ratio = 1 + (squircle / square - 1) * blend;
				x = u * ratio;
				y = v * ratio;
			}
			positions[k++] = x * STICKER_HALF;
			positions[k++] = y * STICKER_HALF;
			positions[k++] =
				base + STICKER_SHOULDER * (1 - Math.pow(t, 7)) + STICKER_DOME * (1 - t * t);
		}
	}
	for (let iy = 0; iy < n; iy++) {
		for (let ix = 0; ix < n; ix++) {
			const a = iy * (n + 1) + ix;
			const b = a + 1;
			const c = a + n + 1;
			const d = c + 1;
			indices.push(a, b, d, a, d, c);
		}
	}
	const geometry = new BufferGeometry();
	geometry.setAttribute('position', new BufferAttribute(positions, 3));
	geometry.setIndex(indices);
	geometry.computeVertexNormals();
	return geometry;
}

export function createPlateGeometry(): BufferGeometry {
	const geometry = new ShapeGeometry(roundedRect(PLATE_SIZE, 0.09), 6);
	geometry.translate(0, 0, CUBIE_SIZE / 2 + 0.0015);
	return geometry;
}

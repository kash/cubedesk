import {Vec3} from '@/util/scramble/visual/geometry';

const FACES = 'URFDLB';
const COLORS = 'WRGYOB';
const AXES = 'RUF';
const models = new Map<number, ReturnType<typeof buildCube>>();

function buildCube(size: number) {
	const positions: Vec3[] = [];
	const row = Array.from({length: size}, (_, i) => 2 * i + 1 - size);
	for (const face of FACES) {
		for (const v of row) {
			for (const u of row) {
				const sides: Record<string, Vec3> = {
					U: [u, size, v],
					R: [size, -v, -u],
					F: [u, -v, size],
					D: [u, -size, -v],
					L: [-size, -v, u],
					B: [-u, -v, -size],
				};
				positions.push(sides[face]);
			}
		}
	}

	const byPosition = new Map(positions.map((p, i) => [p.join(), i]));
	const turns = new Map<string, number[]>();

	function cycles(face: string, width: number, middle: boolean) {
		const key = face + width + (middle ? 'm' : '');
		const cached = turns.get(key);
		if (cached) {
			return cached;
		}

		const axis = (AXES + 'LDB').indexOf(face) % 3;
		const sign = AXES.includes(face) ? 1 : -1;
		const a = (axis + 1) % 3;
		const b = (axis + 2) % 3;
		const targetOf = positions.map((point, source) => {
			const depth = point[axis] * sign;
			if (middle ? depth !== 0 : width < size && depth <= size - 2 * width) {
				return source;
			}
			const target = [...point];
			target[a] = sign * point[b];
			target[b] = -sign * point[a];
			return byPosition.get(target.join())!;
		});
		const turn: number[] = [];
		for (let a = 0; a < targetOf.length; a++) {
			const b = targetOf[a];
			const c = targetOf[b];
			const d = targetOf[c];
			if (a < b && a < c && a < d) turn.push(a, b, c, d);
		}
		turns.set(key, turn);
		return turn;
	}

	return {
		cycles,
		solved: Array.from(FACES, (f) => f.repeat(size * size))
			.join('')
			.split(''),
	};
}

function replay(size: number, scramble: string) {
	if (!Number.isInteger(size) || size < 2 || size > 7) {
		return null;
	}
	let model = models.get(size);
	if (!model) {
		model = buildCube(size);
		models.set(size, model);
	}

	const sequence = scramble.replace(/[()]/g, ' ').trim();
	const move = /(?:(\d+)?([URFDLB])(w?)|([urfdlb])|([xyz])|([MES]))(2['’]?|['’]2?)?\s*/y;
	const stickers = model.solved.slice();
	while (move.lastIndex < sequence.length) {
		const match = move.exec(sequence);
		if (!match) {
			return null;
		}

		const [, prefix, upper, wide, lower, rotation, slice, suffix] = match;
		let face = upper || lower?.toUpperCase();
		let width = wide || lower ? Number(prefix ?? 2) : 1;
		if (rotation) {
			face = AXES['xyz'.indexOf(rotation)];
			width = size;
		} else if (slice) {
			if (size % 2 === 0) {
				return null;
			}
			face = 'LDF'['MES'.indexOf(slice)];
		} else if (width < 1 || width > (size === 3 ? 2 : Math.floor(size / 2))) {
			return null;
		}

		const cycles = model.cycles(face, width, !!slice);
		const half = suffix?.includes('2');
		const inverse = !!suffix && !half;
		for (let i = 0; i < cycles.length; i += 4) {
			const a = cycles[i];
			const b = cycles[i + (inverse ? 3 : 1)];
			const c = cycles[i + 2];
			const d = cycles[i + (inverse ? 1 : 3)];
			const first = stickers[a];
			if (half) {
				const second = stickers[b];
				stickers[a] = stickers[c];
				stickers[b] = stickers[d];
				stickers[c] = first;
				stickers[d] = second;
			} else {
				stickers[a] = stickers[d];
				stickers[d] = stickers[c];
				stickers[c] = stickers[b];
				stickers[b] = first;
			}
		}
	}
	return stickers;
}

export function cubeFacelets(size: number, scramble: string): string | null {
	return replay(size, scramble)?.join('') ?? null;
}

export function layoutCube(scramble: string, size: number, frontFace = false) {
	const stickers = replay(size, scramble);
	if (!stickers) {
		return null;
	}

	const side = size * size;
	const colors = (offset: number) => {
		const result = new Array<string>(side);
		for (let i = 0; i < side; i++) {
			result[i] = COLORS[FACES.indexOf(stickers[offset * side + i])];
		}
		return result;
	};

	if (frontFace) return {F: colors(2)};
	return {U: colors(0), R: colors(1), F: colors(2), D: colors(3), L: colors(4), B: colors(5)};
}

import {applyPermutation, Vec3} from '@/util/scramble/visual/geometry';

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

	function permutation(face: string, width: number, middle: boolean) {
		const key = face + width + (middle ? 'm' : '');
		const cached = turns.get(key);
		if (cached) {
			return cached;
		}

		const axis = (AXES + 'LDB').indexOf(face) % 3;
		const sign = AXES.includes(face) ? 1 : -1;
		const a = (axis + 1) % 3;
		const b = (axis + 2) % 3;
		const turn = positions.map((point, source) => {
			const depth = point[axis] * sign;
			if (middle ? depth !== 0 : width < size && depth <= size - 2 * width) {
				return source;
			}
			const target = [...point];
			target[a] = sign * point[b];
			target[b] = -sign * point[a];
			return byPosition.get(target.join())!;
		});
		turns.set(key, turn);
		return turn;
	}

	return {
		permutation,
		solved: Array.from(FACES, (f) => f.repeat(size * size))
			.join('')
			.split(''),
	};
}

export function cubeFacelets(size: number, scramble: string): string | null {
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
	let stickers = model.solved;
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

		const turn = model.permutation(face, width, !!slice);
		const count = suffix?.includes('2') ? 2 : suffix ? 3 : 1;
		for (let i = 0; i < count; i++) {
			stickers = applyPermutation(stickers, turn);
		}
	}
	return stickers.join('');
}

export function layoutCube(scramble: string, size: number) {
	const stickers = cubeFacelets(size, scramble);
	if (!stickers) {
		return null;
	}

	const side = size * size;
	const colors = (offset: number) =>
		Array.from(
			stickers.slice(offset * side, (offset + 1) * side),
			(face) => COLORS[FACES.indexOf(face)],
		);

	return {U: colors(0), R: colors(1), F: colors(2), D: colors(3), L: colors(4), B: colors(5)};
}

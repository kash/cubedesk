export interface Random {
	int(max: number): number;
}

const UINT32_RANGE = 0x100000000;

function fromUint32Source(nextUint32: () => number): Random {
	return {
		int(max: number) {
			if (!Number.isInteger(max) || max < 1 || max > UINT32_RANGE) {
				throw new Error(`Invalid random range: ${max}`);
			}

			const limit = UINT32_RANGE - (UINT32_RANGE % max);
			let value = nextUint32();
			while (value >= limit) {
				value = nextUint32();
			}

			return value % max;
		},
	};
}

function hashSeed(seed: string): [number, number, number, number] {
	let h1 = 1779033703;
	let h2 = 3144134277;
	let h3 = 1013904242;
	let h4 = 2773480762;

	for (let i = 0; i < seed.length; i++) {
		const code = seed.charCodeAt(i);
		h1 = h2 ^ Math.imul(h1 ^ code, 597399067);
		h2 = h3 ^ Math.imul(h2 ^ code, 2869860233);
		h3 = h4 ^ Math.imul(h3 ^ code, 951274213);
		h4 = h1 ^ Math.imul(h4 ^ code, 2716044179);
	}

	h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067);
	h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
	h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213);
	h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);

	return [(h1 ^ h2 ^ h3 ^ h4) >>> 0, (h2 ^ h1) >>> 0, (h3 ^ h1) >>> 0, (h4 ^ h1) >>> 0];
}

export function createSeededRandom(seed: string | number): Random {
	let [a, b, c, d] = hashSeed(String(seed));

	const next = () => {
		a |= 0;
		b |= 0;
		c |= 0;
		d |= 0;
		const t = (((a + b) | 0) + d) | 0;
		d = (d + 1) | 0;
		a = b ^ (b >>> 9);
		b = (c + (c << 3)) | 0;
		c = (c << 21) | (c >>> 11);
		c = (c + t) | 0;
		return t >>> 0;
	};

	for (let i = 0; i < 16; i++) {
		next();
	}

	return fromUint32Source(next);
}

export function createSecureRandom(): Random {
	const buffer = new Uint32Array(64);
	let used = buffer.length;

	return fromUint32Source(() => {
		if (used === buffer.length) {
			globalThis.crypto.getRandomValues(buffer);
			used = 0;
		}

		return buffer[used++];
	});
}

export function createRandom(seed?: string | number): Random {
	return seed === undefined ? createSecureRandom() : createSeededRandom(seed);
}

export function randomPermutation(random: Random, size: number): number[] {
	const permutation = Array.from({length: size}, (_, index) => index);
	for (let i = size - 1; i > 0; i--) {
		const j = random.int(i + 1);
		[permutation[i], permutation[j]] = [permutation[j], permutation[i]];
	}

	return permutation;
}

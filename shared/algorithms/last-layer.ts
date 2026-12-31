import Cube from 'cubejs';

interface CubeState {
	center: number[];
	cp: number[];
	co: number[];
	ep: number[];
	eo: number[];
}

const AUFS = ['', 'U', 'U2', "U'"];
const ROTATIONS = ['', 'x', 'x2', "x'", 'z', "z'"].flatMap((first) =>
	['', 'y', 'y2', "y'"].map((second) => `${first} ${second}`.trim()),
);

export function normalizeAlgorithm(alg: string) {
	return alg
		.replace(/[()[\]]/g, ' ')
		.replace(/[’`]/g, "'")
		.replace(/([UDLRFB])w/g, (_, face: string) => face.toLowerCase())
		.replace(/2'/g, '2')
		.replace(/\s+/g, ' ')
		.trim();
}

function getCaseState(alg: string, postAuf: string, preAuf: string): CubeState | null {
	for (const rotation of ROTATIONS) {
		const cube = new Cube();
		if (postAuf) cube.move(Cube.inverse(postAuf));
		cube.move(rotation);
		cube.move(Cube.inverse(alg));
		if (preAuf) cube.move(preAuf);
		const state: CubeState = cube.toJSON();
		if (state.center.every((center, index) => center === index)) {
			return state;
		}
	}
	return null;
}

function isF2LSolved(state: CubeState) {
	for (let i = 4; i < 8; i += 1) {
		if (state.cp[i] !== i || state.co[i] !== 0) return false;
	}
	for (let i = 4; i < 12; i += 1) {
		if (state.ep[i] !== i || state.eo[i] !== 0) return false;
	}
	return true;
}

function isLastLayerOriented(state: CubeState) {
	return state.co.slice(0, 4).every((o) => o === 0) && state.eo.slice(0, 4).every((o) => o === 0);
}

function getOllKey(alg: string) {
	let key: string | null = null;
	for (const preAuf of AUFS) {
		const state = getCaseState(alg, '', preAuf);
		if (!state || !isF2LSolved(state) || isLastLayerOriented(state)) return null;
		const candidate = `${state.co.slice(0, 4).join('')}${state.eo.slice(0, 4).join('')}`;
		if (key === null || candidate < key) key = candidate;
	}
	return key === null ? null : `oll:${key}`;
}

function getPllKey(alg: string) {
	let key: string | null = null;
	for (const postAuf of AUFS) {
		for (const preAuf of AUFS) {
			const state = getCaseState(alg, postAuf, preAuf);
			if (!state || !isF2LSolved(state) || !isLastLayerOriented(state)) return null;
			const candidate = `${state.cp.slice(0, 4).join('')}${state.ep.slice(0, 4).join('')}`;
			if (key === null || candidate < key) key = candidate;
		}
	}
	return key === null || key === '01230123' ? null : `pll:${key}`;
}

export type LastLayerSet = 'OLL' | 'PLL';

export function getLastLayerCaseKey(set: LastLayerSet, solution: string): string | null {
	try {
		const alg = normalizeAlgorithm(solution);
		if (!alg) return null;
		return set === 'OLL' ? getOllKey(alg) : getPllKey(alg);
	} catch {
		return null;
	}
}

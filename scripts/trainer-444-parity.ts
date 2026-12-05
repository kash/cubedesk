import type {CatalogAlgorithm} from '@/shared/trainer/catalog';
import seedrandom from 'seedrandom';

type Vec = [number, number, number];
type Sticker = {p: Vec; n: Vec; c: string};
type Cube = {size: number; stickers: Sticker[]};
type Face = 'U' | 'D' | 'R' | 'L' | 'F' | 'B';

const FACES: Record<Face, {axis: number; sign: number}> = {
	U: {axis: 1, sign: 1},
	D: {axis: 1, sign: -1},
	R: {axis: 0, sign: 1},
	L: {axis: 0, sign: -1},
	F: {axis: 2, sign: 1},
	B: {axis: 2, sign: -1},
};
const FACE_COLORS: Record<Face, string> = {U: 'Y', D: 'W', R: 'R', L: 'O', F: 'B', B: 'G'};
const HEX: Record<string, string> = {
	Y: '#FFFF49',
	R: '#FF4343',
	O: '#FF8A06',
	B: '#246BFD',
	G: '#43FF43',
	W: '#FFFFFF',
};
const PRIMARY = '#000000';
const GRAY = '#3F464F';

const PARITY = 'r2 U2 r2 Uw2 r2 Uw2';

const OLL_PARITY = "r' U2 l F2 l' F2 r2 U2 r U2 r' U2 F2 r2 F2";

const PLL_ALGS: Record<string, string> = {
	Aa: "x L2 D2 L' U' L D2 L' U L' x'",
	Ab: "x' L2 D2 L U L' D2 L U' L x",
	E: "x' L' U L D' L' U' L D L' U' L D' L' U L D x",
	F: "R' U' F' R U R' U' R' F R2 U' R' U' R U R' U R",
	Ga: "R2 U R' U R' U' R U' R2 U' D R' U R D'",
	Gb: "R' U' R U D' R2 U R' U R U' R U' R2 D",
	Gc: "R2 U' R U' R U R' U R2 U D' R U' R' D",
	Gd: "R U R' U' D R2 U' R U' R' U R' U R2 D'",
	H: 'R2 U2 R U2 R2 U2 R2 U2 R U2 R2',
	Ja: "R' U L' U2 R U' R' U2 R L",
	Jb: "R U R' F' R U R' U' R' F R2 U' R'",
	Na: "R U R' U R U R' F' R U R' U' R' F R2 U' R' U2 R U' R'",
	Nb: "R' U R U' R' F' U' F R U R' F R' F' R U' R",
	Ra: "R U' R' U' R U R D R' U' R D' R' U2 R'",
	Rb: "R2 F R U R U' R' F' R U2 R' U2 R",
	T: "R U R' U' R' F R2 U' R' U' R U R' F'",
	Ua: "R U' R U R U R U' R' U' R2",
	Ub: "R2 U R U R' U' R' U' R' U R'",
	V: "R' U R' U' y R' F' R2 U' R' U R' F R F y'",
	Y: "F R U' R' U' R U R' F' R U R' U' R' F R F'",
	Z: "R' U' R U' R U R U' R' U R U R2 U' R'",
};

const SETUPS = ["R U R' U'", "R' U' R U", "U R U' R'", "U' R' U R", "F R U R' U' F'"];
const AUFS = ['', 'U', 'U2', "U'"];
const SCRAMBLES_PER_CASE = 6;

function rotate(v: Vec, axis: number, quarterTurns: number): Vec {
	let [x, y, z] = v;
	const turns = ((quarterTurns % 4) + 4) % 4;
	for (let i = 0; i < turns; i++) {
		if (axis === 0) [y, z] = [-z, y];
		else if (axis === 1) [x, z] = [z, -x];
		else [x, y] = [-y, x];
	}
	return [x, y, z];
}

function solvedCube(size: number): Cube {
	const stickers: Sticker[] = [];
	for (const face of Object.keys(FACES) as Face[]) {
		const {axis, sign} = FACES[face];
		const [first, second] = [0, 1, 2].filter((i) => i !== axis);
		for (let a = 1 - size; a < size; a += 2) {
			for (let b = 1 - size; b < size; b += 2) {
				const p: Vec = [0, 0, 0];
				p[axis] = sign * (size - 1);
				p[first] = a;
				p[second] = b;
				const n: Vec = [0, 0, 0];
				n[axis] = sign;
				stickers.push({p, n, c: FACE_COLORS[face]});
			}
		}
	}
	return {size, stickers};
}

function tokens(alg: string) {
	return alg.split(/\s+/).filter(Boolean);
}

type Move = {face: Face; layers: number[]; amount: number; rotation: boolean; inner: boolean};

function parseMove(token: string, size: number): Move {
	const match = token.match(/^(\d*)([URFDLBurfdlbxyz])(w?)(2?)('?)$/);
	if (!match) throw new Error(`Unsupported move ${token}`);
	const [, prefix, letter, wide, double, prime] = match;
	const amount = (double ? 2 : 1) * (prime ? -1 : 1);
	if ('xyz'.includes(letter)) {
		const face = ({x: 'R', y: 'U', z: 'F'} as const)[letter as 'x' | 'y' | 'z'];
		const layers = Array.from({length: size}, (_, i) => i + 1);
		return {face, layers, amount, rotation: true, inner: false};
	}
	const face = letter.toUpperCase() as Face;
	const depth = prefix ? Number(prefix) : 2;
	if (wide) {
		const layers = Array.from({length: depth}, (_, i) => i + 1);
		return {face, layers, amount, rotation: false, inner: false};
	}
	if (letter !== face || prefix)
		return {face, layers: [depth], amount, rotation: false, inner: true};
	return {face, layers: [1], amount, rotation: false, inner: false};
}

function applyAlg(cube: Cube, alg: string): Cube {
	let stickers = cube.stickers;
	for (const token of tokens(alg)) {
		const {face, layers, amount} = parseMove(token, cube.size);
		const {axis, sign} = FACES[face];
		const coords = new Set(layers.map((layer) => sign * (cube.size + 1 - 2 * layer)));
		const turns = -sign * amount;
		stickers = stickers.map((s) =>
			coords.has(s.p[axis])
				? {p: rotate(s.p, axis, turns), n: rotate(s.n, axis, turns), c: s.c}
				: s,
		);
	}
	return {size: cube.size, stickers};
}

function stickerKey(p: Vec, n: Vec) {
	return `${p.join(',')}|${n.join(',')}`;
}

function colorMap(cube: Cube) {
	return new Map(cube.stickers.map((s) => [stickerKey(s.p, s.n), s.c]));
}

function signature(cube: Cube) {
	const colors = colorMap(cube);
	return [...colors.keys()]
		.sort()
		.map((key) => colors.get(key))
		.join('');
}

function invert(alg: string) {
	return tokens(alg)
		.reverse()
		.map((token) => {
			if (token.endsWith("'")) return token.slice(0, -1);
			if (/[A-Za-z]2$/.test(token)) return token;
			return `${token}'`;
		})
		.join(' ');
}

function formatMove(name: string, amount: number) {
	const turns = ((amount % 4) + 4) % 4;
	return name + ['', '', '2', "'"][turns];
}

function simplify(moves: {name: string; amount: number}[]) {
	const out: {name: string; amount: number}[] = [];
	for (const move of moves) {
		const last = out[out.length - 1];
		if (last && last.name === move.name) {
			last.amount = (last.amount + move.amount) % 4;
			if (!last.amount) out.pop();
		} else {
			out.push({...move});
		}
	}
	return out.map((move) => formatMove(move.name, move.amount)).join(' ');
}

function cleanAlg(alg: string) {
	return simplify(
		tokens(alg).map((token) => {
			const match = token.match(/^(.*?)(2?)('?)$/)!;
			return {name: match[1], amount: (match[2] ? 2 : 1) * (match[3] ? -1 : 1)};
		}),
	);
}

const OPPOSITE: Record<Face, Face> = {U: 'D', D: 'U', R: 'L', L: 'R', F: 'B', B: 'F'};

function toScrambleNotation(alg: string, size: number) {
	const moves: {name: string; amount: number}[] = [];
	for (const token of tokens(alg)) {
		const {face, layers, amount, rotation, inner} = parseMove(token, size);
		if (rotation) {
			moves.push({name: `${face}w`, amount});
			moves.push({name: `${OPPOSITE[face]}w`, amount: -amount});
		} else if (inner) {
			moves.push({name: `${face}w`, amount});
			moves.push({name: face, amount: -amount});
		} else {
			moves.push({name: layers.length > 1 ? `${face}w` : face, amount});
		}
	}
	return simplify(moves);
}

function lastLayerOnly(cube: Cube) {
	const solved = colorMap(solvedCube(cube.size));
	const top = cube.size - 1;
	return cube.stickers.every((s) => s.p[1] === top || solved.get(stickerKey(s.p, s.n)) === s.c);
}

function lastLayerOriented(cube: Cube) {
	return cube.stickers.every((s) => s.n[1] !== 1 || s.c === 'Y');
}

function caseKey(scramble: string, size: number) {
	let best = '';
	for (const pre of AUFS) {
		const cube = applyAlg(solvedCube(size), `${pre} ${scramble}`);
		for (const post of AUFS) {
			const s = signature(applyAlg(cube, post));
			if (!best || s < best) best = s;
		}
	}
	return best;
}

function diagram(cube: Cube, orientationOnly: boolean) {
	const colors = colorMap(cube);
	const size = cube.size;
	const edge = size - 1;
	const coord = (i: number) => 1 - size + 2 * i;
	const out: string[] = [];
	for (let row = 0; row < size + 2; row++) {
		for (let col = 0; col < size + 2; col++) {
			const outerRow = row === 0 || row === size + 1;
			const outerCol = col === 0 || col === size + 1;
			if (outerRow && outerCol) continue;
			let p: Vec;
			let n: Vec;
			if (row === 0)
				[p, n] = [
					[coord(col - 1), edge, -edge],
					[0, 0, -1],
				];
			else if (row === size + 1)
				[p, n] = [
					[coord(col - 1), edge, edge],
					[0, 0, 1],
				];
			else if (col === 0)
				[p, n] = [
					[-edge, edge, coord(row - 1)],
					[-1, 0, 0],
				];
			else if (col === size + 1)
				[p, n] = [
					[edge, edge, coord(row - 1)],
					[1, 0, 0],
				];
			else
				[p, n] = [
					[coord(col - 1), edge, coord(row - 1)],
					[0, 1, 0],
				];
			const color = colors.get(stickerKey(p, n))!;
			out.push(orientationOnly ? (color === 'Y' ? PRIMARY : GRAY) : HEX[color]);
		}
	}
	return out.join(',');
}

function moveCount(alg: string) {
	return tokens(alg).filter((token) => !/^[xyz]/.test(token)).length;
}

function trimAuf(alg: string) {
	const list = tokens(cleanAlg(alg));
	while (list.length && /^U/.test(list[0]) && !list[0].startsWith('Uw')) list.shift();
	while (list.length && /^(U(?!w)|[xyz])/.test(list[list.length - 1])) list.pop();
	return list.join(' ');
}

function displayAlg(alg: string) {
	return tokens(alg)
		.filter(
			(token, i, all) =>
				!(/^[xyz]/.test(token) && all.slice(i).every((t) => /^[xyz]/.test(t))),
		)
		.join(' ');
}

function assertLastLayerAlg(alg: string, oriented: boolean) {
	const cube = applyAlg(solvedCube(4), alg);
	if (!lastLayerOnly(cube) || lastLayerOriented(cube) !== oriented)
		throw new Error(`Algorithm does not behave as expected on 4x4: ${alg}`);
}

function cornerGroup(scramble: string) {
	const top = 3;
	const solved = colorMap(solvedCube(4));
	let adjacent = false;
	for (const pre of AUFS) {
		for (const post of AUFS) {
			const cube = applyAlg(solvedCube(4), `${pre} ${scramble} ${post}`);
			const colors = colorMap(cube);
			const correct = cube.stickers
				.filter(
					(s) => s.p[1] === top && Math.abs(s.p[0]) === top && Math.abs(s.p[2]) === top,
				)
				.filter(
					(s) => colors.get(stickerKey(s.p, s.n)) === solved.get(stickerKey(s.p, s.n)),
				);
			const corners = new Set(
				correct
					.filter((s) => correct.filter((o) => o.p.join() === s.p.join()).length === 3)
					.map((s) => s.p.join()),
			);
			if (corners.size === 4) return {order: 0, name: 'PLL Parity: Edges only'};
			if (corners.size === 2) {
				const [a, b] = [...corners].map((c) => c.split(',').map(Number));
				if (a[0] === b[0] || a[2] === b[2]) adjacent = true;
			}
		}
	}
	return adjacent
		? {order: 2, name: 'PLL Parity: Adjacent corner swap'}
		: {order: 1, name: 'PLL Parity: Diagonal corner swap'};
}

function scramblesFor(solutions: string[], random: () => number) {
	const scrambles = new Set<string>();
	for (let i = 0; scrambles.size < SCRAMBLES_PER_CASE && i < SCRAMBLES_PER_CASE * 4; i++) {
		const solution = solutions[i % solutions.length];
		const pick = () => AUFS[Math.floor(random() * AUFS.length)];
		const raw = `${pick()} ${invert(solution)} ${pick()}`;
		const scramble = toScrambleNotation(raw, 4);
		if (
			signature(applyAlg(solvedCube(4), scramble)) !== signature(applyAlg(solvedCube(4), raw))
		)
			throw new Error(`Scramble conversion changed the cube state: ${raw}`);
		scrambles.add(scramble);
	}
	return [...scrambles].join('\n');
}

function parityCandidates() {
	const plls: [string, string][] = [['', ''], ...Object.entries(PLL_ALGS)];
	const candidates: {alg: string; form: number}[] = [];
	for (const [name, pll] of plls) {
		for (const auf of AUFS) {
			candidates.push({alg: `${PARITY} ${auf} ${pll}`, form: 0});
			if (name) candidates.push({alg: `${pll} ${auf} ${PARITY}`, form: 1});
		}
	}
	for (const setup of SETUPS) {
		for (const auf of AUFS) {
			candidates.push({alg: `${setup} ${auf} ${PARITY} ${invert(setup)}`, form: 2});
			candidates.push({alg: `${setup} ${PARITY} ${auf} ${invert(setup)}`, form: 2});
		}
	}
	return candidates
		.map((candidate) => ({...candidate, alg: trimAuf(candidate.alg)}))
		.filter((candidate) => {
			const cube = applyAlg(solvedCube(4), candidate.alg);
			return lastLayerOnly(cube) && lastLayerOriented(cube);
		});
}

function catalogRow(
	id: string,
	name: string,
	groupName: string,
	solution: string,
	scrambles: string,
	orientationOnly: boolean,
): CatalogAlgorithm {
	return {
		id,
		name,
		active: true,
		solution: displayAlg(solution),
		scrambles,
		event_type: '444',
		algo_type: 'Parity',
		group_name: groupName,
		img_link: '',
		colors: diagram(applyAlg(solvedCube(4), invert(solution)), orientationOnly),
		rotate: 0,
	};
}

export function build444ParityAlgorithms(): CatalogAlgorithm[] {
	const random = seedrandom('444-parity');
	assertLastLayerAlg(PARITY, true);
	for (const alg of Object.values(PLL_ALGS)) assertLastLayerAlg(alg, true);
	assertLastLayerAlg(OLL_PARITY, false);

	const cases = new Map<string, {alg: string; form: number}[]>();
	for (const candidate of parityCandidates()) {
		const key = caseKey(invert(candidate.alg), 4);
		cases.set(key, [...(cases.get(key) ?? []), candidate]);
	}
	if (cases.size !== 22) throw new Error(`Expected 22 PLL parity cases, found ${cases.size}`);

	const pll = [...cases.values()]
		.map((list) => {
			const sorted = [...new Map(list.map((c) => [c.alg, c])).values()].sort(
				(a, b) => moveCount(a.alg) - moveCount(b.alg) || a.form - b.form,
			);
			const group = cornerGroup(invert(sorted[0].alg));
			return {sorted, group};
		})
		.sort(
			(a, b) =>
				a.group.order - b.group.order ||
				moveCount(a.sorted[0].alg) - moveCount(b.sorted[0].alg) ||
				a.sorted[0].alg.localeCompare(b.sorted[0].alg),
		);

	const rows = [
		catalogRow(
			'444_parity_oll',
			'OLL Parity',
			'OLL Parity',
			OLL_PARITY,
			scramblesFor([OLL_PARITY], random),
			true,
		),
	];
	pll.forEach(({sorted, group}, i) => {
		rows.push(
			catalogRow(
				`444_parity_pll_${i + 1}`,
				`PLL Parity ${i + 1}`,
				group.name,
				sorted[0].alg,
				scramblesFor(
					sorted.slice(0, SCRAMBLES_PER_CASE).map((c) => c.alg),
					random,
				),
				false,
			),
		);
	});
	return rows;
}

function csvCell(value: string | number | boolean) {
	const text = String(value);
	return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toTrainerCsv(rows: CatalogAlgorithm[]) {
	const fields = Object.keys(rows[0]) as (keyof CatalogAlgorithm)[];
	return [
		fields.join(','),
		...rows.map((row) => fields.map((f) => csvCell(row[f])).join(',')),
	].join('\n');
}

if (require.main === module) {
	process.stdout.write(`${toTrainerCsv(build444ParityAlgorithms())}\n`);
}

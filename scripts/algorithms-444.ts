import type {CatalogAlgorithm} from '@/shared/algorithms/catalog';
import {centersSolved, DEDGES, unpairedDedges} from '@/components/algorithms/util/l2e';
import {
	applyAlg,
	colorMap,
	Cube,
	Face,
	invertAlg,
	lastLayerOnly,
	lastLayerOriented,
	parseMove,
	signature,
	solvedCube,
	stickerKey,
	tokens,
	Vec,
} from '@/components/algorithms/util/nxn';
import seedrandom from 'seedrandom';

const HEX: Record<Face, string> = {
	U: '#FFFF49',
	R: '#FF4343',
	L: '#FF8A06',
	F: '#246BFD',
	B: '#43FF43',
	D: '#FFFFFF',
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

const SLICES = ['Uw', "Uw'", 'Uw2', 'Dw', "Dw'", 'Dw2', 'u', "u'", 'u2', 'd', "d'", 'd2'];
const EDGE_FLIPS = [
	"R U R'",
	"R U' R'",
	"R' U R",
	"R' U' R",
	"R U2 R'",
	"R U R' F R' F' R",
	"R F' U R' F",
	"R' F R F'",
	"F R' F' R",
	"L' U' L",
	"L' U L",
	"L U L'",
	"L U' L'",
	"L' U2 L",
	"L' U' L F' L F L'",
	"L' F U' L F'",
	"L F' L' F",
	"F' L F L'",
];
const ALGO_TYPE = 'Reduction';

const SETUPS = ["R U R' U'", "R' U' R U", "U R U' R'", "U' R' U R", "F R U R' U' F'"];
const AUFS = ['', 'U', 'U2', "U'"];
const SCRAMBLES_PER_CASE = 6;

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
			out.push(orientationOnly ? (color === 'U' ? PRIMARY : GRAY) : HEX[color]);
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

function scramblesFor(
	solutions: string[],
	random: () => number,
	adjustments = AUFS,
	expectedKey?: (scramble: string) => boolean,
) {
	const scrambles = new Set<string>();
	for (let i = 0; scrambles.size < SCRAMBLES_PER_CASE && i < SCRAMBLES_PER_CASE * 4; i++) {
		const solution = solutions[i % solutions.length];
		const pick = () => adjustments[Math.floor(random() * adjustments.length)];
		const raw = `${pick()} ${invertAlg(solution)} ${pick()}`;
		const scramble = toScrambleNotation(raw, 4);
		if (
			signature(applyAlg(solvedCube(4), scramble)) !== signature(applyAlg(solvedCube(4), raw))
		)
			throw new Error(`Scramble conversion changed the cube state: ${raw}`);
		if (expectedKey && !expectedKey(scramble))
			throw new Error(`Scramble does not set up the expected case: ${raw}`);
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
			candidates.push({alg: `${setup} ${auf} ${PARITY} ${invertAlg(setup)}`, form: 2});
			candidates.push({alg: `${setup} ${PARITY} ${auf} ${invertAlg(setup)}`, form: 2});
		}
	}
	return candidates
		.map((candidate) => ({...candidate, alg: trimAuf(candidate.alg)}))
		.filter((candidate) => {
			const cube = applyAlg(solvedCube(4), candidate.alg);
			return lastLayerOnly(cube) && lastLayerOriented(cube);
		});
}

const FRONT_EDGES = [-3, 3].map((x) =>
	DEDGES.find((dedge) => dedge[0].some(([p]) => p[0] === x && p[2] === 3))!,
);

function l2eKey(scramble: string) {
	const cube = applyAlg(solvedCube(4), scramble);
	if (!centersSolved(cube)) return null;
	const unpaired = unpairedDedges(cube);
	if (unpaired.length !== 2 || !FRONT_EDGES.every((dedge) => unpaired.includes(dedge)))
		return null;
	const colors = colorMap(cube);
	const wings = FRONT_EDGES.flatMap((dedge) =>
		[...dedge]
			.sort((a, b) => b[0][0][1] - a[0][0][1])
			.map((wing) => {
				const front = wing.find(([, n]) => n[2] === 1)!;
				const side = wing.find(([, n]) => n[2] !== 1)!;
				return [colors.get(stickerKey(...front))!, colors.get(stickerKey(...side))!];
			}),
	);
	const edge = (wing: string[]) => [...wing].sort().join('');
	if (edge(wings[0]) === edge(wings[1])) return null;
	const labels: string[] = [];
	const firstFront = new Map<string, string>();
	return wings
		.map((wing) => {
			const id = edge(wing);
			if (!labels.includes(id)) labels.push(id);
			if (!firstFront.has(id)) firstFront.set(id, wing[0]);
			return `${labels.indexOf(id)}${firstFront.get(id) === wing[0] ? 'a' : 'b'}`;
		})
		.join('');
}

function l2eRows(random: () => number): CatalogAlgorithm[] {
	const cases = new Map<string, string[]>();
	const add = (alg: string) => {
		const key = l2eKey(invertAlg(alg));
		if (key) cases.set(key, [...(cases.get(key) ?? []), alg]);
	};
	for (const first of SLICES) {
		for (const flip of EDGE_FLIPS) {
			for (const last of ['', ...SLICES]) add(cleanAlg(`${first} ${flip} ${last}`));
			for (const setup of EDGE_FLIPS) {
				add(cleanAlg(`${setup} ${first} ${flip} ${invertAlg(first)}`));
			}
		}
	}
	if (cases.size !== 2) throw new Error(`Expected 2 last two edges cases, found ${cases.size}`);
	const score = (alg: string) => {
		const list = tokens(alg);
		const balanced = invertAlg(list[0]) === list[list.length - 1] ? 0 : 1;
		const inner = list.filter((t) => /^[ud]/.test(t)).length;
		const lefty = list.filter((t) => t.startsWith('L')).length;
		return moveCount(alg) * 1000 + balanced * 100 + inner * 10 + lefty;
	};
	const adjustments = AUFS.flatMap((u) => ['', 'D', 'D2', "D'"].map((d) => `${u} ${d}`.trim()));
	return [...cases.entries()]
		.map(([key, algs]) => ({key, algs: [...new Set(algs)].sort((a, b) => score(a) - score(b))}))
		.sort((a, b) => score(a.algs[0]) - score(b.algs[0]) || a.key.localeCompare(b.key))
		.map(({key, algs}, i) => ({
			id: `444_l2e_${i + 1}`,
			name: `L2E ${i + 1}`,
			active: true,
			solution: algs[0],
			scrambles: scramblesFor(
				algs.slice(0, SCRAMBLES_PER_CASE),
				random,
				adjustments,
				(scramble) => l2eKey(scramble) === key,
			),
			event_type: '444',
			algo_type: ALGO_TYPE,
			group_name: 'Last two edges',
			subgroup_name: '',
			img_link: '',
			colors: '',
			rotate: 0,
			sort_order: 0,
		}));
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
		algo_type: ALGO_TYPE,
		group_name: groupName,
		subgroup_name: '',
		img_link: '',
		colors: diagram(applyAlg(solvedCube(4), invertAlg(solution)), orientationOnly),
		rotate: 0,
		sort_order: 0,
	};
}

export function build444Algorithms(): CatalogAlgorithm[] {
	const random = seedrandom('444-parity');
	assertLastLayerAlg(PARITY, true);
	for (const alg of Object.values(PLL_ALGS)) assertLastLayerAlg(alg, true);
	assertLastLayerAlg(OLL_PARITY, false);

	const cases = new Map<string, {alg: string; form: number}[]>();
	for (const candidate of parityCandidates()) {
		const key = caseKey(invertAlg(candidate.alg), 4);
		cases.set(key, [...(cases.get(key) ?? []), candidate]);
	}
	if (cases.size !== 22) throw new Error(`Expected 22 PLL parity cases, found ${cases.size}`);

	const pll = [...cases.values()]
		.map((list) => {
			const sorted = [...new Map(list.map((c) => [c.alg, c])).values()].sort(
				(a, b) => moveCount(a.alg) - moveCount(b.alg) || a.form - b.form,
			);
			const group = cornerGroup(invertAlg(sorted[0].alg));
			return {sorted, group};
		})
		.sort(
			(a, b) =>
				a.group.order - b.group.order ||
				moveCount(a.sorted[0].alg) - moveCount(b.sorted[0].alg) ||
				a.sorted[0].alg.localeCompare(b.sorted[0].alg),
		);

	const rows = [
		...l2eRows(random),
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
	return rows.map((row, i) => ({...row, sort_order: i + 1}));
}

function csvCell(value: string | number | boolean) {
	const text = String(value);
	return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toAlgorithmCsv(rows: CatalogAlgorithm[]) {
	const fields = Object.keys(rows[0]) as (keyof CatalogAlgorithm)[];
	return [
		fields.join(','),
		...rows.map((row) => fields.map((f) => csvCell(row[f])).join(',')),
	].join('\n');
}

if (require.main === module) {
	process.stdout.write(`${toAlgorithmCsv(build444Algorithms())}\n`);
}

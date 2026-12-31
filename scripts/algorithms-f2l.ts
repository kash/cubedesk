import type {CatalogAlgorithm} from '@/shared/algorithms/catalog';
import {
	applyAlg,
	colorMap,
	Face,
	getIsometricFaces,
	invertAlg,
	solvedCube,
	stickerKey,
} from '@/components/algorithms/util/nxn';
import {F2L_SLOTS} from '@/shared/algorithms/f2l';
import {toAlgorithmCsv} from './algorithms-csv';

const GRAY = '#3F464F';

type Slot = keyof typeof F2L_SLOTS;
type F2LCase = [number: string, slot: Slot, solution: string, alternative: string];

const CASES: F2LCase[] = [
	['1', 'FR', "U R U' R'", "R' F R F'"],
	['2', 'FR', "U' F' U F", "F R' F' R"],
	['3', 'FR', "F' U' F", "F' U2 L' U L F"],
	['4', 'FR', "R U R'", "R U' R' U' R U' R'"],
	['5', 'FR', "U' R U R' U' R U2 R'", "U' R U R' U2 R U' R'"],
	['6', 'FR', "U F' U' F U F' U2 F", "U2 F' L' U' L U2 F"],
	['7', 'FR', "U' R U2 R' U' R U2 R'", "U' R U2 R' U2 R U' R'"],
	['8', 'FR', "U F' U2 F U F' U2 F", "F' U' L' U2 L U' F"],
	['9', 'FR', "U F' U' F U' F' U' F", "U' R U' R' U F' U' F"],
	['10', 'FR', "U' R U R' U R U R'", "U2 R U' R' U' R U R'"],
	['11', 'FR', "U' R U2 R' U F' U' F", "F' U L' U2 L U2 F"],
	['12', 'FR', "R' U2 R2 U R2 U R", "U F' U2 F U' R U R'"],
	['13', 'FR', "U F' U F U' F' U' F", "U2 F2 U' F U' F' U2 F2"],
	['14', 'FR', "U' R U' R' U R U R'", "U2 R2 U R' U R U2 R2"],
	['15', 'FR', "F' U F U2 R U R'", "U R' F R F' U R U R'"],
	['16', 'FR', "R U' R' U2 F' U' F", "U R F R U R' U' F' R'"],
	['17', 'FR', "R U2 R' U' R U R'", "U2 R2 U2 F R F' U2 R2"],
	['18', 'FR', "F' U2 F U F' U' F", "U2 F2 U2 R' F' R U2 F2"],
	['19', 'FR', "U R U2 R' U R U' R'", "U R U2 R2 F R F'"],
	['20', 'FR', "U' F' U2 F U' F' U F", "U' F' U2 F2 R' F' R"],
	['21', 'FR', "R U' R' U2 R U R'", "U2 R U R' U R U' R'"],
	['22', 'FR', "F' U F U2 F' U' F", "F' L' U2 L F"],
	['23', 'FR', "U2 R2 U2 R' U' R U' R2", "U F R' F' R U R U R'"],
	['24', 'FR', "U2 F2 U2 F U F' U F2", "F' U' F R U' R' F' U' F"],
	['25', 'FR', "U' F' U' F U R U R'", "U' F' U F U R U' R'"],
	['26', 'FR', "U R U R' U' F' U' F", "U R U' R' U' F' U F"],
	['27', 'FR', "R U' R' U R U' R'", "R U' R2 F R F'"],
	['28', 'FR', "R U2 R' F' U2 F", "F' U F2 R' F' R"],
	['29', 'FR', "F' U' F U F' U' F", "U2 R U' R' F' U' F"],
	['30', 'FR', "R U R' U' R U R'", "U2 F' U F R U R'"],
	['31', 'FR', "R U' R' F' U2 F", "F' U F R U2 R'"],
	['32', 'FR', "R U R' U' R U R' U' R U R'", 'R2 U R2 U R2 U2 R2'],
	['33', 'FR', "U' R U' R' U2 R U' R'", "U' R U' R' U' R U2 R'"],
	['34', 'FR', "U R U R' U2 R U R'", "U' R U2 R' U R U R'"],
	['35', 'FR', "U' R U R' U F' U' F", "U2 R U R' U' F' U F"],
	['36', 'FR', "U F' U' F U' R U R'", "U2 F' U F U R U R'"],
	['37', 'FR', "R U R' U2 R U2 R' U F' U' F", "R2 U2 F R2 F' U2 R' U R'"],
	['38', 'FR', "R U R' U' R U2 R' U' R U R'", "R2 U2 R' U' R U' R' U2 R'"],
	['39', 'FR', "R U' R' U R U2 R' U R U' R'", "R U2 R U R' U R U2 R2"],
	['40', 'FR', "F' U F R U' R' U2 R U R'", "F' L' U2 L F R U R'"],
	['41', 'FR', "R U' R' U2 R U R' F' U' F", "R U' R' F' L' U2 L F"],
	['1', 'BR', "R U' R' B U' B'", "R U' R2 F' U' F R"],
	['1a', 'BR', "F' U' F R' U' R", "R2 U R' U' R U' R"],
	['2', 'BL', "R U' R' L U2 L'", "F' U' F L U' L'"],
	['2a', 'BL', "R' F R F' L U2 L'", "U F' U2 F B' U' B"],
	['3', 'FL', "F' U2 F2 U' F'", "F' U' F2 U2 F'"],
	['3a', 'FL', "F' U' F U2 L' U' L", "U2 R U' R' U L' U' L"],
	['4', 'BR', "R U R' F R' F' U' R", "R U R' U2 B U B'"],
	['4a', 'BR', 'U R U2 R2 U R', 'U R U R2 U2 R'],
	['5', 'BL', "R U R' U L U L'", "U' R U2 R' L U L'"],
	['5a', 'BL', "U R U R' B' U B", "U B' R U2 R' B"],
	['6', 'FL', "R U R' F U F'", "F R' F' R L' U L"],
	['6a', 'FL', "U F' U F L' U L", "U R U R' U' L' U L"],
	['7', 'BR', "U' F' U' F B U B'", "F' U F U' R U R2 U' R"],
	['7a', 'BR', "R U2 R' U R' U' R", "R U R U' R U R2"],
	['8', 'BL', "U F' U2 F L U L'", "R U2 L U2 R' U2 L'"],
	['8a', 'BL', "R U2 R' B' U' B", "U2 R U' R' U B' U B"],
	['9', 'FL', "U' F' U' F U2 F U F'", "U F' U2 F U' F U F'"],
	['9a', 'FL', "R U2 R' U' L' U' L", "U2 R U' R' L' U L"],
	['10', 'BR', "U' R U R2 U' R", "U' F R2 F' R2"],
	['11', 'BL', "U' R U' R' L U' L'", "U' R U' R' U L U2 L'"],
	['12', 'FL', "U2 R U R' L' U L", "U2 R U' R' L' U' L"],
	['13', 'BR', "U R' F R F' R' U' R", "F' U2 F R U2 R2 U' R"],
	['14', 'BL', "U' F R' F' R U L U L'", "U2 L2 D F2 D' L2"],
	['15', 'FL', "U' F R' F' R F U F'", "U2 R U' R2 F R U2 F'"],
	['16', 'BR', "U' F' R' U' R F", "U' F' U' F U R' U' R"],
	['17', 'BL', "U2 R U R' B' U2 B", "U2 L U' F' U F L'"],
	['18', 'FL', "U' R U' R' F U2 F'", "U F' U2 F L' U' L"],
	['19', 'BR', "U F' U F R' U2 R", "U F' U F U R' U R"],
	['20', 'BL', "U R U R' L U L'", "U F' U F B' U B"],
	['21', 'FL', "U R F U F' R'", "U F' U F U' L' U L"],
	['22', 'BR', "R U' R2 U R", 'R U2 R2 U2 R'],
	['23', 'BL', "L F' U F L'", "F' U2 F L U' L'"],
	['24', 'FL', "F' U F2 U' F'", "F2 L F2 L'"],
	['25', 'BR', "F' U2 F R' U R", "F' U R' U2 R F"],
	['26', 'BL', "L R U2 L' R'", "R U2 R' U L U' L'"],
	['27', 'FL', "R U2 R' F U' F'", "F' U' F L' U2 L"],
	['28', 'BR', "R U' R' U' R U' R2 U' R", "R U' R2 U' R U' R' U' R"],
	['29', 'BL', "F' U F R U' R' L U L'", "F' L' U2 L F U2 L U L'"],
	['30', 'FL', "F' U F U R' F R U2 F'", "R U' R' U R U R' U' L' U' L"],
	['31', 'BR', "R U' R' U' F R' F' U2 R", "R2 U' R' U R' U R2 U2 R"],
	['32', 'BL', "F' U F L U' L' U' L U L'", "F' L2 U2 L' U' L U' L2 F"],
	['33', 'FL', "R2 U F' R2 F U' R2 F", "F' U F2 U F' U F U F'"],
	['34', 'BR', "R F R' F' R2 U' R", "F' U' F U R' U R U' R' U' R"],
	['35', 'BL', "R U' R' U' R U R' L U' L'", "R U' R' L F U F' U2 L'"],
	['36', 'FL', "R U' R' U' R U R' F U2 F'", "R U R' U' R U2 R' F U F'"],
	['37', 'BR', "R' F R F2 U2 F R' U' R", "F' U F R' U' R U2 R' U R"],
	['38', 'BL', "R L2 U L' U L U2 L2 R'", "R U R' L U' L' U L U L'"],
	['39', 'FL', "F' R' F R F2 U F'", "R U R' U2 R U' R' U2 F U F'"],
	['40', 'BR', "R U2 R' U R U2 R2 U' R", "R U R U2 R2 U2 R U' R"],
	['41', 'BL', "F' U F U' R U2 R' L U' L'", "L F' U F2 U2 F' U2 L'"],
	['42', 'FL', "F' U F2 U2 F' U2 F U' F'", "F' U F2 U2 R U' R' U F'"],
	['43', 'FL', "U F' U' F2 U F'", "U R' F2 R F2"],
	['44', 'BL', "U2 F' L U L' F", "U2 F' U' F L U2 L'"],
	['45', 'BR', "U R' U' R2 U R2 U' R", "U R2 U' R' U R U' R"],
];

function diagram(slot: Slot, setup: string) {
	const cube = solvedCube(3);
	cube.stickers = cube.stickers.filter(
		({p: [x, y, z]}) => y !== 2 && (slot === 'FR' || x !== 2 || z !== 2),
	);
	const colors = colorMap(applyAlg(cube, setup));
	const palette: Record<Face, string> = {...F2L_SLOTS[slot], U: GRAY, D: '#FFFFFF'};
	const {F, U, R} = getIsometricFaces(3, (p, n) => {
		const face = colors.get(stickerKey(p, n));
		return face ? palette[face] : GRAY;
	});
	return [...F, ...U, ...R].join(',');
}

export function buildF2LAlgorithms(): CatalogAlgorithm[] {
	const seen = new Set<string>();
	return CASES.map(([number, slot, solution, alternative], index) => {
		const basic = slot === 'FR';
		const prefix = basic ? 'F2L' : 'AF2L';
		const name = `${prefix} ${number}`;
		const setups = [solution, alternative].map(invertAlg);
		const colors = diagram(slot, setups[0]);
		if (seen.has(colors) || colors !== diagram(slot, setups[1])) {
			throw new Error(`Duplicate or inconsistent F2L case: ${name}`);
		}
		seen.add(colors);
		return {
			id: `333_${prefix.toLowerCase()}_${number}`,
			name,
			active: true,
			solution: [solution, alternative].join('\n'),
			scrambles: setups.join('\n'),
			event_type: '333',
			algo_type: 'F2L',
			group_name: basic ? 'Basic F2L' : 'Advanced F2L',
			subgroup_name: '',
			img_link: '',
			colors,
			rotate: 0,
			sort_order: index + 1,
		};
	});
}

if (require.main === module) {
	process.stdout.write(`${toAlgorithmCsv(buildF2LAlgorithms())}\n`);
}

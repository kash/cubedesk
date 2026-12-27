import {cornerStickers} from '@/util/scramble/puzzles/cornerStickers';
import {buildOrbit, rotate, shortScramble, stickerTurns} from '@/util/scramble/puzzles/shortSearch';
import {Random} from '@/util/scramble/random';

const centers = Object.keys(cornerStickers);
const corners = Object.values(cornerStickers).flat();
const colors = 'WOGRBY';

function createOrbits() {
	const axes = ['ULB', 'DRB', 'DLF', 'DBL'];
	const turns = axes.map((axis) => {
		const opposites = rotate(axis, 'UD', 'LR', 'FB');
		return (sticker: string) => {
			const common = [...sticker].filter((face) => axis.includes(face)).length;
			return common * 2 > sticker.length ? rotate(sticker, axis, opposites) : sticker;
		};
	});

	return {
		centerOrbit: buildOrbit(colors, stickerTurns(centers, turns)),
		cornerOrbit: buildOrbit(
			[...colors].map((color) => color.repeat(4)).join(''),
			stickerTurns(corners, turns),
		),
	};
}

let orbits: ReturnType<typeof createOrbits>;

export function generateSkewb(random: Random) {
	const {centerOrbit, cornerOrbit} = (orbits ??= createOrbits());
	const {
		scramble,
		first: centerColors,
		second: cornerColors,
	} = shortScramble(random, 'URLB', centerOrbit, cornerOrbit, 7);
	const state = centers
		.map((_, i) => centerColors[i] + cornerColors.slice(i * 4, i * 4 + 4))
		.join('');
	return {scramble, state};
}

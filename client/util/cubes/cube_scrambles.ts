export interface ScrambleType {
	name: string;
	id: string;
	size?: number;
}

function getCubeScramble(name: string, id: string, size?: number): ScrambleType {
	const data: ScrambleType = {
		name,
		id,
	};

	if (size) {
		data.size = size;
	}

	return data;
}

// Use getCubeScramble to replace the objects in CUBE_SCRAMBLES

export const CUBE_SCRAMBLES: Record<string, ScrambleType> = {
	'222': getCubeScramble('2x2', '222', 2),
	'333': getCubeScramble('3x3', '333', 3),
	'333bl': getCubeScramble('3x3 Blind', '333', 3),
	'444': getCubeScramble('4x4', '444', 4),
	'555': getCubeScramble('5x5', '555', 5),
	'666': getCubeScramble('6x6', '666', 6),
	'777': getCubeScramble('7x7', '777', 7),
	pyram: getCubeScramble('Pyraminx', 'pyraminx'),
	skewb: getCubeScramble('Skewb', 'skewb'),
	sq1: getCubeScramble('Square-1', 'square1'),
	clock: getCubeScramble('Clock', 'clock'),
	minx: getCubeScramble('Megaminx', 'megaminx'),
	fto: getCubeScramble('FTO', 'fto'),
	none: getCubeScramble('None', 'none'),
};

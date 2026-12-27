export interface ScrambleType {
	name: string;
	id: string;
	size?: number;
}

const scrambleTypes: ScrambleType[] = [
	{id: '222', name: '2x2', size: 2},
	{id: '333', name: '3x3', size: 3},
	{id: '333bl', name: '3x3 Blind', size: 3},
	{id: '444', name: '4x4', size: 4},
	{id: '555', name: '5x5', size: 5},
	{id: '666', name: '6x6', size: 6},
	{id: '777', name: '7x7', size: 7},
	{id: 'pyram', name: 'Pyraminx'},
	{id: 'skewb', name: 'Skewb'},
	{id: 'sq1', name: 'Square-1'},
	{id: 'clock', name: 'Clock'},
	{id: 'minx', name: 'Megaminx'},
	{id: 'fto', name: 'FTO'},
	{id: 'none', name: 'None'},
];

export const CUBE_SCRAMBLES: Record<string, ScrambleType> = Object.fromEntries(
	scrambleTypes.map((scramble) => [scramble.id, scramble]),
);

import type {AlgorithmRecord} from '@/types/algorithms';

const GREEN = '#19C76B';
const ORANGE = '#FF8A06';
const BLUE = '#3885FF';
const RED = '#FF4343';

export const F2L_SLOTS = {
	FR: {name: 'front right', F: GREEN, R: ORANGE, B: BLUE, L: RED},
	BR: {name: 'back right', F: RED, R: GREEN, B: ORANGE, L: BLUE},
	BL: {name: 'back left', F: BLUE, R: RED, B: GREEN, L: ORANGE},
	FL: {name: 'front left', F: ORANGE, R: BLUE, B: RED, L: GREEN},
};

type Case = Pick<AlgorithmRecord, 'event_type' | 'algo_type' | 'colors'>;

export function isF2L(algo: Case) {
	return algo.event_type === '333' && algo.algo_type === 'F2L';
}

export function getF2LDiagram(algo: Case) {
	if (!isF2L(algo)) return null;
	const colors = algo.colors?.split(',');
	if (colors?.length !== 27) return null;
	return {F: colors.slice(0, 9), U: colors.slice(9, 18), R: colors.slice(18)};
}

export function getF2LSlot(algo: Case) {
	const faces = getF2LDiagram(algo);
	if (!faces) return null;
	return Object.values(F2L_SLOTS).find((slot) => slot.F === faces.F[4] && slot.R === faces.R[4])
		?.name;
}

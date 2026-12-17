import {SceneFactory} from '../types';
import {createDrift} from './drift';
import {createLattice} from './lattice';

export type BackdropVariant = 'drift' | 'lattice';

export const SCENES: Record<BackdropVariant, SceneFactory> = {
	drift: createDrift,
	lattice: createLattice,
};

export const DEFAULT_PIXEL_RATIO: Record<BackdropVariant, number> = {
	drift: 1.25,
	lattice: 1,
};

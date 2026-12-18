import type {CubePose} from '@/components/recap/fx/cube';

export type StageId =
	| 'intro'
	| 'solves'
	| 'days'
	| 'months'
	| 'events'
	| 'progress'
	| 'fastest'
	| 'habits'
	| 'matches'
	| 'community'
	| 'summary';

interface StageLook {
	palette: [string, string];
	wide: CubePose;
	tall: CubePose;
}

export const DEFAULT_SCRAMBLE =
	"R U2 F' L D2 B R' U F2 L' D B2 R2 U' F L2 D' B' R U L' F2 D R' B U2 L F' D2 R B' U' L2 F D' R2";

export const STAGE_LOOKS: Record<StageId, StageLook> = {
	intro: {
		palette: ['#2ee59d', '#4da3ff'],
		wide: {x: 0.5, y: 0.25, scale: 0.21, rotation: [0.52, -0.68, 0], drift: 0.25},
		tall: {x: 0.5, y: 0.25, scale: 0.34, rotation: [0.52, -0.68, 0], drift: 0.25},
	},
	solves: {
		palette: ['#4da3ff', '#a78bfa'],
		wide: {x: 0.78, y: 0.34, scale: 0.25, rotation: [0.45, -0.55, 0.05]},
		tall: {x: 0.76, y: 0.16, scale: 0.2, rotation: [0.45, -0.55, 0.05]},
	},
	days: {
		palette: ['#2ee59d', '#ffd500'],
		wide: {x: 0.83, y: 0.25, scale: 0.15, rotation: [0.6, 0.6, -0.08]},
		tall: {x: 0.8, y: 0.14, scale: 0.17, rotation: [0.6, 0.6, -0.08]},
	},
	months: {
		palette: ['#ff9f43', '#ff5a4f'],
		wide: {x: 0.8, y: 0.28, scale: 0.17, rotation: [0.35, -0.9, 0.1]},
		tall: {x: 0.8, y: 0.14, scale: 0.17, rotation: [0.35, -0.9, 0.1]},
	},
	events: {
		palette: ['#a78bfa', '#ff6fb1'],
		wide: {x: 0.82, y: 0.27, scale: 0.17, rotation: [0.62, -0.4, -0.06]},
		tall: {x: 0.8, y: 0.14, scale: 0.17, rotation: [0.62, -0.4, -0.06]},
	},
	progress: {
		palette: ['#2ee59d', '#4da3ff'],
		wide: {x: 0.83, y: 0.26, scale: 0.16, rotation: [0.4, 0.75, 0.05]},
		tall: {x: 0.8, y: 0.14, scale: 0.17, rotation: [0.4, 0.75, 0.05]},
	},
	fastest: {
		palette: ['#ffd500', '#ff9f43'],
		wide: {x: 0.8, y: 0.38, scale: 0.26, rotation: [0.5, -0.7, 0], drift: 0.35},
		tall: {x: 0.74, y: 0.18, scale: 0.22, rotation: [0.5, -0.7, 0], drift: 0.35},
	},
	habits: {
		palette: ['#4da3ff', '#2ee59d'],
		wide: {x: 0.84, y: 0.24, scale: 0.14, rotation: [0.7, 0.5, 0.1]},
		tall: {x: 0.82, y: 0.13, scale: 0.16, rotation: [0.7, 0.5, 0.1]},
	},
	matches: {
		palette: ['#ff5a4f', '#a78bfa'],
		wide: {x: 0.76, y: 0.46, scale: 0.24, rotation: [0.42, -0.6, -0.05]},
		tall: {x: 0.76, y: 0.17, scale: 0.21, rotation: [0.42, -0.6, -0.05]},
	},
	community: {
		palette: ['#ffb020', '#ff4fa3'],
		wide: {x: 0.8, y: 0.3, scale: 0.2, rotation: [0.48, -0.72, 0.04], drift: 0.3},
		tall: {x: 0.76, y: 0.16, scale: 0.2, rotation: [0.48, -0.72, 0.04], drift: 0.3},
	},
	summary: {
		palette: ['#2ee59d', '#ffd500'],
		wide: {x: 0.5, y: 0.23, scale: 0.19, rotation: [0.52, -0.68, 0]},
		tall: {x: 0.5, y: 0.2, scale: 0.28, rotation: [0.52, -0.68, 0]},
	},
};

export function getCubeScramble(scramble: string | null | undefined) {
	const moves = (scramble ?? '').trim().split(/\s+/);
	if (moves.length >= 12 && moves.every((move) => /^[RLUDFB](2|')?$/.test(move))) {
		return moves.join(' ');
	}
	return null;
}

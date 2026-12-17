import type {RecapBackdrop} from '@/components/recap/fx/backdrop';
import type {CubePose, RecapCube} from '@/components/recap/fx/cube';
import {RefObject, useEffect, useRef} from 'react';

interface SceneState {
	step: number;
	total: number;
	direction: 1 | -1;
	palette: [string, string];
	pose: CubePose;
	scramble: string;
}

interface Scene {
	backdrop: RecapBackdrop | null;
	cube: RecapCube | null;
	scramble: string;
}

function createCanvas(host: HTMLElement, className: string) {
	const canvas = document.createElement('canvas');
	canvas.className = className;
	canvas.setAttribute('aria-hidden', 'true');
	host.appendChild(canvas);
	return canvas;
}

export function useRecapScene(host: RefObject<HTMLDivElement | null>, state: SceneState) {
	const scene = useRef<Scene | null>(null);
	const latest = useRef(state);
	const applied = useRef(-1);

	useEffect(() => {
		latest.current = state;
	});

	useEffect(() => {
		const element = host.current;
		if (!element) {
			return;
		}

		let disposed = false;
		const backdropCanvas = createCanvas(element, 'recap-layer');
		const cubeCanvas = createCanvas(element, 'recap-layer');
		const current: Scene = {backdrop: null, cube: null, scramble: ''};
		scene.current = current;

		function onResize() {
			current.backdrop?.resize();
		}

		function onPointerMove(event: PointerEvent) {
			const rect = element?.getBoundingClientRect();
			if (!rect || !rect.width || !rect.height) {
				return;
			}
			current.backdrop?.setPointer(
				((event.clientX - rect.left) / rect.width) * 2 - 1,
				1 - ((event.clientY - rect.top) / rect.height) * 2,
			);
		}

		Promise.all([
			import('@/components/recap/fx/backdrop'),
			import('@/components/recap/fx/cube'),
		])
			.then(([{RecapBackdrop}, {RecapCube}]) => {
				if (disposed) {
					return;
				}

				const initial = latest.current;
				try {
					const backdrop = new RecapBackdrop(backdropCanvas, {palette: initial.palette});
					if (backdrop.supported) {
						current.backdrop = backdrop;
						element.setAttribute('data-backdrop', '');
					} else {
						backdrop.dispose();
					}
				} catch (error) {
					console.error(error);
				}

				try {
					const cube = new RecapCube(cubeCanvas, {
						scramble: initial.scramble,
						pose: initial.pose,
						accent: initial.palette[0],
						accent2: initial.palette[1],
					});
					cube.goToStep(initial.step, initial.total, {immediate: true});
					current.cube = cube;
					current.scramble = initial.scramble;
					applied.current = initial.step;
				} catch (error) {
					console.error(error);
				}
			})
			.catch((error) => console.error(error));

		window.addEventListener('resize', onResize);
		element.addEventListener('pointermove', onPointerMove);

		return () => {
			disposed = true;
			window.removeEventListener('resize', onResize);
			element.removeEventListener('pointermove', onPointerMove);
			current.backdrop?.dispose();
			current.cube?.dispose();
			backdropCanvas.remove();
			cubeCanvas.remove();
			scene.current = null;
		};
	}, [host]);

	const {step, total, direction, palette, pose, scramble} = state;
	const [accent, accent2] = palette;

	useEffect(() => {
		const current = scene.current;
		if (!current) {
			return;
		}

		current.backdrop?.setPalette(accent, accent2);
		const cube = current.cube;
		if (!cube) {
			return;
		}

		cube.setAccent(accent, accent2);
		cube.setPose(pose);

		if (current.scramble !== scramble) {
			current.scramble = scramble;
			cube.setScramble(scramble);
			cube.goToStep(step, total, {immediate: true});
			applied.current = step;
			return;
		}

		if (applied.current !== step) {
			current.backdrop?.pulse(direction);
		}
		applied.current = step;

		cube.goToStep(step, total).then(() => {
			if (scene.current === current && step === total - 1 && cube.solved) {
				cube.celebrate();
			}
		});
	}, [step, total, direction, accent, accent2, pose, scramble]);
}

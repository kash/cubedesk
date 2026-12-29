import {CAP_SURFACE, createCubeScene} from '@/components/common/cube/scene';
import {CanvasTexture, Mesh, MeshBasicMaterial, PlaneGeometry} from 'three';

export const DEFAULT_SCRAMBLE = "R2 U' F B2 L' D R F2 D' B R2 L U2 F' D2 L2 R' B2 U";

export function parseScramble(value?: string | null) {
	const tokens = value?.trim().split(/\s+/);
	return tokens && tokens.length <= 40 && tokens.every((token) => /^[UDFBRL][2']?$/.test(token))
		? tokens
		: null;
}

function yearStamp(year: number) {
	const canvas = document.createElement('canvas');
	canvas.width = canvas.height = 256;
	const ctx = canvas.getContext('2d')!;
	ctx.fillStyle = '#202020';
	ctx.font = '900 185px Arial, sans-serif';
	ctx.textAlign = 'center';
	ctx.fillText(String(year).slice(-2), 128, 194);
	return new CanvasTexture(canvas);
}

export function createRecapCube(canvas: HTMLCanvasElement, scramble: string[], year: number) {
	const scene = createCubeScene(canvas, scramble, 3);
	if (!scene) return null;
	const {cube, draw: drawCube} = scene;
	const stamp = yearStamp(year);
	const ink = new MeshBasicMaterial({map: stamp, transparent: true});
	const label = new PlaneGeometry(0.62, 0.62);
	const print = new Mesh(label, ink);
	print.rotation.x = -Math.PI / 2;
	cube.add(print);
	const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
	let frame = 0;
	let cursor = scramble.length + 1;
	let progress = 0;
	let opening = 1;
	let target = 0;
	let destination = cursor;

	function draw() {
		const lift = Math.max(0, cursor - scramble.length);
		const spread = lift * lift * (3 - 2 * lift) * (1 + opening * 0.65);
		print.position.y = 1 + CAP_SURFACE + 0.001 + spread * 0.23;
		print.rotation.z = spread * 0.25;
		cube.rotation.set(
			0.49 + Math.sin(progress * Math.PI * 3) * 0.16,
			-0.72 + Math.sin(progress * Math.PI * 4) * 0.34 - opening * 0.6,
			-0.1 * (1 - progress),
			'ZXY',
		);
		drawCube(cursor, spread);
	}

	function settle() {
		cancelAnimationFrame(frame);
		progress = target;
		cursor = destination;
		opening = 0;
		draw();
	}

	function show(value: number, remaining: number) {
		target = value;
		destination = value === 0 ? scramble.length + 1 : remaining;
		const distance = Math.abs(destination - cursor);
		if (motion.matches) return settle();
		if (distance > 6) {
			settle();
			canvas.animate([{opacity: 0}, {opacity: 1}], {duration: 300, easing: 'ease-out'});
			return;
		}

		cancelAnimationFrame(frame);
		const from = cursor;
		const startProgress = progress;
		const startOpen = opening;
		const duration = Math.max(800, distance * 350);
		const start = performance.now();
		function advance(now: number) {
			const t = Math.max(0, Math.min(1, (now - start) / duration));
			const ease = t * t * (3 - 2 * t);
			progress = startProgress + (target - startProgress) * ease;
			opening = startOpen * (1 - ease);
			cursor = t === 1 ? destination : from + (destination - from) * t;
			draw();
			if (t < 1) frame = requestAnimationFrame(advance);
		}
		frame = requestAnimationFrame(advance);
	}

	motion.addEventListener('change', settle);

	return {
		show,
		rotate: scene.rotate,
		dispose() {
			cancelAnimationFrame(frame);
			motion.removeEventListener('change', settle);
			for (const resource of [stamp, ink, label]) resource.dispose();
			scene.dispose();
		},
	};
}

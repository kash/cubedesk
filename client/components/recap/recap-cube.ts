import {
	CanvasTexture,
	Color,
	Group,
	Mesh,
	MeshBasicMaterial,
	PerspectiveCamera,
	PlaneGeometry,
	Quaternion,
	Scene,
	ShaderMaterial,
	Vector3,
	WebGLRenderer,
} from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry';

const CAP_OFFSET = 0.467;
const CAP_DEPTH = 0.125;

const faces = {
	U: {normal: new Vector3(0, 1, 0), color: '#f6f3e8'},
	D: {normal: new Vector3(0, -1, 0), color: '#ffc744'},
	F: {normal: new Vector3(0, 0, 1), color: '#24be95'},
	B: {normal: new Vector3(0, 0, -1), color: '#468afa'},
	R: {normal: new Vector3(1, 0, 0), color: '#ec4543'},
	L: {normal: new Vector3(-1, 0, 0), color: '#ff772c'},
};

export const DEFAULT_SCRAMBLE = "R2 U' F B2 L' D R F2 D' B R2 L U2 F' D2 L2 R' B2 U";

export function parseScramble(value?: string | null) {
	const tokens = value?.trim().split(/\s+/);
	return tokens && tokens.length <= 40 && tokens.every((token) => /^[UDFBRL][2']?$/.test(token))
		? tokens
		: null;
}

function studioMaterial(color: string, body = false) {
	return new ShaderMaterial({
		uniforms: {pigment: {value: new Color(color)}, body: {value: body}},
		vertexShader: `
			varying vec3 surface;
			varying vec3 local;
			varying vec3 view;
			void main() {
				local = position;
				surface = normalize(normalMatrix * normal);
				vec4 p = modelViewMatrix * vec4(position, 1.);
				view = -p.xyz;
				gl_Position = projectionMatrix * p;
			}
		`,
		fragmentShader: `
			uniform vec3 pigment;
			uniform bool body;
			varying vec3 surface;
			varying vec3 local;
			varying vec3 view;
			void main() {
				vec3 n = normalize(surface);
				vec3 v = normalize(view);
				vec3 r = reflect(-v, n);
				float key = max(0., dot(n, normalize(vec3(-.55, .9, .6))));
				float fill = max(0., dot(n, normalize(vec3(.8, .0, .4))));
				float rim = pow(1. - max(0., dot(n, v)), 3.);
				float softbox = smoothstep(.83, 1., dot(r, normalize(vec3(-.5, .9, .25))));
				float strip = smoothstep(.95, 1., dot(r, normalize(vec3(.95, .4, -.45))));
				float grain = fract(sin(dot(floor(local.xy * 390.), vec2(12.9898,78.233))) * 43758.5453);
				vec3 base = pigment * (.61 + .4 * key + .18 * fill + .05 * n.y);
				float shine = .12 * rim + .19 * softbox + .26 * strip;
				if (body) {
					vec3 d = abs(local);
					float radius = length(local - sign(local) * step(.489, d) * .489);
					float grooves = smoothstep(.82, 1., cos(94. * radius)) * (1. - smoothstep(.32, .43, radius));
					shine *= .32;
					base *= .9 - .48 * grooves;
				}
				gl_FragColor = vec4(base + shine + (grain - .5) * .024, 1.);
			}
		`,
	});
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
	const context = canvas.getContext('webgl2', {alpha: true, antialias: true});
	if (!context) return null;

	const renderer = new WebGLRenderer({canvas, context, alpha: true, antialias: true});
	const camera = new PerspectiveCamera(25, 1, 0.1, 30);
	camera.position.z = 13;
	const scene = new Scene();
	const orbit = new Group();
	const cube = new Group();
	scene.add(orbit);
	orbit.add(cube);

	const shell = new RoundedBoxGeometry(0.979, 0.979, 0.979, 4, 0.135);
	const graphite = studioMaterial('#292a2d', true);
	const tile = new RoundedBoxGeometry(0.875, 0.875, 0.32, 5, 0.148).scale(1, 1, CAP_DEPTH / 0.32);
	const stamp = yearStamp(year);
	const ink = new MeshBasicMaterial({map: stamp, transparent: true});
	const label = new PlaneGeometry(0.62, 0.62);
	const print = new Mesh(label, ink);
	print.rotation.x = -Math.PI / 2;
	cube.add(print);
	const surfaces = Object.values(faces).map(({normal, color}) => ({
		normal,
		material: studioMaterial(color),
	}));
	const moves = scramble.map((token) => ({
		axis: faces[token[0] as keyof typeof faces].normal,
		angle: ((token.endsWith('2') ? -2 : token.endsWith("'") ? 1 : -1) * Math.PI) / 2,
	}));
	const pieces: {home: Vector3; piece: Mesh; states: Quaternion[]}[] = [];
	const zAxis = faces.F.normal;
	for (let i = 0; i < 27; i++) {
		const home = new Vector3((i % 3) - 1, (Math.floor(i / 3) % 3) - 1, Math.floor(i / 9) - 1);
		if (!home.lengthSq()) continue;
		const piece = new Mesh(shell, graphite);
		for (const {normal, material} of surfaces) {
			if (normal.dot(home) !== 1) continue;
			const cap = new Mesh(tile, material);
			cap.quaternion.setFromUnitVectors(zAxis, normal);
			cap.position.copy(normal).multiplyScalar(CAP_OFFSET);
			piece.add(cap);
		}
		cube.add(piece);

		const states = [new Quaternion()];
		const position = home.clone();
		for (const {axis, angle} of moves) {
			const previous = states[states.length - 1];
			if (axis.dot(position) > 0.5) {
				const next = new Quaternion().setFromAxisAngle(axis, angle).multiply(previous);
				states.push(next);
				position.copy(home).applyQuaternion(next).round();
			} else {
				states.push(previous);
			}
		}
		pieces.push({home, piece, states});
	}

	const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
	const rotation = new Quaternion();
	let frame = 0;
	let cursor = moves.length + 1;
	let progress = 0;
	let opening = 1;
	let target = 0;
	let destination = cursor;

	function draw() {
		const index = Math.min(moves.length, Math.floor(cursor));
		const fraction = cursor - index;
		const move = moves[index];
		if (move) {
			const eased = fraction * fraction * (3 - 2 * fraction);
			rotation.setFromAxisAngle(move.axis, move.angle * eased);
		}
		const lift = Math.max(0, cursor - moves.length);
		const spread = lift * lift * (3 - 2 * lift) * (1 + opening * 0.65);
		print.position.y = 1 + CAP_OFFSET + CAP_DEPTH / 2 + 0.001 + spread * 0.23;
		print.rotation.z = spread * 0.25;
		for (const {piece, states, home} of pieces) {
			piece.quaternion.copy(states[index]);
			if (move && states[index] !== states[index + 1]) piece.quaternion.premultiply(rotation);
			piece.position.copy(home).applyQuaternion(piece.quaternion);
			if (spread > 0) {
				const layer = Math.round(piece.position.y);
				const angle = spread * layer * 0.25;
				piece.position.applyAxisAngle(faces.U.normal, angle);
				piece.position.y += spread * layer * 0.23;
				piece.rotateOnWorldAxis(faces.U.normal, angle);
			}
		}
		cube.rotation.set(
			0.49 + Math.sin(progress * Math.PI * 3) * 0.16,
			-0.72 + Math.sin(progress * Math.PI * 4) * 0.34 - opening * 0.6,
			-0.1 * (1 - progress),
			'ZXY',
		);
		renderer.render(scene, camera);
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
		destination = value === 0 ? moves.length + 1 : remaining;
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

	const observer = new ResizeObserver(() => {
		const size = Math.min(
			1024,
			Math.round(canvas.clientWidth * Math.max(1.5, window.devicePixelRatio)),
		);
		if (size > 0) {
			renderer.setSize(size, size, false);
			draw();
		}
	});
	observer.observe(canvas);
	motion.addEventListener('change', settle);

	return {
		show,
		rotate(dx: number, dy: number) {
			const scale = (Math.PI * 1.5) / canvas.clientWidth;
			orbit.rotateOnWorldAxis(faces.U.normal, dx * scale);
			orbit.rotateOnWorldAxis(faces.R.normal, dy * scale);
			draw();
		},
		dispose() {
			cancelAnimationFrame(frame);
			observer.disconnect();
			motion.removeEventListener('change', settle);
			for (const resource of [shell, graphite, tile, stamp, ink, label]) resource.dispose();
			surfaces.forEach(({material}) => material.dispose());
			renderer.dispose();
		},
	};
}

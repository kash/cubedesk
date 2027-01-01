import {
	Color,
	Group,
	Mesh,
	PerspectiveCamera,
	Quaternion,
	Scene,
	ShaderMaterial,
	Vector3,
	WebGLRenderer,
} from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry';

const CAP_OFFSET = 0.467;
const CAP_DEPTH = 0.125;
export const CAP_SURFACE = CAP_OFFSET + CAP_DEPTH / 2;

const faces = {
	U: {normal: new Vector3(0, 1, 0), color: '#f6f3e8'},
	D: {normal: new Vector3(0, -1, 0), color: '#ffc744'},
	F: {normal: new Vector3(0, 0, 1), color: '#24be95'},
	B: {normal: new Vector3(0, 0, -1), color: '#468afa'},
	R: {normal: new Vector3(1, 0, 0), color: '#ec4543'},
	L: {normal: new Vector3(-1, 0, 0), color: '#ff772c'},
};

const LAYERS: Record<string, {face: keyof typeof faces; from: number; to: number}> = {
	M: {face: 'L', from: 0, to: 0},
	E: {face: 'D', from: 0, to: 0},
	S: {face: 'F', from: 0, to: 0},
	x: {face: 'R', from: -Infinity, to: Infinity},
	y: {face: 'U', from: -Infinity, to: Infinity},
	z: {face: 'F', from: -Infinity, to: Infinity},
};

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

export function createCubeScene(canvas: HTMLCanvasElement, turns: string[], size: number) {
	const context = canvas.getContext('webgl2', {alpha: true, antialias: true});
	if (!context) return null;

	const renderer = new WebGLRenderer({canvas, context, alpha: true, antialias: true});
	const camera = new PerspectiveCamera(25, 1, 0.1, 30);
	camera.position.z = (13 * size) / 3;
	const scene = new Scene();
	const orbit = new Group();
	const initialView = orbit.quaternion.clone();
	const cube = new Group();
	scene.add(orbit);
	orbit.add(cube);

	const shell = new RoundedBoxGeometry(0.979, 0.979, 0.979, 4, 0.135);
	const graphite = studioMaterial('#292a2d', true);
	const tile = new RoundedBoxGeometry(0.875, 0.875, 0.32, 5, 0.148).scale(1, 1, CAP_DEPTH / 0.32);
	const surfaces = Object.values(faces).map(({normal, color}) => ({
		normal,
		material: studioMaterial(color),
	}));
	const outer = (size - 1) / 2;
	const moves = turns.map((token) => {
		const face = token[0].toUpperCase() as keyof typeof faces;
		const layers = LAYERS[token[0]] ?? {
			face,
			from: token[0] === face ? outer : outer - 1,
			to: outer,
		};
		return {
			...layers,
			axis: faces[layers.face].normal,
			angle: ((token.endsWith('2') ? -2 : token.endsWith("'") ? 1 : -1) * Math.PI) / 2,
		};
	});
	const pieces: {home: Vector3; piece: Mesh; states: Quaternion[]}[] = [];
	const zAxis = faces.F.normal;
	for (let i = 0; i < size ** 3; i++) {
		const home = new Vector3(
			(i % size) - outer,
			(Math.floor(i / size) % size) - outer,
			Math.floor(i / (size * size)) - outer,
		);
		if (!home.lengthSq()) continue;
		const piece = new Mesh(shell, graphite);
		for (const {normal, material} of surfaces) {
			if (normal.dot(home) !== outer) continue;
			const cap = new Mesh(tile, material);
			cap.quaternion.setFromUnitVectors(zAxis, normal);
			cap.position.copy(normal).multiplyScalar(CAP_OFFSET);
			piece.add(cap);
		}
		cube.add(piece);

		const states = [new Quaternion()];
		const position = home.clone();
		for (const {axis, angle, from, to} of moves) {
			const previous = states[states.length - 1];
			const layer = axis.dot(position);
			if (layer >= from && layer <= to) {
				const next = new Quaternion().setFromAxisAngle(axis, angle).multiply(previous);
				states.push(next);
				position
					.copy(home)
					.applyQuaternion(next)
					.multiplyScalar(2)
					.round()
					.multiplyScalar(0.5);
			} else {
				states.push(previous);
			}
		}
		pieces.push({home, piece, states});
	}

	const rotation = new Quaternion();

	function render() {
		renderer.render(scene, camera);
	}

	function draw(cursor: number, spread = 0) {
		const index = Math.min(moves.length, Math.floor(cursor));
		const fraction = cursor - index;
		const move = moves[index];
		if (move) {
			const eased = fraction * fraction * (3 - 2 * fraction);
			rotation.setFromAxisAngle(move.axis, move.angle * eased);
		}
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
		render();
	}

	const observer = new ResizeObserver(() => {
		const pixels = Math.min(
			1024,
			Math.round(canvas.clientWidth * Math.max(1.5, window.devicePixelRatio)),
		);
		if (pixels > 0) {
			renderer.setSize(pixels, pixels, false);
			render();
		}
	});
	observer.observe(canvas);

	return {
		cube,
		draw,
		rotate(dx: number, dy: number) {
			const scale = (Math.PI * 1.5) / canvas.clientWidth;
			orbit.rotateOnWorldAxis(faces.U.normal, dx * scale);
			orbit.rotateOnWorldAxis(faces.R.normal, dy * scale);
			render();
			return orbit.quaternion.angleTo(initialView) > 0.001;
		},
		resetView() {
			orbit.quaternion.copy(initialView);
			render();
		},
		dispose() {
			observer.disconnect();
			for (const resource of [shell, graphite, tile]) resource.dispose();
			surfaces.forEach(({material}) => material.dispose());
			renderer.dispose();
		},
	};
}

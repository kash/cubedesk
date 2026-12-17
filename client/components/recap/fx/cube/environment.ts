import {
	BackSide,
	BoxGeometry,
	Color,
	DoubleSide,
	Mesh,
	MeshBasicMaterial,
	PlaneGeometry,
	PMREMGenerator,
	Scene,
	WebGLRenderer,
	WebGLRenderTarget,
} from 'three';

interface Panel {
	position: [number, number, number];
	size: [number, number];
	color: number;
	intensity: number;
}

const PANELS: Panel[] = [
	{position: [0, 9, 3], size: [6, 3], color: 0xffffff, intensity: 1.8},
	{position: [-4, 8, 7], size: [0.7, 9], color: 0xffffff, intensity: 9},
	{position: [-9, 3, 5], size: [3, 6], color: 0xdfe9ff, intensity: 2},
	{position: [9, 1, 3], size: [0.8, 10], color: 0xffffff, intensity: 11},
	{position: [8, 6, 6], size: [0.6, 7], color: 0xfff1dc, intensity: 8},
	{position: [5, 3, 10], size: [3, 3], color: 0xfff3e2, intensity: 1.6},
	{position: [-7, -2, -8], size: [1.5, 10], color: 0xbcd4ff, intensity: 5},
	{position: [8, 2, -8], size: [1.5, 10], color: 0xffd9c2, intensity: 4},
	{position: [0, -9, 0], size: [12, 12], color: 0x7f8cab, intensity: 0.2},
	{position: [-5, -1, 9], size: [5, 0.5], color: 0xffffff, intensity: 5},
];

export function createEnvironment(renderer: WebGLRenderer): WebGLRenderTarget {
	const scene = new Scene();
	const disposables: Array<{dispose: () => void}> = [];

	const roomGeometry = new BoxGeometry(40, 40, 40);
	const roomMaterial = new MeshBasicMaterial({color: 0x05060a, side: BackSide});
	scene.add(new Mesh(roomGeometry, roomMaterial));
	disposables.push(roomGeometry, roomMaterial);

	for (const panel of PANELS) {
		const geometry = new PlaneGeometry(panel.size[0], panel.size[1]);
		const material = new MeshBasicMaterial({
			color: new Color(panel.color).multiplyScalar(panel.intensity),
			side: DoubleSide,
		});
		const mesh = new Mesh(geometry, material);
		mesh.position.set(panel.position[0], panel.position[1], panel.position[2]);
		mesh.lookAt(0, 0, 0);
		scene.add(mesh);
		disposables.push(geometry, material);
	}

	const generator = new PMREMGenerator(renderer);
	const target = generator.fromScene(scene, 0.035);
	generator.dispose();
	for (const item of disposables) {
		item.dispose();
	}
	return target;
}

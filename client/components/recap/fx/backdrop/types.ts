export type Vec3 = [number, number, number];

export interface FrameState {
	width: number;
	height: number;
	time: number;
	travel: number;
	a: Vec3;
	b: Vec3;
	fromA: Vec3;
	fromB: Vec3;
	toA: Vec3;
	toB: Vec3;
	mix: number;
	pulse: number;
	pulseAge: number;
	turns: number;
	dir: number;
	pointerX: number;
	pointerY: number;
}

export interface BackdropScene {
	draw(state: FrameState): void;
	dispose(): void;
}

export type SceneFactory = (gl: WebGL2RenderingContext) => BackdropScene;

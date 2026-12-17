import {BackdropVariant, DEFAULT_PIXEL_RATIO, SCENES} from './scenes';
import {BackdropScene, FrameState, SceneFactory, Vec3} from './types';

export type {BackdropVariant};

export interface RecapBackdropOptions {
	variant?: BackdropVariant;
	palette?: [string, string];
	maxPixelRatio?: number;
	autoStart?: boolean;
}

const PALETTE_SECONDS = 1.1;
const PULSE_SECONDS = 1.6;
const DEFAULT_PALETTE: [string, string] = ['#4da3ff', '#2ee59d'];

function parseColor(hex: string): Vec3 {
	let value = hex.trim().replace('#', '');
	if (value.length === 3) {
		value = value
			.split('')
			.map((c) => c + c)
			.join('');
	}
	const n = parseInt(value, 16);
	if (value.length !== 6 || Number.isNaN(n)) {
		return [1, 1, 1];
	}
	const toLinear = (c: number) => Math.pow(c / 255, 2.2);
	return [toLinear((n >> 16) & 255), toLinear((n >> 8) & 255), toLinear(n & 255)];
}

function mixColor(out: Vec3, from: Vec3, to: Vec3, t: number) {
	out[0] = from[0] + (to[0] - from[0]) * t;
	out[1] = from[1] + (to[1] - from[1]) * t;
	out[2] = from[2] + (to[2] - from[2]) * t;
}

function ease(t: number): number {
	return t * t * (3 - 2 * t);
}

export class RecapBackdrop {
	readonly supported: boolean;

	private canvas: HTMLCanvasElement;
	private gl: WebGL2RenderingContext | null;
	private scene: BackdropScene | null = null;
	private maxPixelRatio: number;
	private variant: BackdropVariant;
	private state: FrameState;
	private paletteProgress = 1;
	private pulseAge = 100;
	private targetPointerX = 0;
	private targetPointerY = 0;
	private frameHandle = 0;
	private lastTimestamp = 0;
	private running = false;
	private wantsRunning = false;
	private disposed = false;
	private reducedMotion = false;
	private motionQuery: MediaQueryList | null = null;

	constructor(canvas: HTMLCanvasElement, options: RecapBackdropOptions = {}) {
		this.canvas = canvas;
		this.variant = options.variant ?? 'drift';
		const palette = options.palette ?? DEFAULT_PALETTE;
		this.maxPixelRatio = options.maxPixelRatio ?? DEFAULT_PIXEL_RATIO[this.variant];
		const a = parseColor(palette[0]);
		const b = parseColor(palette[1]);
		this.state = {
			width: 1,
			height: 1,
			time: 0,
			travel: 0,
			a: [a[0], a[1], a[2]],
			b: [b[0], b[1], b[2]],
			fromA: [a[0], a[1], a[2]],
			fromB: [b[0], b[1], b[2]],
			toA: [a[0], a[1], a[2]],
			toB: [b[0], b[1], b[2]],
			mix: 1,
			pulse: 0,
			pulseAge: 100,
			turns: 0,
			dir: 1,
			pointerX: 0,
			pointerY: 0,
		};

		this.gl = canvas.getContext('webgl2', {
			alpha: false,
			antialias: false,
			depth: false,
			stencil: false,
			powerPreference: 'high-performance',
			preserveDrawingBuffer: false,
		});
		this.supported = this.buildScene();

		if (typeof window.matchMedia === 'function') {
			this.motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
			this.reducedMotion = this.motionQuery.matches;
			this.motionQuery.addEventListener('change', this.handleMotionChange);
		}
		if (this.reducedMotion) {
			this.state.time = 14;
			this.state.travel = 14;
		}
		document.addEventListener('visibilitychange', this.handleVisibility);
		canvas.addEventListener('webglcontextlost', this.handleContextLost);
		canvas.addEventListener('webglcontextrestored', this.handleContextRestored);

		this.resize();
		if (options.autoStart ?? true) {
			this.start();
		}
	}

	setPalette(a: string, b: string) {
		const s = this.state;
		const nextA = parseColor(a);
		const nextB = parseColor(b);
		s.fromA = [s.a[0], s.a[1], s.a[2]];
		s.fromB = [s.b[0], s.b[1], s.b[2]];
		s.toA = nextA;
		s.toB = nextB;
		this.paletteProgress = 0;
		s.mix = 0;
		this.kick();
	}

	pulse(direction: 1 | -1 = 1) {
		if (this.reducedMotion) {
			return;
		}
		const s = this.state;
		if (this.pulseAge < PULSE_SECONDS) {
			s.turns += s.dir;
		}
		s.dir = direction;
		this.pulseAge = 0;
		this.kick();
	}

	setPointer(x: number, y: number) {
		this.targetPointerX = Math.max(-1, Math.min(1, x));
		this.targetPointerY = Math.max(-1, Math.min(1, y));
	}

	resize() {
		const ratio = Math.min(window.devicePixelRatio || 1, this.maxPixelRatio);
		const width = Math.max(2, Math.round(this.canvas.clientWidth * ratio));
		const height = Math.max(2, Math.round(this.canvas.clientHeight * ratio));
		if (this.canvas.width !== width || this.canvas.height !== height) {
			this.canvas.width = width;
			this.canvas.height = height;
		}
		this.state.width = width;
		this.state.height = height;
		if (!this.running) {
			this.draw();
		}
	}

	start() {
		this.wantsRunning = true;
		this.kick();
	}

	stop() {
		this.wantsRunning = false;
		this.halt();
	}

	renderFrame(deltaSeconds = 0) {
		this.advance(deltaSeconds);
		this.draw();
	}

	dispose() {
		if (this.disposed) {
			return;
		}
		this.disposed = true;
		this.halt();
		document.removeEventListener('visibilitychange', this.handleVisibility);
		this.canvas.removeEventListener('webglcontextlost', this.handleContextLost);
		this.canvas.removeEventListener('webglcontextrestored', this.handleContextRestored);
		this.motionQuery?.removeEventListener('change', this.handleMotionChange);
		this.scene?.dispose();
		this.scene = null;
		this.gl = null;
	}

	private buildScene(): boolean {
		this.scene = null;
		if (!this.gl) {
			return false;
		}
		try {
			const factory: SceneFactory = SCENES[this.variant];
			this.scene = factory(this.gl);
			return true;
		} catch {
			return false;
		}
	}

	private kick() {
		if (this.running || this.disposed || !this.wantsRunning || document.hidden || !this.scene) {
			return;
		}
		this.running = true;
		this.lastTimestamp = 0;
		this.frameHandle = requestAnimationFrame(this.loop);
	}

	private halt() {
		this.running = false;
		if (this.frameHandle) {
			cancelAnimationFrame(this.frameHandle);
			this.frameHandle = 0;
		}
	}

	private isSettled(): boolean {
		return this.paletteProgress >= 1 && this.pulseAge >= PULSE_SECONDS;
	}

	private loop = (timestamp: number) => {
		if (!this.running) {
			return;
		}
		const delta = this.lastTimestamp
			? Math.min((timestamp - this.lastTimestamp) / 1000, 0.05)
			: 0;
		this.lastTimestamp = timestamp;
		this.advance(delta);
		this.draw();
		if (this.reducedMotion && this.isSettled()) {
			this.running = false;
			this.frameHandle = 0;
			return;
		}
		this.frameHandle = requestAnimationFrame(this.loop);
	};

	private advance(delta: number) {
		const s = this.state;
		if (this.paletteProgress < 1) {
			this.paletteProgress = Math.min(1, this.paletteProgress + delta / PALETTE_SECONDS);
			const t = ease(this.paletteProgress);
			mixColor(s.a, s.fromA, s.toA, t);
			mixColor(s.b, s.fromB, s.toB, t);
			s.mix = this.paletteProgress;
		}
		if (this.pulseAge < PULSE_SECONDS) {
			this.pulseAge += delta;
			if (this.pulseAge >= PULSE_SECONDS) {
				s.turns += s.dir;
				this.pulseAge = 100;
			}
		}
		const age = this.pulseAge;
		s.pulseAge = age;
		s.pulse = age < PULSE_SECONDS ? Math.min(1, age / 0.09) * Math.exp(-3.4 * age) * 1.36 : 0;
		if (this.reducedMotion) {
			return;
		}
		s.time += delta;
		s.travel += delta * (1 + 7 * s.pulse * s.dir);
		const follow = 1 - Math.exp(-delta * 3.5);
		s.pointerX += (this.targetPointerX - s.pointerX) * follow;
		s.pointerY += (this.targetPointerY - s.pointerY) * follow;
	}

	private draw() {
		const gl = this.gl;
		if (!gl || !this.scene || gl.isContextLost()) {
			return;
		}
		gl.viewport(0, 0, this.state.width, this.state.height);
		this.scene.draw(this.state);
	}

	private handleVisibility = () => {
		if (document.hidden) {
			this.halt();
		} else {
			this.kick();
		}
	};

	private handleMotionChange = (event: MediaQueryListEvent) => {
		this.reducedMotion = event.matches;
		if (!event.matches) {
			this.kick();
		}
	};

	private handleContextLost = (event: Event) => {
		event.preventDefault();
		this.halt();
		this.scene = null;
	};

	private handleContextRestored = () => {
		if (this.disposed) {
			return;
		}
		this.buildScene();
		this.draw();
		this.kick();
	};
}

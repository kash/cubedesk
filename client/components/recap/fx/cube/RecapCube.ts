import {
	BufferAttribute,
	BufferGeometry,
	Color,
	DirectionalLight,
	Euler,
	Group,
	HemisphereLight,
	Matrix4,
	Mesh,
	MeshPhysicalMaterial,
	NoToneMapping,
	PerspectiveCamera,
	PlaneGeometry,
	PointLight,
	Points,
	Quaternion,
	Scene,
	ShaderMaterial,
	SphereGeometry,
	sRGBEncoding,
	Vector3,
	WebGLRenderer,
	WebGLRenderTarget,
} from 'three';
import {BufferGeometryUtils} from 'three/examples/jsm/utils/BufferGeometryUtils';
import {createEnvironment} from './environment';
import {createBodyGeometry, createPlateGeometry, createStickerGeometry} from './geometry';
import {
	createHaloMaterial,
	createPlateMaterial,
	createRingMaterial,
	createSparkMaterial,
	GlowPipeline,
	LAYER_FX,
	LAYER_GLOW,
} from './glow';
import {CubeMove, invertMove, invertMoves, moveWeight, parseMoves} from './notation';

export interface CubePose {
	x: number;
	y: number;
	scale: number;
	rotation?: [number, number, number];
	drift?: number;
}

export interface PoseOptions {
	immediate?: boolean;
	tumble?: number;
	duration?: number;
}

export interface TwistOptions {
	duration?: number;
	immediate?: boolean;
}

export interface StepOptions {
	duration?: number;
	immediate?: boolean;
}

export interface RecapCubeOptions {
	scramble?: string;
	pose?: CubePose;
	accent?: string | number;
	accent2?: string | number;
	reducedMotion?: boolean;
	maxPixelRatio?: number;
	pointerParallax?: boolean;
	autoStart?: boolean;
	autoResize?: boolean;
	bloom?: boolean;
}

interface Cubie {
	group: Group;
	pos: Vector3;
	quat: Quaternion;
	jitterAxis: Vector3;
	jitter: number;
}

interface Settle {
	axis: 0 | 1 | 2;
	layer: number;
	sign: number;
	time: number;
}

const STICKER_COLORS = {
	U: 0xffffff,
	D: 0xffd500,
	R: 0xff5a4f,
	L: 0xff9f43,
	F: 0x2ee59d,
	B: 0x4da3ff,
};
const SPARK_COLORS = [0xffffff, 0xffd500, 0xff5a4f, 0xff9f43, 0x2ee59d, 0x4da3ff];
const AXES = [new Vector3(1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 0, 1)];
const DEFAULT_ROTATION: [number, number, number] = [0.52, -0.68, 0];
const DEFAULT_POSE: CubePose = {x: 0.5, y: 0.5, scale: 0.3};
const CAMERA_DISTANCE = 11;
const CAMERA_FOV = 26;
const EXPLODE_SPREAD = 0.72;
const SPARK_COUNT = 160;
const FLECK_COUNT = 120;
const FLECKS_PER_MOVE = 10;
const WHITE = new Color(0xffffff);
const CELEBRATE_DURATION = 2.4;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (t: number) => t * t * (3 - 2 * t);
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

function flurryEase(t: number): number {
	const a = 1 - Math.pow(1 - t, 2.4);
	return 0.45 * smooth(t) + 0.55 * a;
}

function tumbleEase(t: number): number {
	const c = 1.35;
	if (t < 0.5) {
		return (Math.pow(2 * t, 2) * ((c + 1) * 2 * t - c)) / 2;
	}
	return (Math.pow(2 * t - 2, 2) * ((c + 1) * (t * 2 - 2) + c) + 2) / 2;
}

function mulberry(seed: number): () => number {
	let s = seed;
	return () => {
		s = (s + 0x6d2b79f5) | 0;
		let t = Math.imul(s ^ (s >>> 15), 1 | s);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

class Spring {
	value: number;
	velocity = 0;
	target: number;

	constructor(
		value: number,
		private readonly stiffness: number,
		private readonly damping: number,
	) {
		this.value = value;
		this.target = value;
	}

	step(dt: number) {
		const steps = Math.max(1, Math.ceil(dt / 0.008));
		const h = dt / steps;
		for (let i = 0; i < steps; i++) {
			const force =
				(this.target - this.value) * this.stiffness - this.velocity * this.damping;
			this.velocity += force * h;
			this.value += this.velocity * h;
		}
	}

	snap(value: number) {
		this.value = value;
		this.target = value;
		this.velocity = 0;
	}

	get resting(): boolean {
		return Math.abs(this.target - this.value) < 1e-4 && Math.abs(this.velocity) < 1e-4;
	}
}

export class RecapCube {
	private readonly canvas: HTMLCanvasElement;
	private readonly renderer: WebGLRenderer;
	private readonly scene = new Scene();
	private readonly camera = new PerspectiveCamera(CAMERA_FOV, 1, 0.1, 100);
	private readonly root = new Group();
	private readonly tumbler = new Group();
	private readonly cubies: Cubie[] = [];
	private readonly glow: GlowPipeline;
	private readonly environment: WebGLRenderTarget;
	private readonly disposables: Array<{dispose: () => void}> = [];
	private readonly plateMaterial: ShaderMaterial;
	private readonly haloMaterial: ShaderMaterial;
	private readonly floorMaterial: ShaderMaterial;
	private readonly ringMaterial: ShaderMaterial;
	private readonly sparkMaterial: ShaderMaterial;
	private readonly halo: Mesh;
	private readonly floor: Mesh;
	private readonly ring: Mesh;
	private readonly sparks: Points;
	private readonly flecks: Points;
	private readonly random = mulberry(1234);
	private fleckIndex = 0;
	private fleckUntil = 0;
	private readonly core: Mesh;
	private readonly rimUniforms = {
		uRimA: {value: new Color()},
		uRimB: {value: new Color()},
		uRimStrength: {value: 1},
	};
	private readonly sweep: PointLight;
	private readonly stickerMaterials: MeshPhysicalMaterial[] = [];
	private readonly maxPixelRatio: number;
	private readonly motionQuery: MediaQueryList | null;
	private readonly forcedReducedMotion: boolean | undefined;
	private reducedMotion = false;

	private sequence: CubeMove[] = [];
	private cumulative: number[] = [0];
	private applied = 0;
	private cursor = 0;
	private cursorFrom = 0;
	private cursorTo = 0;
	private cursorTime = 0;
	private cursorDuration = 0;
	private cursorActive = false;
	private cursorWaiters: Array<() => void> = [];
	private twistQueue: Promise<void> = Promise.resolve();
	private settle: Settle | null = null;

	private readonly posX = new Spring(0, 70, 13.5);
	private readonly posY = new Spring(0, 70, 13.5);
	private readonly size = new Spring(1, 80, 13);
	private readonly punch = new Spring(0, 260, 16);
	private readonly explode = new Spring(0, 90, 11);
	private readonly kick = new Vector3();
	private readonly kickVelocity = new Vector3();
	private pose: CubePose = DEFAULT_POSE;
	private readonly poseFrom = new Quaternion();
	private readonly poseTo = new Quaternion();
	private readonly poseAxis = new Vector3(0, 1, 0);
	private poseTurns = 0;
	private poseTime = 1;
	private poseDuration = 1;
	private poseCount = 0;
	private readonly baseQuat = new Quaternion();
	private driftAngle = 0;
	private clock = 0;
	private pointerX = 0;
	private pointerY = 0;
	private parallaxX = 0;
	private parallaxY = 0;
	private readonly usePointer: boolean;
	private readonly useBloom: boolean;
	private resizeObserver: ResizeObserver | null = null;

	private readonly accent = new Color(0x4da3ff);
	private readonly accent2 = new Color(0xa78bfa);
	private readonly accentTarget = new Color(0x4da3ff);
	private readonly accent2Target = new Color(0xa78bfa);
	private glowBoost = 0;
	private celebrateTime = -1;
	private celebrateWaiters: Array<() => void> = [];
	private celebrateSpin = 0;
	private celebrateLanded = false;
	private flare = 0;

	private width = 0;
	private height = 0;
	private ratio = 0;
	private viewHeight = 1;
	private raf = 0;
	private running = false;
	private disposed = false;
	private dirty = true;
	private lastTime = 0;

	private readonly tmpQ = new Quaternion();
	private readonly tmpQ2 = new Quaternion();
	private readonly tmpV = new Vector3();
	private readonly tmpV2 = new Vector3();
	private readonly tmpV3 = new Vector3();
	private readonly tmpC = new Color();
	private readonly tmpE = new Euler();
	private readonly tmpM = new Matrix4();

	constructor(canvas: HTMLCanvasElement, options: RecapCubeOptions = {}) {
		this.canvas = canvas;
		this.maxPixelRatio = options.maxPixelRatio ?? 2;
		this.usePointer = options.pointerParallax ?? true;
		this.useBloom = options.bloom ?? true;
		this.forcedReducedMotion = options.reducedMotion;
		this.motionQuery =
			typeof window.matchMedia === 'function'
				? window.matchMedia('(prefers-reduced-motion: reduce)')
				: null;
		this.reducedMotion = this.forcedReducedMotion ?? this.motionQuery?.matches ?? false;

		this.renderer = new WebGLRenderer({
			canvas,
			alpha: true,
			antialias: true,
			premultipliedAlpha: true,
			powerPreference: 'high-performance',
		});
		this.renderer.setClearColor(0x000000, 0);
		this.renderer.outputEncoding = sRGBEncoding;
		this.renderer.toneMapping = NoToneMapping;
		this.renderer.toneMappingExposure = 1;

		this.environment = createEnvironment(this.renderer);
		this.scene.environment = this.environment.texture;
		this.glow = new GlowPipeline(this.renderer);

		this.camera.position.set(0, 0, CAMERA_DISTANCE);
		this.camera.layers.enableAll();
		this.viewHeight = 2 * CAMERA_DISTANCE * Math.tan((CAMERA_FOV * Math.PI) / 360);

		this.scene.add(new HemisphereLight(0xdfe6f5, 0x8f96a8, 0.22));
		const key = new DirectionalLight(0xffffff, 0.42);
		key.position.set(3.5, 4.2, 8);
		this.scene.add(key);
		const fill = new DirectionalLight(0x9db4ff, 0.12);
		fill.position.set(-6, -1, 4);
		this.scene.add(fill);

		this.scene.add(this.root);
		this.root.add(this.tumbler);

		this.sweep = new PointLight(0xffffff, 0, 0, 0);
		this.root.add(this.sweep);

		this.plateMaterial = createPlateMaterial();
		this.haloMaterial = createHaloMaterial(2.2);
		this.floorMaterial = createHaloMaterial(2.6);
		this.ringMaterial = createRingMaterial();
		this.sparkMaterial = createSparkMaterial();
		this.disposables.push(
			this.plateMaterial,
			this.haloMaterial,
			this.floorMaterial,
			this.ringMaterial,
			this.sparkMaterial,
		);

		const plane = new PlaneGeometry(1, 1);
		this.disposables.push(plane);
		this.halo = new Mesh(plane, this.haloMaterial);
		this.halo.scale.setScalar(11);
		this.halo.position.z = -2.5;
		this.halo.renderOrder = -3;
		this.floor = new Mesh(plane, this.floorMaterial);
		this.floor.scale.set(7.5, 1.7, 1);
		this.floor.position.set(0, -3.1, 0);
		this.floor.renderOrder = -2;
		this.ring = new Mesh(plane, this.ringMaterial);
		this.ring.scale.setScalar(13);
		this.ring.position.z = -1.5;
		this.ring.renderOrder = -1;
		this.ring.visible = false;
		this.sparks = this.buildSparks();
		this.sparks.visible = false;
		this.sparks.renderOrder = 5;
		this.flecks = this.buildFlecks();
		this.flecks.visible = false;
		this.flecks.renderOrder = 5;
		for (const fx of [this.halo, this.floor, this.ring, this.sparks, this.flecks]) {
			fx.layers.set(LAYER_FX);
			fx.frustumCulled = false;
			this.root.add(fx);
		}

		const coreGeometry = new SphereGeometry(0.46, 24, 16);
		this.disposables.push(coreGeometry);
		this.core = new Mesh(coreGeometry, this.plateMaterial);
		this.core.layers.set(LAYER_GLOW);
		this.tumbler.add(this.core);

		this.buildCubies();

		this.pose = options.pose ?? DEFAULT_POSE;
		this.baseQuat.setFromEuler(this.eulerOf(this.pose));
		this.poseTo.copy(this.baseQuat);
		this.poseFrom.copy(this.baseQuat);
		this.setAccent(options.accent ?? 0x4da3ff, options.accent2);
		this.accent.copy(this.accentTarget);
		this.accent2.copy(this.accent2Target);
		if (options.scramble) {
			this.setScramble(options.scramble);
		}

		this.resize();
		this.posX.snap(this.pose.x);
		this.posY.snap(this.pose.y);
		this.size.snap(this.pose.scale);

		document.addEventListener('visibilitychange', this.onVisibility);
		if (this.usePointer) {
			window.addEventListener('pointermove', this.onPointer, {passive: true});
		}
		this.motionQuery?.addEventListener('change', this.onMotionChange);
		if ((options.autoResize ?? true) && typeof ResizeObserver === 'function') {
			this.resizeObserver = new ResizeObserver(() => this.resize());
			this.resizeObserver.observe(canvas);
		}

		if (options.autoStart ?? true) {
			this.start();
		}
	}

	get solved(): boolean {
		return this.applied === this.sequence.length && !this.cursorActive;
	}

	get moveCount(): number {
		return this.sequence.length;
	}

	setScramble(moves: string) {
		this.finishCursor();
		this.resetState();
		const scramble = parseMoves(moves);
		for (const move of scramble) {
			this.bake(move);
		}
		this.setSequence(invertMoves(scramble));
		this.applied = 0;
		this.cursor = 0;
		this.cursorFrom = 0;
		this.cursorTo = 0;
		this.settle = null;
		this.dirty = true;
	}

	twist(moves: string, options: TwistOptions = {}): Promise<void> {
		const parsed = parseMoves(moves);
		if (!parsed.length) {
			return this.twistQueue;
		}
		const run = () =>
			new Promise<void>((resolve) => {
				if (this.disposed) {
					resolve();
					return;
				}
				const at = Math.min(this.sequence.length, Math.ceil(this.cursor - 1e-6));
				const next = this.sequence.slice();
				next.splice(at, 0, ...parsed, ...invertMoves(parsed));
				this.setSequence(next);
				const target = this.cumulative[at + parsed.length];
				let weight = 0;
				for (const move of parsed) {
					weight += moveWeight(move);
				}
				this.animateCursor(
					target,
					options.duration ?? 0.12 + weight * 0.2,
					options.immediate ?? false,
					resolve,
				);
			});
		this.twistQueue = this.twistQueue.then(run);
		return this.twistQueue;
	}

	goToStep(step: number, total: number, options: StepOptions = {}): Promise<void> {
		const count = this.sequence.length;
		const ratio = total > 1 ? clamp01(step / (total - 1)) : 1;
		const index = Math.round(ratio * count);
		const target = this.cumulative[index];
		const moves = Math.abs(index - this.cursorIndex());
		const duration = options.duration ?? Math.min(1.2, 0.9 + moves * 0.03);
		return new Promise<void>((resolve) => {
			this.animateCursor(target, duration, options.immediate ?? false, resolve);
		});
	}

	setPose(pose: CubePose, options: PoseOptions = {}) {
		const immediate = options.immediate || this.reducedMotion;
		this.currentBase(this.poseFrom);
		this.driftAngle = 0;
		this.pose = pose;
		this.poseTo.setFromEuler(this.eulerOf(pose));
		this.posX.target = pose.x;
		this.posY.target = pose.y;
		this.size.target = pose.scale;
		this.poseCount++;
		const turns = options.tumble ?? 1;
		const flip = this.poseCount % 2 === 0 ? -1 : 1;
		this.poseTurns = turns * flip;
		const pick = this.poseCount % 3;
		this.poseAxis
			.set(pick === 1 ? 0.55 : 0.15, 1, pick === 2 ? 0.45 : -0.1)
			.multiplyScalar(pick === 2 ? -1 : 1)
			.normalize();
		this.poseDuration = options.duration ?? 1.15;
		this.poseTime = immediate ? 1 : 0;
		if (immediate) {
			this.posX.snap(pose.x);
			this.posY.snap(pose.y);
			this.size.snap(pose.scale);
			this.baseQuat.copy(this.poseTo);
		}
		this.dirty = true;
	}

	setAccent(color: string | number, secondary?: string | number) {
		this.accentTarget.set(color);
		if (secondary === undefined) {
			this.accent2Target.copy(this.accentTarget).offsetHSL(0.09, 0, -0.04);
		} else {
			this.accent2Target.set(secondary);
		}
		if (this.reducedMotion) {
			this.accent.copy(this.accentTarget);
			this.accent2.copy(this.accent2Target);
		}
		this.dirty = true;
	}

	setPointer(x: number, y: number) {
		this.pointerX = Math.max(-1, Math.min(1, x));
		this.pointerY = Math.max(-1, Math.min(1, y));
	}

	celebrate(): Promise<void> {
		return new Promise<void>((resolve) => {
			this.celebrateWaiters.push(resolve);
			if (this.celebrateTime >= 0) {
				return;
			}
			this.celebrateTime = 0;
			this.celebrateLanded = false;
			this.celebrateSpin = 0;
			this.dirty = true;
			if (!this.reducedMotion) {
				const starts = this.sparks.geometry.getAttribute('aStart') as BufferAttribute;
				for (let i = 0; i < starts.count; i++) {
					starts.setX(i, this.clock);
				}
				starts.needsUpdate = true;
				this.ring.visible = true;
				this.sparks.visible = true;
				this.punch.velocity += 2.2;
			}
		});
	}

	resize() {
		const width = Math.max(1, this.canvas.clientWidth || this.canvas.width);
		const height = Math.max(1, this.canvas.clientHeight || this.canvas.height);
		const ratio = Math.min(window.devicePixelRatio || 1, this.maxPixelRatio);
		if (width === this.width && height === this.height && ratio === this.ratio) {
			return;
		}
		this.ratio = ratio;
		this.width = width;
		this.height = height;
		this.renderer.setPixelRatio(ratio);
		this.renderer.setSize(width, height, false);
		this.glow.setSize(Math.round(width * ratio), Math.round(height * ratio));
		this.camera.aspect = width / height;
		this.camera.updateProjectionMatrix();
		this.sparkMaterial.uniforms.uSize.value = 0.34 * height * ratio;
		this.dirty = true;
	}

	start() {
		if (this.running || this.disposed) {
			return;
		}
		this.running = true;
		this.lastTime = 0;
		if (!document.hidden) {
			this.raf = requestAnimationFrame(this.frame);
		}
	}

	stop() {
		this.running = false;
		cancelAnimationFrame(this.raf);
		this.raf = 0;
	}

	renderFrame(dt = 0, draw = true) {
		if (this.disposed) {
			return;
		}
		this.update(dt);
		if (draw) {
			this.draw();
		}
	}

	dispose() {
		if (this.disposed) {
			return;
		}
		this.stop();
		this.disposed = true;
		document.removeEventListener('visibilitychange', this.onVisibility);
		window.removeEventListener('pointermove', this.onPointer);
		this.motionQuery?.removeEventListener('change', this.onMotionChange);
		this.resizeObserver?.disconnect();
		this.resizeObserver = null;
		this.flushWaiters();
		for (const resolve of this.celebrateWaiters.splice(0)) {
			resolve();
		}
		for (const item of this.disposables) {
			item.dispose();
		}
		this.glow.dispose();
		this.environment.dispose();
		this.scene.environment = null;
		this.renderer.dispose();
		this.renderer.forceContextLoss();
	}

	private readonly frame = (now: number) => {
		if (!this.running) {
			return;
		}
		this.raf = requestAnimationFrame(this.frame);
		const dt = this.lastTime ? Math.min(0.05, (now - this.lastTime) / 1000) : 0;
		this.lastTime = now;
		const moving = this.update(dt);
		if (moving || this.dirty) {
			this.draw();
		}
	};

	private readonly onVisibility = () => {
		cancelAnimationFrame(this.raf);
		this.raf = 0;
		this.lastTime = 0;
		if (!document.hidden && this.running) {
			this.raf = requestAnimationFrame(this.frame);
		}
	};

	private readonly onPointer = (event: PointerEvent) => {
		const rect = this.canvas.getBoundingClientRect();
		if (!rect.width || !rect.height) {
			return;
		}
		this.setPointer(
			((event.clientX - rect.left) / rect.width) * 2 - 1,
			((event.clientY - rect.top) / rect.height) * 2 - 1,
		);
	};

	private readonly onMotionChange = (event: MediaQueryListEvent) => {
		this.reducedMotion = this.forcedReducedMotion ?? event.matches;
		this.dirty = true;
	};

	private eulerOf(pose: CubePose): Euler {
		const r = pose.rotation ?? DEFAULT_ROTATION;
		return this.tmpE.set(r[0], r[1], r[2], 'XYZ');
	}

	private buildSparks(): Points {
		const random = mulberry(7);
		const positions = new Float32Array(SPARK_COUNT * 3);
		const velocities = new Float32Array(SPARK_COUNT * 3);
		const colors = new Float32Array(SPARK_COUNT * 3);
		const seeds = new Float32Array(SPARK_COUNT);
		const starts = new Float32Array(SPARK_COUNT).fill(-100);
		const color = new Color();
		for (let i = 0; i < SPARK_COUNT; i++) {
			const u = random() * 2 - 1;
			const phi = random() * Math.PI * 2;
			const s = Math.sqrt(1 - u * u);
			const speed = 9 + random() * 17;
			const dir = [s * Math.cos(phi), u, s * Math.sin(phi) * 0.5];
			for (let k = 0; k < 3; k++) {
				positions[i * 3 + k] = dir[k] * 1.3;
				velocities[i * 3 + k] = dir[k] * speed;
			}
			color.set(SPARK_COLORS[i % SPARK_COLORS.length]).convertSRGBToLinear();
			colors[i * 3] = color.r;
			colors[i * 3 + 1] = color.g;
			colors[i * 3 + 2] = color.b;
			seeds[i] = 0.3 + random() * 0.7;
		}
		return this.sparkPoints(positions, velocities, colors, seeds, starts);
	}

	private buildFlecks(): Points {
		const random = mulberry(99);
		const seeds = new Float32Array(FLECK_COUNT);
		for (let i = 0; i < FLECK_COUNT; i++) {
			seeds[i] = random() * 0.3;
		}
		return this.sparkPoints(
			new Float32Array(FLECK_COUNT * 3),
			new Float32Array(FLECK_COUNT * 3),
			new Float32Array(FLECK_COUNT * 3),
			seeds,
			new Float32Array(FLECK_COUNT).fill(-100),
		);
	}

	private sparkPoints(
		positions: Float32Array,
		velocities: Float32Array,
		colors: Float32Array,
		seeds: Float32Array,
		starts: Float32Array,
	): Points {
		const geometry = new BufferGeometry();
		geometry.setAttribute('position', new BufferAttribute(positions, 3));
		geometry.setAttribute('aVelocity', new BufferAttribute(velocities, 3));
		geometry.setAttribute('aColor', new BufferAttribute(colors, 3));
		geometry.setAttribute('aSeed', new BufferAttribute(seeds, 1));
		geometry.setAttribute('aStart', new BufferAttribute(starts, 1));
		this.disposables.push(geometry);
		return new Points(geometry, this.sparkMaterial);
	}

	private emitFlecks(move: CubeMove) {
		const geometry = this.flecks.geometry;
		const positions = geometry.getAttribute('position') as BufferAttribute;
		const velocities = geometry.getAttribute('aVelocity') as BufferAttribute;
		const colors = geometry.getAttribute('aColor') as BufferAttribute;
		const starts = geometry.getAttribute('aStart') as BufferAttribute;
		const axis = AXES[move.axis];
		const side = AXES[(move.axis + 1) % 3];
		const sign = Math.sign(move.turns);
		const radial = this.tmpV;
		const tangent = this.tmpV2;
		const point = this.tmpV3;
		for (let n = 0; n < FLECKS_PER_MOVE; n++) {
			const i = this.fleckIndex;
			this.fleckIndex = (i + 1) % FLECK_COUNT;
			radial.copy(side).applyAxisAngle(axis, this.random() * Math.PI * 2);
			tangent.crossVectors(axis, radial).multiplyScalar(sign * (3 + this.random() * 5));
			point
				.copy(radial)
				.multiplyScalar(1.7 + this.random() * 0.4)
				.addScaledVector(axis, move.layer * (0.5 + this.random() * 0.1))
				.applyQuaternion(this.tumbler.quaternion);
			tangent
				.addScaledVector(radial, 1.5 + this.random() * 3)
				.applyQuaternion(this.tumbler.quaternion);
			positions.setXYZ(i, point.x, point.y, point.z);
			velocities.setXYZ(i, tangent.x, tangent.y, tangent.z);
			const mix = this.random();
			this.tmpC.copy(this.accent).lerp(this.accent2, mix).lerp(WHITE, 0.25);
			colors.setXYZ(i, this.tmpC.r, this.tmpC.g, this.tmpC.b);
			starts.setX(i, this.clock);
		}
		positions.needsUpdate = true;
		velocities.needsUpdate = true;
		colors.needsUpdate = true;
		starts.needsUpdate = true;
		this.fleckUntil = this.clock + 1.2;
		this.flecks.visible = true;
	}

	private buildCubies() {
		const bodyGeometry = createBodyGeometry();
		const stickerGeometry = createStickerGeometry();
		const plateGeometry = createPlateGeometry();
		const bodyMaterial = new MeshPhysicalMaterial({
			color: 0x040507,
			roughness: 0.34,
			metalness: 0,
			clearcoat: 0.5,
			clearcoatRoughness: 0.28,
			envMapIntensity: 0.5,
		});
		bodyMaterial.onBeforeCompile = (shader) => {
			shader.uniforms.uRimA = this.rimUniforms.uRimA;
			shader.uniforms.uRimB = this.rimUniforms.uRimB;
			shader.uniforms.uRimStrength = this.rimUniforms.uRimStrength;
			shader.fragmentShader = shader.fragmentShader
				.replace(
					'void main() {',
					'uniform vec3 uRimA;\nuniform vec3 uRimB;\nuniform float uRimStrength;\nvoid main() {',
				)
				.replace(
					'vec3 totalEmissiveRadiance = emissive;',
					[
						'vec3 rimNormal = normalize(vNormal);',
						'float rimFacing = 1.0 - clamp(dot(rimNormal, normalize(vViewPosition)), 0.0, 1.0);',
						'vec3 rimColor = mix(uRimA, uRimB, smoothstep(-0.7, 0.7, rimNormal.x - rimNormal.y));',
						'vec3 totalEmissiveRadiance = emissive + rimColor * pow(rimFacing, 4.0) * uRimStrength;',
					].join('\n'),
				);
		};
		this.disposables.push(bodyGeometry, stickerGeometry, plateGeometry, bodyMaterial);

		const materials = new Map<number, MeshPhysicalMaterial>();
		const stickerMaterial = (hex: number) => {
			let material = materials.get(hex);
			if (!material) {
				material = new MeshPhysicalMaterial({
					color: new Color(hex)
						.convertSRGBToLinear()
						.multiplyScalar(hex === 0xffffff ? 0.74 : 1),
					emissive: new Color(hex).convertSRGBToLinear().multiplyScalar(0.1),
					roughness: 0.24,
					metalness: 0,
					clearcoat: 1,
					clearcoatRoughness: 0.03,
					envMapIntensity: 1.3,
				});
				materials.set(hex, material);
				this.stickerMaterials.push(material);
				this.disposables.push(material);
			}
			return material;
		};

		const faces: Array<{normal: Vector3; color: number}> = [
			{normal: new Vector3(1, 0, 0), color: STICKER_COLORS.R},
			{normal: new Vector3(-1, 0, 0), color: STICKER_COLORS.L},
			{normal: new Vector3(0, 1, 0), color: STICKER_COLORS.U},
			{normal: new Vector3(0, -1, 0), color: STICKER_COLORS.D},
			{normal: new Vector3(0, 0, 1), color: STICKER_COLORS.F},
			{normal: new Vector3(0, 0, -1), color: STICKER_COLORS.B},
		];
		const forward = new Vector3(0, 0, 1);
		const rotation = new Quaternion();
		const matrix = new Matrix4();
		const random = mulberry(21);

		for (let x = -1; x <= 1; x++) {
			for (let y = -1; y <= 1; y++) {
				for (let z = -1; z <= 1; z++) {
					if (x === 0 && y === 0 && z === 0) {
						continue;
					}
					const group = new Group();
					group.add(new Mesh(bodyGeometry, bodyMaterial));
					const home = new Vector3(x, y, z);
					const plates: BufferGeometry[] = [];
					for (const face of faces) {
						rotation.setFromUnitVectors(forward, face.normal);
						if (home.dot(face.normal) > 0.5) {
							const sticker = new Mesh(stickerGeometry, stickerMaterial(face.color));
							sticker.quaternion.copy(rotation);
							group.add(sticker);
						} else {
							plates.push(
								plateGeometry
									.clone()
									.applyMatrix4(matrix.makeRotationFromQuaternion(rotation)),
							);
						}
					}
					const merged = BufferGeometryUtils.mergeBufferGeometries(plates);
					for (const plate of plates) {
						plate.dispose();
					}
					const glowMesh = new Mesh(merged, this.plateMaterial);
					glowMesh.layers.set(LAYER_GLOW);
					group.add(glowMesh);
					this.disposables.push(merged);
					this.tumbler.add(group);
					this.cubies.push({
						group,
						pos: home.clone(),
						quat: new Quaternion(),
						jitterAxis: new Vector3(
							random() - 0.5,
							random() - 0.5,
							random() - 0.5,
						).normalize(),
						jitter: (random() - 0.5) * 0.7,
					});
				}
			}
		}
	}

	private resetState() {
		let i = 0;
		for (let x = -1; x <= 1; x++) {
			for (let y = -1; y <= 1; y++) {
				for (let z = -1; z <= 1; z++) {
					if (x === 0 && y === 0 && z === 0) {
						continue;
					}
					const cubie = this.cubies[i++];
					cubie.pos.set(x, y, z);
					cubie.quat.set(0, 0, 0, 1);
				}
			}
		}
	}

	private setSequence(sequence: CubeMove[]) {
		this.sequence = sequence;
		this.cumulative = [0];
		for (const move of sequence) {
			this.cumulative.push(this.cumulative[this.cumulative.length - 1] + moveWeight(move));
		}
	}

	private cursorIndex(): number {
		const u = this.cursorActive ? this.cursorTo : this.cursor;
		let best = 0;
		for (let i = 0; i < this.cumulative.length; i++) {
			if (Math.abs(this.cumulative[i] - u) < Math.abs(this.cumulative[best] - u)) {
				best = i;
			}
		}
		return best;
	}

	private bake(move: CubeMove) {
		const axis = AXES[move.axis];
		const angle = (move.turns * Math.PI) / 2;
		const rotation = this.tmpQ.setFromAxisAngle(axis, angle);
		for (const cubie of this.cubies) {
			if (Math.round(cubie.pos.getComponent(move.axis)) !== move.layer) {
				continue;
			}
			cubie.pos.applyQuaternion(rotation).round();
			cubie.quat.premultiply(rotation);
			const e = this.tmpM.makeRotationFromQuaternion(cubie.quat).elements;
			for (let i = 0; i < 16; i++) {
				e[i] = Math.round(e[i]);
			}
			cubie.quat.setFromRotationMatrix(this.tmpM);
		}
	}

	private animateCursor(target: number, duration: number, immediate: boolean, done: () => void) {
		this.flushWaiters();
		this.cursorWaiters.push(done);
		this.settle = null;
		this.cursorFrom = this.cursor;
		this.cursorTo = target;
		this.cursorTime = 0;
		this.cursorDuration = Math.max(0.001, duration);
		this.cursorActive = true;
		this.dirty = true;
		if (immediate || this.reducedMotion || Math.abs(target - this.cursor) < 1e-6) {
			this.finishCursor();
		}
	}

	private finishCursor() {
		if (this.cursorActive) {
			this.cursor = this.cursorTo;
			this.cursorActive = false;
			this.syncBaked(false);
		}
		this.flushWaiters();
		this.dirty = true;
	}

	private flushWaiters() {
		for (const resolve of this.cursorWaiters.splice(0)) {
			resolve();
		}
	}

	private syncBaked(animated: boolean): CubeMove | null {
		let index = 0;
		const last = this.sequence.length;
		while (index < last && this.cumulative[index + 1] <= this.cursor + 1e-6) {
			index++;
		}
		let lastMove: CubeMove | null = null;
		while (this.applied < index) {
			lastMove = this.sequence[this.applied];
			this.bake(lastMove);
			this.applied++;
			if (animated) {
				this.impulse(lastMove);
			}
		}
		while (this.applied > index) {
			this.applied--;
			lastMove = invertMove(this.sequence[this.applied]);
			this.bake(lastMove);
			if (animated) {
				this.impulse(lastMove);
			}
		}
		return lastMove;
	}

	private impulse(move: CubeMove) {
		const sign = Math.sign(move.turns);
		this.kickVelocity.addScaledVector(AXES[move.axis], -sign * 1.5);
		this.punch.velocity += 0.5;
		this.glowBoost = 1;
		this.emitFlecks(move);
	}

	private currentBase(out: Quaternion): Quaternion {
		out.copy(this.baseQuat);
		if (this.driftAngle !== 0) {
			out.multiply(this.tmpQ.setFromAxisAngle(AXES[1], this.driftAngle));
		}
		return out;
	}

	private update(dt: number): boolean {
		let moving = false;
		this.clock += dt;

		if (this.cursorActive) {
			moving = true;
			this.cursorTime += dt;
			const t = clamp01(this.cursorTime / this.cursorDuration);
			const backwards = this.cursorTo < this.cursorFrom;
			this.cursor = this.cursorFrom + (this.cursorTo - this.cursorFrom) * flurryEase(t);
			const lastMove = this.syncBaked(true);
			this.glowBoost = Math.max(this.glowBoost, 0.75);
			if (t >= 1) {
				this.cursor = this.cursorTo;
				this.cursorActive = false;
				const finalMove =
					this.syncBaked(true) ??
					lastMove ??
					this.lastMoveBefore(this.applied, backwards);
				if (finalMove) {
					this.settle = {
						axis: finalMove.axis,
						layer: finalMove.layer,
						sign: Math.sign(finalMove.turns),
						time: 0,
					};
				}
				this.punch.velocity += 0.9;
				this.flushWaiters();
			}
		}

		if (this.settle) {
			moving = true;
			this.settle.time += dt;
			if (this.settle.time > 0.7) {
				this.settle = null;
			}
		}

		const stiffness = 150;
		const damping = 13;
		const steps = Math.max(1, Math.ceil(dt / 0.008));
		for (let i = 0; i < steps; i++) {
			const h = dt / steps;
			this.kickVelocity.addScaledVector(this.kick, -stiffness * h);
			this.kickVelocity.multiplyScalar(Math.max(0, 1 - damping * h));
			this.kick.addScaledVector(this.kickVelocity, h);
		}
		if (this.kick.lengthSq() > 1e-8 || this.kickVelocity.lengthSq() > 1e-8) {
			moving = true;
		}

		this.posX.step(dt);
		this.posY.step(dt);
		this.size.step(dt);
		this.punch.step(dt);
		this.explode.step(dt);
		if (
			!this.posX.resting ||
			!this.posY.resting ||
			!this.size.resting ||
			!this.punch.resting ||
			!this.explode.resting
		) {
			moving = true;
		}

		if (this.poseTime < 1) {
			moving = true;
			this.poseTime = Math.min(1, this.poseTime + dt / this.poseDuration);
		}
		const pe = tumbleEase(this.poseTime);
		this.baseQuat.copy(this.poseFrom).slerp(this.poseTo, clamp01(smooth(this.poseTime)));
		if (this.poseTime < 1 && this.poseTurns !== 0) {
			this.tmpQ.setFromAxisAngle(this.poseAxis, Math.PI * 2 * this.poseTurns * pe);
			this.baseQuat.premultiply(this.tmpQ);
		}
		if (this.poseTime >= 1) {
			this.baseQuat.copy(this.poseTo);
		}

		const idle = this.reducedMotion ? 0 : 1;
		if (idle && this.pose.drift) {
			this.driftAngle += this.pose.drift * dt;
			moving = true;
		}
		if (idle) {
			moving = true;
		}

		const follow = 1 - Math.exp(-dt * 4);
		this.parallaxX += (this.pointerX * idle - this.parallaxX) * follow;
		this.parallaxY += (this.pointerY * idle - this.parallaxY) * follow;

		const colorFollow = 1 - Math.exp(-dt * 3.5);
		this.accent.lerp(this.accentTarget, colorFollow);
		this.accent2.lerp(this.accent2Target, colorFollow);
		this.glowBoost *= Math.exp(-dt * 3.2);
		if (this.glowBoost > 0.004) {
			moving = true;
		}

		if (this.celebrateTime >= 0) {
			moving = true;
			this.updateCelebrate(dt);
		}

		this.sparkMaterial.uniforms.uTime.value = this.clock;
		if (this.flecks.visible) {
			moving = true;
			if (this.clock > this.fleckUntil) {
				this.flecks.visible = false;
			}
		}

		this.applyTransforms(idle);
		this.applyLook();
		return moving;
	}

	private lastMoveBefore(index: number, backwards: boolean): CubeMove | null {
		if (backwards) {
			return index < this.sequence.length ? invertMove(this.sequence[index]) : null;
		}
		return index > 0 ? this.sequence[index - 1] : null;
	}

	private updateCelebrate(dt: number) {
		this.celebrateTime += dt;
		const t = this.celebrateTime;
		if (this.reducedMotion) {
			this.flare = Math.sin(clamp01(t / 1.6) * Math.PI) * 1.2;
			if (t >= 1.6) {
				this.endCelebrate();
			}
			return;
		}
		this.explode.target = t < 1.15 ? 1 : 0;
		if (t >= 1.15 && !this.celebrateLanded && this.explode.value < 0.06) {
			this.celebrateLanded = true;
			this.punch.velocity += 3.2;
		}
		this.celebrateSpin = Math.PI * 2 * smooth(clamp01(t / 1.75));
		const burst = Math.exp(-t * 2.2) * 2.4;
		const landed = t > 1.4 ? Math.exp(-(t - 1.4) * 4) * 1.4 : 0;
		this.flare = burst + landed + this.explode.value * 0.9;
		this.ringMaterial.uniforms.uProgress.value = easeOutCubic(clamp01(t / 1.1));
		this.sweep.intensity = Math.sin(clamp01((t - 1.25) / 0.9) * Math.PI) * 2.6;
		this.sweep.position.set(-9 + 18 * clamp01((t - 1.25) / 0.9), 3, 6);
		if (t >= CELEBRATE_DURATION) {
			this.endCelebrate();
		}
	}

	private endCelebrate() {
		this.celebrateTime = -1;
		this.celebrateSpin = 0;
		this.flare = 0;
		this.explode.target = 0;
		this.ring.visible = false;
		this.sparks.visible = false;
		this.sweep.intensity = 0;
		for (const resolve of this.celebrateWaiters.splice(0)) {
			resolve();
		}
	}

	private applyTransforms(idle: number) {
		const unit = this.viewHeight / this.height;
		const minSide = Math.min(this.width, this.height);
		const scale = Math.max(
			0.0001,
			(this.size.value * (1 + this.punch.value * 0.06) * minSide * unit) / 3,
		);
		const lift = Math.sin(Math.PI * this.poseTime) * (this.poseTime < 1 ? 1 : 0);
		const bob = idle * Math.sin(this.clock * 1.15) * 0.07 * scale;
		this.root.position.set(
			(this.posX.value - 0.5) * this.width * unit + this.parallaxX * 0.05 * scale,
			(0.5 - this.posY.value) * this.height * unit + bob - this.parallaxY * 0.05 * scale,
			lift * 1.1,
		);
		this.root.scale.setScalar(scale);

		const q = this.currentBase(this.tumbler.quaternion);
		if (this.celebrateSpin) {
			q.premultiply(this.tmpQ.setFromAxisAngle(AXES[1], this.celebrateSpin));
		}
		if (idle) {
			this.tmpE.set(
				Math.sin(this.clock * 0.62) * 0.075 + this.parallaxY * 0.2,
				Math.sin(this.clock * 0.41 + 1) * 0.13 + this.parallaxX * 0.3,
				Math.sin(this.clock * 0.5 + 2) * 0.035,
				'XYZ',
			);
			q.premultiply(this.tmpQ.setFromEuler(this.tmpE));
		}
		const kickAngle = this.kick.length();
		if (kickAngle > 1e-5) {
			this.tmpV.copy(this.kick).multiplyScalar(1 / kickAngle);
			q.multiply(this.tmpQ.setFromAxisAngle(this.tmpV, kickAngle));
		}

		let active: CubeMove | null = null;
		let angle = 0;
		if (this.cursorActive && this.applied < this.sequence.length) {
			const from = this.cumulative[this.applied];
			const span = this.cumulative[this.applied + 1] - from;
			const frac = clamp01((this.cursor - from) / span);
			if (frac > 1e-5) {
				active = this.sequence[this.applied];
				const shaped = frac * 0.45 + smooth(frac) * 0.55;
				angle = ((active.turns * Math.PI) / 2) * shaped;
			}
		}
		let settleAngle = 0;
		const settle = this.settle;
		if (settle) {
			settleAngle =
				settle.sign * 0.11 * Math.exp(-settle.time * 9) * Math.sin(settle.time * 24);
		}

		const spread = Math.max(0, this.explode.value) * EXPLODE_SPREAD;
		const squeeze = Math.min(0, this.explode.value) * 0.5;
		for (const cubie of this.cubies) {
			const group = cubie.group;
			group.position.copy(cubie.pos).multiplyScalar(1 + spread + squeeze);
			group.quaternion.copy(cubie.quat);
			if (spread > 1e-4) {
				const order = Math.abs(cubie.pos.x) + Math.abs(cubie.pos.y) + Math.abs(cubie.pos.z);
				group.position.multiplyScalar(1 + spread * (order - 2) * 0.12);
				this.tmpQ2.setFromAxisAngle(cubie.jitterAxis, cubie.jitter * spread);
				group.quaternion.premultiply(this.tmpQ2);
			}
			if (active && Math.round(cubie.pos.getComponent(active.axis)) === active.layer) {
				this.tmpQ2.setFromAxisAngle(AXES[active.axis], angle);
				group.position.applyQuaternion(this.tmpQ2);
				group.quaternion.premultiply(this.tmpQ2);
			}
			if (settle && Math.round(cubie.pos.getComponent(settle.axis)) === settle.layer) {
				this.tmpQ2.setFromAxisAngle(AXES[settle.axis], settleAngle);
				group.position.applyQuaternion(this.tmpQ2);
				group.quaternion.premultiply(this.tmpQ2);
			}
		}
		this.core.scale.setScalar(1 + spread * 0.9);
	}

	private applyLook() {
		const pulse = this.reducedMotion ? 0 : Math.sin(this.clock * 1.7) * 0.06;
		const intensity = 0.85 + pulse + this.glowBoost * 0.45 + this.flare * 0.22;
		const plate = this.plateMaterial.uniforms;
		plate.uCenter.value.copy(this.root.position);
		plate.uScale.value = this.root.scale.x;
		plate.uAccent.value.copy(this.accent);
		plate.uAccent2.value.copy(this.accent2);
		plate.uIntensity.value = intensity;
		plate.uSpread.value = Math.max(0, this.explode.value) * EXPLODE_SPREAD;

		const halo = this.haloMaterial.uniforms;
		halo.uColor.value.copy(this.accent);
		halo.uColor2.value.copy(this.accent2);
		halo.uStrength.value = 0.16 + this.glowBoost * 0.07 + this.flare * 0.13;
		const floor = this.floorMaterial.uniforms;
		floor.uColor.value.copy(this.accent);
		floor.uColor2.value.copy(this.accent2);
		floor.uStrength.value = 0.2 + this.glowBoost * 0.1 + this.flare * 0.12;
		this.ringMaterial.uniforms.uColor.value.copy(this.accent);

		this.rimUniforms.uRimA.value.copy(this.accent);
		this.rimUniforms.uRimB.value.copy(this.accent2);
		this.rimUniforms.uRimStrength.value = 0.32 + this.glowBoost * 0.5 + this.flare * 0.6;
		plate.uTime.value = this.clock;
		this.glow.nearStrength = 0.55 + this.glowBoost * 0.15;
		this.glow.farStrength = 0.6 + this.glowBoost * 0.2 + this.flare * 0.18;
	}

	private draw() {
		this.dirty = false;
		if (this.useBloom) {
			this.glow.render(this.scene, this.camera);
		}
		this.renderer.render(this.scene, this.camera);
		if (this.useBloom) {
			this.glow.compose();
		}
	}
}

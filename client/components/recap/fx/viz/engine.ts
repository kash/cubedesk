export type Vec3 = [number, number, number];
export type RGB = [number, number, number];

export interface Camera {
	yaw: number;
	pitch: number;
	dist: number;
	scale: number;
	cx: number;
	cy: number;
	target: Vec3;
}

export interface BoxOptions {
	x: number;
	y: number;
	z: number;
	w: number;
	d: number;
	h: number;
	color: RGB;
	alpha?: number;
	glow?: number;
	sticker?: RGB;
	faceStickers?: RGB[];
	stickerInset?: number;
	stickerGlow?: number;
	stickerSides?: boolean;
	stickerTop?: boolean;
	rot?: number;
	pivot?: [number, number];
	bias?: number;
	edge?: number;
	cols?: number;
	rows?: number;
}

export interface LabelOptions {
	size: number;
	weight?: number;
	color?: string;
	align?: CanvasTextAlign;
	baseline?: CanvasTextBaseline;
	dx?: number;
	dy?: number;
	alpha?: number;
	maxWidth?: number;
	shadow?: string;
	spacing?: number;
}

interface Face {
	pts: Vec3[];
	normal: Vec3;
}

interface Item {
	key: number;
	draw: () => void;
}

const LIGHT: Vec3 = normalize([-0.42, -0.62, 0.66]);
const AMBIENT = 0.3;
const DIFFUSE = 0.86;

export function normalize(v: Vec3): Vec3 {
	const l = Math.hypot(v[0], v[1], v[2]) || 1;
	return [v[0] / l, v[1] / l, v[2] / l];
}

export function clamp01(v: number): number {
	return v < 0 ? 0 : v > 1 ? 1 : v;
}

export function seg(t: number, start: number, duration: number): number {
	return clamp01((t - start) / duration);
}

export function outCubic(t: number): number {
	return 1 - Math.pow(1 - t, 3);
}

export function outQuint(t: number): number {
	return 1 - Math.pow(1 - t, 5);
}

export function inOutCubic(t: number): number {
	return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function outBack(t: number, s = 1.70158): number {
	const u = t - 1;
	return 1 + (s + 1) * u * u * u + s * u * u;
}

export function outBounce(t: number): number {
	const n = 7.5625;
	const d = 2.75;
	if (t < 1 / d) return n * t * t;
	if (t < 2 / d) {
		const u = t - 1.5 / d;
		return n * u * u + 0.75;
	}
	if (t < 2.5 / d) {
		const u = t - 2.25 / d;
		return n * u * u + 0.9375;
	}
	const u = t - 2.625 / d;
	return n * u * u + 0.984375;
}

export function lerp(a: number, b: number, t: number): number {
	return a + (b - a) * t;
}

export function mix(a: RGB, b: RGB, t: number): RGB {
	return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

export function scaleRgb(c: RGB, k: number): RGB {
	return [Math.min(255, c[0] * k), Math.min(255, c[1] * k), Math.min(255, c[2] * k)];
}

export function css(c: RGB, alpha = 1): string {
	return `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${alpha})`;
}

export function parseColor(value: string, fallback: RGB): RGB {
	const v = value.trim();
	const hex = /^#([0-9a-f]{3,8})$/i.exec(v);
	if (hex) {
		const h = hex[1];
		if (h.length === 3 || h.length === 4) {
			return [
				parseInt(h[0] + h[0], 16),
				parseInt(h[1] + h[1], 16),
				parseInt(h[2] + h[2], 16),
			];
		}
		if (h.length >= 6) {
			return [
				parseInt(h.slice(0, 2), 16),
				parseInt(h.slice(2, 4), 16),
				parseInt(h.slice(4, 6), 16),
			];
		}
	}
	const srgb = /^color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)/i.exec(v);
	if (srgb) {
		return [Number(srgb[1]) * 255, Number(srgb[2]) * 255, Number(srgb[3]) * 255];
	}
	const nums = /^rgba?\(([^)]+)\)/i.exec(v);
	if (nums) {
		const parts = nums[1]
			.split(/[\s,/]+/)
			.filter(Boolean)
			.map(Number);
		if (parts.length >= 3 && parts.slice(0, 3).every((n) => Number.isFinite(n))) {
			return [parts[0], parts[1], parts[2]];
		}
	}
	return fallback;
}

export const PLASTIC: RGB = [22, 25, 34];
export const WHITE: RGB = [255, 255, 255];

export class Projector {
	readonly cam: Camera;
	private cosY: number;
	private sinY: number;
	private cosP: number;
	private sinP: number;
	private camPos: Vec3;

	constructor(cam: Camera) {
		this.cam = cam;
		this.cosY = Math.cos(cam.yaw);
		this.sinY = Math.sin(cam.yaw);
		this.cosP = Math.cos(cam.pitch);
		this.sinP = Math.sin(cam.pitch);
		const dist = Number.isFinite(cam.dist) ? cam.dist : 1e6;
		const vy = -dist * this.cosP;
		const vz = dist * this.sinP;
		this.camPos = [
			vy * this.sinY + cam.target[0],
			vy * this.cosY + cam.target[1],
			vz + cam.target[2],
		];
	}

	private view(p: Vec3): Vec3 {
		const x = p[0] - this.cam.target[0];
		const y = p[1] - this.cam.target[1];
		const z = p[2] - this.cam.target[2];
		const x1 = x * this.cosY - y * this.sinY;
		const y1 = x * this.sinY + y * this.cosY;
		const up = z * this.cosP + y1 * this.sinP;
		const depth = y1 * this.cosP - z * this.sinP;
		return [x1, up, depth];
	}

	depth(p: Vec3): number {
		return this.view(p)[2];
	}

	project(p: Vec3): [number, number] {
		const v = this.view(p);
		const f = Number.isFinite(this.cam.dist) ? this.cam.dist / (this.cam.dist + v[2]) : 1;
		return [this.cam.cx + v[0] * this.cam.scale * f, this.cam.cy - v[1] * this.cam.scale * f];
	}

	facing(center: Vec3, normal: Vec3): boolean {
		return (
			(this.camPos[0] - center[0]) * normal[0] +
				(this.camPos[1] - center[1]) * normal[1] +
				(this.camPos[2] - center[2]) * normal[2] >
			0
		);
	}
}

export class Scene extends Projector {
	readonly ctx: CanvasRenderingContext2D;
	private items: Item[] = [];
	private post: (() => void)[] = [];

	constructor(ctx: CanvasRenderingContext2D, cam: Camera) {
		super(cam);
		this.ctx = ctx;
	}

	static shade(color: RGB, normal: Vec3, glow = 0): RGB {
		const dot = Math.max(0, normal[0] * LIGHT[0] + normal[1] * LIGHT[1] + normal[2] * LIGHT[2]);
		const k = AMBIENT + DIFFUSE * dot;
		const lit = scaleRgb(color, k);
		return glow > 0 ? mix(lit, scaleRgb(color, 1.08), clamp01(glow)) : lit;
	}

	private path(pts: [number, number][], radius: number) {
		const ctx = this.ctx;
		ctx.beginPath();
		if (radius <= 0.4) {
			ctx.moveTo(pts[0][0], pts[0][1]);
			for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
			ctx.closePath();
			return;
		}
		const n = pts.length;
		for (let i = 0; i < n; i++) {
			const prev = pts[(i + n - 1) % n];
			const p = pts[i];
			const next = pts[(i + 1) % n];
			const l0 = Math.hypot(prev[0] - p[0], prev[1] - p[1]) || 1;
			const l1 = Math.hypot(next[0] - p[0], next[1] - p[1]) || 1;
			const r0 = Math.min(radius, l0 / 2) / l0;
			const r1 = Math.min(radius, l1 / 2) / l1;
			const ax = p[0] + (prev[0] - p[0]) * r0;
			const ay = p[1] + (prev[1] - p[1]) * r0;
			const bx = p[0] + (next[0] - p[0]) * r1;
			const by = p[1] + (next[1] - p[1]) * r1;
			if (i === 0) ctx.moveTo(ax, ay);
			else ctx.lineTo(ax, ay);
			ctx.quadraticCurveTo(p[0], p[1], bx, by);
		}
		ctx.closePath();
	}

	poly(
		pts: Vec3[],
		fill: string | CanvasGradient,
		key: number,
		options: {stroke?: string; lineWidth?: number; alpha?: number; radius?: number} = {},
	) {
		const screen = pts.map((p) => this.project(p));
		this.items.push({
			key,
			draw: () => {
				const ctx = this.ctx;
				ctx.globalAlpha = options.alpha ?? 1;
				this.path(screen, options.radius ?? 0);
				ctx.fillStyle = fill;
				ctx.fill();
				if (options.stroke) {
					ctx.strokeStyle = options.stroke;
					ctx.lineWidth = options.lineWidth ?? 1;
					ctx.stroke();
				}
				ctx.globalAlpha = 1;
			},
		});
	}

	custom(key: number, draw: () => void) {
		this.items.push({key, draw});
	}

	after(draw: () => void) {
		this.post.push(draw);
	}

	groundKey(x: number, y: number, z = 0, bias = 0): number {
		return -this.depth([x, y, 0]) * 1000 + z + bias;
	}

	box(o: BoxOptions) {
		const {x, y, z, w, d, h} = o;
		if (w <= 0 || d <= 0 || h <= 0) return;
		const rot = o.rot ?? 0;
		const px = o.pivot ? o.pivot[0] : x + w / 2;
		const py = o.pivot ? o.pivot[1] : y + d / 2;
		const cr = Math.cos(rot);
		const sr = Math.sin(rot);
		const turn = (p: Vec3): Vec3 => {
			if (rot === 0) return p;
			const dx = p[0] - px;
			const dy = p[1] - py;
			return [px + dx * cr - dy * sr, py + dx * sr + dy * cr, p[2]];
		};
		const turnN = (n: Vec3): Vec3 =>
			rot === 0 ? n : [n[0] * cr - n[1] * sr, n[0] * sr + n[1] * cr, n[2]];
		const c: Vec3[] = [
			[x, y, z],
			[x + w, y, z],
			[x + w, y + d, z],
			[x, y + d, z],
			[x, y, z + h],
			[x + w, y, z + h],
			[x + w, y + d, z + h],
			[x, y + d, z + h],
		].map((p) => turn(p as Vec3));
		const faces: (Face & {side: boolean; span: number; index?: number})[] = [
			{pts: [c[7], c[6], c[5], c[4]], normal: [0, 0, 1], side: false, span: 0},
			{pts: [c[4], c[5], c[1], c[0]], normal: turnN([0, -1, 0]), side: true, span: w},
			{pts: [c[5], c[6], c[2], c[1]], normal: turnN([1, 0, 0]), side: true, span: d},
			{pts: [c[6], c[7], c[3], c[2]], normal: turnN([0, 1, 0]), side: true, span: w},
			{pts: [c[7], c[4], c[0], c[3]], normal: turnN([-1, 0, 0]), side: true, span: d},
		];
		const center = turn([x + w / 2, y + d / 2, 0]);
		const key = this.groundKey(center[0], center[1], z, o.bias ?? 0);
		const alpha = o.alpha ?? 1;
		const glow = o.glow ?? 0;
		faces.forEach((f, i) => {
			f.index = i;
		});
		const visible = faces.filter((f) => {
			const fc: Vec3 = [
				(f.pts[0][0] + f.pts[2][0]) / 2,
				(f.pts[0][1] + f.pts[2][1]) / 2,
				(f.pts[0][2] + f.pts[2][2]) / 2,
			];
			return this.facing(fc, f.normal);
		});
		const prepared = visible.map((f) => {
			const screen = f.pts.map((p) => this.project(p));
			const body = Scene.shade(o.color, f.normal, glow * 0.6);
			let stickers: {screen: [number, number][]; radius: number}[] = [];
			const paint = o.faceStickers?.[f.index ?? 0] ?? o.sticker;
			const wants = paint && (f.side ? o.stickerSides !== false : o.stickerTop !== false);
			if (wants) {
				const cols = f.side ? (o.cols ?? 1) : (o.cols ?? 1);
				const rows = f.side ? (o.rows ?? 1) : (o.cols ?? 1);
				const inset = o.stickerInset ?? 0.1;
				stickers = this.stickerQuads(f.pts, cols, rows, inset);
			}
			return {f, screen, body, stickers, paint};
		});
		this.items.push({
			key,
			draw: () => {
				const ctx = this.ctx;
				ctx.globalAlpha = alpha;
				ctx.lineJoin = 'round';
				for (const {f, screen, body, stickers, paint} of prepared) {
					this.path(screen, 0);
					if (f.side) {
						const mx0 = (screen[0][0] + screen[1][0]) / 2;
						const my0 = (screen[0][1] + screen[1][1]) / 2;
						const mx1 = (screen[2][0] + screen[3][0]) / 2;
						const my1 = (screen[2][1] + screen[3][1]) / 2;
						const g = ctx.createLinearGradient(mx0, my0, mx1, my1);
						g.addColorStop(0, css(scaleRgb(body, 1.08)));
						g.addColorStop(1, css(scaleRgb(body, 0.72)));
						ctx.fillStyle = g;
					} else {
						ctx.fillStyle = css(body);
					}
					ctx.fill();
					const edge = o.edge ?? 0.16;
					if (edge > 0) {
						ctx.strokeStyle = `rgba(255,255,255,${f.side ? edge * 0.5 : edge})`;
						ctx.lineWidth = 0.75;
						ctx.stroke();
					}
					if (paint && stickers.length) {
						const lit = Scene.shade(paint, f.normal, o.stickerGlow ?? glow);
						for (const s of stickers) {
							this.path(s.screen, s.radius);
							const a = s.screen[0];
							const b = s.screen[2];
							const g = ctx.createLinearGradient(a[0], a[1], b[0], b[1]);
							g.addColorStop(0, css(scaleRgb(lit, 1.16)));
							g.addColorStop(0.55, css(lit));
							g.addColorStop(1, css(scaleRgb(lit, 0.82)));
							ctx.fillStyle = g;
							ctx.fill();
						}
					}
				}
				ctx.globalAlpha = 1;
			},
		});
	}

	private stickerQuads(
		pts: Vec3[],
		cols: number,
		rows: number,
		inset: number,
	): {screen: [number, number][]; radius: number}[] {
		const out: {screen: [number, number][]; radius: number}[] = [];
		const [p0, p1, p2, p3] = pts;
		const at = (u: number, v: number): Vec3 => {
			const ax = lerp(p0[0], p1[0], u);
			const ay = lerp(p0[1], p1[1], u);
			const az = lerp(p0[2], p1[2], u);
			const bx = lerp(p3[0], p2[0], u);
			const by = lerp(p3[1], p2[1], u);
			const bz = lerp(p3[2], p2[2], u);
			return [lerp(ax, bx, v), lerp(ay, by, v), lerp(az, bz, v)];
		};
		const lu = Math.hypot(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]);
		const lv = Math.hypot(p3[0] - p0[0], p3[1] - p0[1], p3[2] - p0[2]);
		if (lu <= 0 || lv <= 0) return out;
		const cell = Math.min(lu / cols, lv / rows);
		const iu = (cell * inset) / lu;
		const iv = (cell * inset) / lv;
		for (let r = 0; r < rows; r++) {
			for (let c = 0; c < cols; c++) {
				const u0 = c / cols + iu;
				const u1 = (c + 1) / cols - iu;
				const v0 = r / rows + iv;
				const v1 = (r + 1) / rows - iv;
				if (u1 <= u0 || v1 <= v0) continue;
				const screen = [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)].map((p) =>
					this.project(p),
				);
				const e1 = Math.hypot(screen[1][0] - screen[0][0], screen[1][1] - screen[0][1]);
				const e2 = Math.hypot(screen[3][0] - screen[0][0], screen[3][1] - screen[0][1]);
				out.push({screen, radius: Math.min(e1, e2) * 0.24});
			}
		}
		return out;
	}

	floorBlob(center: Vec3, rx: number, ry: number, color: RGB, alpha: number, lighter = false) {
		if (alpha <= 0) return;
		const c = this.project(center);
		const a = this.project([center[0] + rx, center[1], center[2]]);
		const b = this.project([center[0], center[1] + ry, center[2]]);
		const ctx = this.ctx;
		ctx.save();
		if (lighter) ctx.globalCompositeOperation = 'lighter';
		ctx.transform(a[0] - c[0], a[1] - c[1], b[0] - c[0], b[1] - c[1], c[0], c[1]);
		const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
		g.addColorStop(0, css(color, alpha));
		g.addColorStop(0.5, css(color, alpha * 0.42));
		g.addColorStop(1, css(color, 0));
		ctx.fillStyle = g;
		ctx.fillRect(-1, -1, 2, 2);
		ctx.restore();
	}

	halo(center: Vec3, radius: number, color: RGB, alpha: number) {
		if (alpha <= 0 || radius <= 0) return;
		const c = this.project(center);
		const ctx = this.ctx;
		ctx.save();
		ctx.globalCompositeOperation = 'lighter';
		const g = ctx.createRadialGradient(c[0], c[1], 0, c[0], c[1], radius);
		g.addColorStop(0, css(color, alpha));
		g.addColorStop(0.4, css(color, alpha * 0.35));
		g.addColorStop(1, css(color, 0));
		ctx.fillStyle = g;
		ctx.fillRect(c[0] - radius, c[1] - radius, radius * 2, radius * 2);
		ctx.restore();
	}

	line(a: Vec3, b: Vec3, color: string, width = 1) {
		const p = this.project(a);
		const q = this.project(b);
		const ctx = this.ctx;
		ctx.beginPath();
		ctx.moveTo(p[0], p[1]);
		ctx.lineTo(q[0], q[1]);
		ctx.strokeStyle = color;
		ctx.lineWidth = width;
		ctx.stroke();
	}

	flush() {
		this.items.sort((p, q) => p.key - q.key);
		for (const item of this.items) item.draw();
		this.items = [];
		for (const draw of this.post) draw();
		this.post = [];
	}
}

export function text(
	ctx: CanvasRenderingContext2D,
	font: string,
	value: string,
	x: number,
	y: number,
	o: LabelOptions,
) {
	const alpha = o.alpha ?? 1;
	if (alpha <= 0.01) return;
	ctx.save();
	ctx.globalAlpha = alpha;
	ctx.font = `${o.weight ?? 600} ${o.size}px ${font}`;
	ctx.textAlign = o.align ?? 'center';
	ctx.textBaseline = o.baseline ?? 'alphabetic';
	if (o.spacing !== undefined && 'letterSpacing' in ctx) {
		ctx.letterSpacing = `${o.spacing}px`;
	}
	let out = value;
	if (o.maxWidth !== undefined && ctx.measureText(out).width > o.maxWidth) {
		while (out.length > 1 && ctx.measureText(`${out}…`).width > o.maxWidth) {
			out = out.slice(0, -1);
		}
		out = `${out.trimEnd()}…`;
	}
	if (o.shadow) {
		ctx.shadowColor = o.shadow;
		ctx.shadowBlur = o.size * 0.9;
	}
	ctx.fillStyle = o.color ?? '#fff';
	ctx.fillText(out, x + (o.dx ?? 0), y + (o.dy ?? 0));
	ctx.restore();
}

export function pill(
	ctx: CanvasRenderingContext2D,
	x: number,
	y: number,
	w: number,
	h: number,
	fill: string | CanvasGradient,
	stroke?: string,
) {
	const r = Math.min(h / 2, w / 2);
	ctx.beginPath();
	ctx.moveTo(x + r, y);
	ctx.arcTo(x + w, y, x + w, y + h, r);
	ctx.arcTo(x + w, y + h, x, y + h, r);
	ctx.arcTo(x, y + h, x, y, r);
	ctx.arcTo(x, y, x + w, y, r);
	ctx.closePath();
	ctx.fillStyle = fill;
	ctx.fill();
	if (stroke) {
		ctx.strokeStyle = stroke;
		ctx.lineWidth = 1;
		ctx.stroke();
	}
}

export function formatCount(n: number): string {
	return Math.round(n).toLocaleString('en-US');
}

export interface Rect {
	x: number;
	y: number;
	w: number;
	h: number;
}

export function fitCamera(
	base: Omit<Camera, 'scale' | 'cx' | 'cy'>,
	points: Vec3[],
	rect: Rect,
	maxScale = Infinity,
	alignY = 0.5,
): Camera {
	const cam: Camera = {...base, scale: 1, cx: 0, cy: 0};
	const probe = new Projector(cam);
	let minX = Infinity;
	let maxX = -Infinity;
	let minY = Infinity;
	let maxY = -Infinity;
	for (const p of points) {
		const s = probe.project(p);
		minX = Math.min(minX, s[0]);
		maxX = Math.max(maxX, s[0]);
		minY = Math.min(minY, s[1]);
		maxY = Math.max(maxY, s[1]);
	}
	const spanX = Math.max(1e-6, maxX - minX);
	const spanY = Math.max(1e-6, maxY - minY);
	const scale = Math.min(rect.w / spanX, rect.h / spanY, maxScale);
	cam.scale = scale;
	cam.cx = rect.x + (rect.w - spanX * scale) / 2 - minX * scale;
	cam.cy = rect.y + (rect.h - spanY * scale) * alignY - minY * scale;
	return cam;
}

export function fitLines(
	ctx: CanvasRenderingContext2D,
	font: string,
	value: string,
	maxWidth: number,
	size: number,
	weight: number,
): {lines: string[]; size: number} {
	const measure = (s: string, px: number) => {
		ctx.font = `${weight} ${px}px ${font}`;
		return ctx.measureText(s).width;
	};
	if (measure(value, size) <= maxWidth) return {lines: [value], size};
	const small = Math.max(8.5, size * 0.8);
	if (measure(value, small) <= maxWidth) return {lines: [value], size: small};
	const words = value.split(/\s+/).filter(Boolean);
	if (words.length > 1) {
		let best = 1;
		let bestWidth = Infinity;
		for (let i = 1; i < words.length; i++) {
			const width = Math.max(
				measure(words.slice(0, i).join(' '), small),
				measure(words.slice(i).join(' '), small),
			);
			if (width < bestWidth) {
				bestWidth = width;
				best = i;
			}
		}
		return {
			lines: [words.slice(0, best).join(' '), words.slice(best).join(' ')],
			size: small,
		};
	}
	return {lines: [value], size: small};
}

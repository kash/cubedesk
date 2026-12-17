import {useEffect, useRef} from 'react';
import {parseColor, RGB} from './engine';

export interface VizFrame {
	ctx: CanvasRenderingContext2D;
	w: number;
	h: number;
	t: number;
	idle: number;
	a: RGB;
	b: RGB;
	font: string;
}

export type VizDraw = (frame: VizFrame) => void;

const FALLBACK_A: RGB = [46, 229, 157];
const FALLBACK_B: RGB = [77, 163, 255];
const REST = 1e4;
const SETTLE = 4500;
const IDLE_FRAME = 30;

export function useVizCanvas(draw: VizDraw) {
	const wrapRef = useRef<HTMLDivElement>(null);
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const drawRef = useRef(draw);
	const paintRef = useRef<(() => void) | null>(null);

	useEffect(() => {
		drawRef.current = draw;
		paintRef.current?.();
	}, [draw]);

	useEffect(() => {
		const wrap = wrapRef.current;
		const canvas = canvasRef.current;
		if (!wrap || !canvas) return;
		const ctx = canvas.getContext('2d');
		if (!ctx) return;

		const media = window.matchMedia('(prefers-reduced-motion: reduce)');
		let reduced = media.matches;
		let width = 0;
		let height = 0;
		let dpr = 1;
		let a = FALLBACK_A;
		let b = FALLBACK_B;
		let font = 'system-ui, sans-serif';
		let raf = 0;
		let start = 0;
		let disposed = false;
		let painted = 0;

		const readStyle = () => {
			const probe = document.createElement('span');
			probe.style.display = 'none';
			wrap.appendChild(probe);
			probe.style.color = 'var(--recap-a, #2ee59d)';
			a = parseColor(getComputedStyle(probe).color, FALLBACK_A);
			probe.style.color = 'var(--recap-b, #4da3ff)';
			b = parseColor(getComputedStyle(probe).color, FALLBACK_B);
			wrap.removeChild(probe);
			font = getComputedStyle(wrap).fontFamily || font;
		};

		const paint = (now: number) => {
			if (width < 2 || height < 2) return;
			const elapsed = reduced ? REST : (now - start) / 1000;
			ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
			ctx.clearRect(0, 0, width, height);
			drawRef.current({
				ctx,
				w: width,
				h: height,
				t: elapsed,
				idle: reduced ? 0 : elapsed,
				a,
				b,
				font,
			});
		};

		const loop = (now: number) => {
			if (disposed) return;
			if (now - start < SETTLE || now - painted >= IDLE_FRAME) {
				painted = now;
				paint(now);
			}
			if (!reduced) raf = requestAnimationFrame(loop);
		};

		const resize = () => {
			const rect = wrap.getBoundingClientRect();
			const nextDpr = Math.min(window.devicePixelRatio || 1, 3);
			const w = Math.round(rect.width);
			const h = Math.round(rect.height);
			if (w === width && h === height && nextDpr === dpr) return;
			width = w;
			height = h;
			dpr = nextDpr;
			canvas.width = Math.max(1, Math.round(w * dpr));
			canvas.height = Math.max(1, Math.round(h * dpr));
			readStyle();
			paint(performance.now());
		};

		const onMotion = () => {
			reduced = media.matches;
			cancelAnimationFrame(raf);
			if (reduced) paint(performance.now());
			else raf = requestAnimationFrame(loop);
		};

		paintRef.current = () => {
			readStyle();
			paint(performance.now());
		};
		start = performance.now();
		readStyle();
		const observer = new ResizeObserver(resize);
		observer.observe(wrap);
		resize();
		media.addEventListener('change', onMotion);
		if (!reduced) raf = requestAnimationFrame(loop);

		return () => {
			disposed = true;
			cancelAnimationFrame(raf);
			observer.disconnect();
			media.removeEventListener('change', onMotion);
			paintRef.current = null;
		};
	}, []);

	return {wrapRef, canvasRef};
}

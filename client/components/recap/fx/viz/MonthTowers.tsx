import React, {useCallback, useMemo} from 'react';
import {
	clamp01,
	css,
	fitCamera,
	formatCount,
	inOutCubic,
	mix,
	outBack,
	outBounce,
	outCubic,
	pill,
	PLASTIC,
	RGB,
	Scene,
	seg,
	text,
	Vec3,
	WHITE,
} from './engine';
import {VizFrame} from './useVizCanvas';
import VizCanvas from './VizCanvas';

interface MonthTowersProps {
	values: number[];
	labels: string[];
	highlight: number;
	className?: string;
}

const PITCH = 1.42;
const COLS = 3;
const LAYER = 1 / COLS;

export default function MonthTowers({values, labels, highlight, className}: MonthTowersProps) {
	const max = useMemo(() => Math.max(1, ...values), [values]);
	const label = useMemo(() => {
		const parts = values
			.map((v, i) => ({v, name: labels[i] ?? String(i + 1)}))
			.filter((m) => m.v > 0)
			.map((m) => `${m.name} ${formatCount(m.v)}`);
		return parts.length ? `Solves per month: ${parts.join(', ')}` : 'Solves per month: none';
	}, [values, labels]);

	const draw = useCallback(
		({ctx, w, h, t, idle, a, b, font}: VizFrame) => {
			const n = values.length;
			if (!n) return;
			const compact = w < 520;
			const maxLayers = compact ? 15 : 11;
			const span = (n - 1) * PITCH + 1;
			const topZ = maxLayers * LAYER;
			const bounds: Vec3[] = [
				[-0.4, -0.5, 0],
				[span + 0.4, -0.5, 0],
				[-0.4, 1.4, 0],
				[span + 0.4, 1.4, 0],
				[-0.4, 0, topZ],
				[span + 0.4, 0, topZ],
				[span + 0.4, 1, topZ],
			];
			const restYaw = -0.24;
			const pitch = compact ? 0.46 : 0.4;
			const dist = 46;
			const target: Vec3 = [span / 2, 0.5, 1];
			const padTop = compact ? 34 : 40;
			const padBottom = compact ? 22 : 26;
			const rest = fitCamera(
				{yaw: restYaw, pitch, dist, target},
				bounds,
				{x: 6, y: padTop, w: w - 12, h: h - padTop - padBottom},
				60,
				1,
			);
			const swing = 1 - outCubic(seg(t, 0, 1.9));
			const sway = Math.sin(idle * 0.5) * 0.035;
			const scene = new Scene(ctx, {...rest, yaw: restYaw - swing * 0.75 + sway});

			const fade = outCubic(seg(t, 0, 0.5));
			scene.box({
				x: -0.5,
				y: -0.4,
				z: -0.2,
				w: span + 1,
				d: 1.8,
				h: 0.14,
				color: [26, 30, 42],
				alpha: fade * 0.9,
				edge: 0.3,
				bias: -2e7,
			});

			const labelsOut: (() => void)[] = [];
			for (let i = 0; i < n; i++) {
				const v = Math.max(0, values[i] ?? 0);
				const x = i * PITCH;
				const hot = i === highlight && v > 0;
				const raw = (v / max) * maxLayers;
				const layers = v > 0 ? Math.max(0.3, raw) : 0;
				const full = Math.floor(layers + 1e-6);
				const part = layers - full;
				const count = full + (part > 0.12 ? 1 : 0);
				const t0 = 0.3 + i * 0.07;
				const tileIn = outCubic(seg(t, 0.1 + i * 0.04, 0.5));

				scene.box({
					x,
					y: 0,
					z: -0.06,
					w: 1,
					d: 1,
					h: 0.06,
					color: PLASTIC,
					sticker: hot ? mix(PLASTIC, a, 0.5) : mix(PLASTIC, b, v > 0 ? 0.3 : 0.16),
					cols: COLS,
					stickerSides: false,
					alpha: tileIn,
					edge: hot ? 0.4 : 0.14,
					bias: -1e6,
				});

				if (hot) {
					const g = outCubic(seg(t, t0 + 0.4, 0.9)) * (0.85 + 0.15 * Math.sin(idle * 2));
					scene.custom(-1.5e7, () =>
						scene.floorBlob([x + 0.5, 0.5, 0], 3.2, 3.2, a, 0.34 * g, true),
					);
				}

				let landed = 0;
				for (let k = 0; k < count; k++) {
					const lh = k < full ? LAYER : part * LAYER;
					const p = seg(t, t0 + k * 0.05, 0.62);
					if (p <= 0) continue;
					const drop = (1 - outBounce(p)) * 5.5;
					const z = k * LAYER + drop;
					const level = clamp01((k + 0.5) / maxLayers);
					const tone: RGB = hot
						? mix(a, WHITE, 0.12 + level * 0.3)
						: mix(b, a, level * 0.9);
					const flash = 1 - seg(t, t0 + k * 0.05 + 0.3, 0.5);
					let rot = 0;
					if (hot && k === count - 1 && p >= 1) {
						const cycle = (idle + 1.2) % 5.2;
						rot = (inOutCubic(seg(cycle, 3.4, 0.9)) * Math.PI) / 2;
					}
					scene.box({
						x,
						y: 0,
						z,
						w: 1,
						d: 1,
						h: lh,
						color: PLASTIC,
						sticker: tone,
						cols: COLS,
						rows: 1,
						stickerInset: 0.1,
						stickerTop: k === count - 1 || p < 1,
						stickerGlow: hot ? 0.55 + flash * 0.45 : flash * 0.7,
						glow: hot ? 0.2 : 0,
						alpha: Math.min(1, p * 4),
						rot,
						edge: 0.1,
					});
					if (p >= 1) landed = k * LAYER + lh;
				}

				const cx = x + 0.5;
				const base = scene.project([cx, -0.5, -0.2]);
				const name = labels[i] ?? '';
				const nameIn = outCubic(seg(t, 0.2 + i * 0.04, 0.5));
				labelsOut.push(() =>
					text(ctx, font, compact ? name.slice(0, 1) : name, base[0], base[1], {
						size: compact ? 10 : 12,
						weight: hot ? 700 : 500,
						color: hot ? css(a) : `rgba(255,255,255,${v > 0 ? 0.7 : 0.38})`,
						baseline: 'top',
						dy: 3,
						alpha: nameIn,
					}),
				);

				if (v > 0) {
					const shown = seg(t, t0 + count * 0.05 + 0.35, 0.5);
					if (shown > 0) {
						const top = scene.project([cx, 0.5, Math.max(landed, layers * LAYER)]);
						const pop = outBack(shown);
						if (hot) {
							labelsOut.push(() => {
								const size = compact ? 13 : 16;
								const value = formatCount(v * outCubic(seg(t, t0 + 0.3, 1.1)));
								ctx.save();
								ctx.font = `700 ${size}px ${font}`;
								const tw = ctx.measureText(formatCount(v)).width + size * 1.2;
								const th = size * 1.7;
								const px = top[0] - tw / 2;
								const py = top[1] - th - 10 - (1 - pop) * -8;
								ctx.globalAlpha = clamp01(shown * 2);
								ctx.shadowColor = css(a, 0.7);
								ctx.shadowBlur = 16;
								pill(ctx, px, py, tw, th, css(a));
								ctx.shadowBlur = 0;
								ctx.beginPath();
								ctx.moveTo(top[0] - 5, py + th - 0.5);
								ctx.lineTo(top[0] + 5, py + th - 0.5);
								ctx.lineTo(top[0], py + th + 5);
								ctx.closePath();
								ctx.fill();
								ctx.restore();
								text(ctx, font, value, top[0], py + th / 2, {
									size,
									weight: 700,
									color: '#06080c',
									baseline: 'middle',
									dy: 1,
									alpha: clamp01(shown * 2),
								});
							});
						} else if (!compact) {
							labelsOut.push(() =>
								text(ctx, font, formatCount(v), top[0], top[1] - 13, {
									size: 11,
									weight: 600,
									color: 'rgba(255,255,255,0.72)',
									alpha: clamp01(shown * 1.5),
								}),
							);
						}
					}
				}
			}

			if (highlight >= 0 && highlight < n && (values[highlight] ?? 0) > 0) {
				const hv = (values[highlight] / max) * maxLayers * LAYER;
				const g = outCubic(seg(t, 0.3 + highlight * 0.07 + 0.5, 0.9));
				scene.after(() =>
					scene.halo(
						[highlight * PITCH + 0.5, 0.5, hv * 0.55],
						(compact ? 60 : 110) * (0.9 + 0.1 * Math.sin(idle * 2)),
						a,
						0.2 * g,
					),
				);
			}
			scene.flush();
			for (const fn of labelsOut) fn();
		},
		[values, labels, highlight, max],
	);

	return <VizCanvas draw={draw} label={label} className={className} />;
}

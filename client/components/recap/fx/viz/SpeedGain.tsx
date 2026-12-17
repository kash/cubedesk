import React, {useCallback, useMemo} from 'react';
import {
	clamp01,
	css,
	fitCamera,
	fitLines,
	inOutCubic,
	lerp,
	mix,
	outBack,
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

interface SpeedGainItem {
	name: string;
	from: number;
	to: number;
	fromLabel: string;
	toLabel: string;
}

interface SpeedGainProps {
	items: SpeedGainItem[];
	className?: string;
}

const LANE = 12;
const DEPTH = 0.74;
const MUTED: RGB = [150, 158, 178];

function formatTime(seconds: number): string {
	if (seconds >= 60) {
		const m = Math.floor(seconds / 60);
		return `${m}:${(seconds - m * 60).toFixed(2).padStart(5, '0')}`;
	}
	return seconds.toFixed(2);
}

function change(item: SpeedGainItem): number {
	if (!(item.from > 0)) return 0;
	return Math.round(((item.to - item.from) / item.from) * 100);
}

function changeText(pct: number): string {
	if (pct === 0) return '0%';
	return pct < 0 ? `−${Math.abs(pct)}%` : `+${pct}%`;
}

export default function SpeedGain({items, className}: SpeedGainProps) {
	const list = useMemo(() => items.slice(0, 5), [items]);
	const label = useMemo(
		() =>
			list.length
				? `Average time change per event: ${list
						.map(
							(i) =>
								`${i.name} ${i.fromLabel} to ${i.toLabel} (${changeText(change(i))})`,
						)
						.join(', ')}`
				: 'Average time change per event: none',
		[list],
	);

	const draw = useCallback(
		({ctx, w, h, t, idle, a, b, font}: VizFrame) => {
			const n = list.length;
			if (!n) return;
			const compact = w < 520;
			const cells = compact ? 12 : 16;
			const cell = LANE / cells;
			const lanePitch = compact ? 3.3 : 2.05;
			const gutterL = compact ? 14 : 104;
			const gutterR = compact ? 20 : 196;
			const depthSpan = (n - 1) * lanePitch + DEPTH;
			const restYaw = compact ? -0.1 : -0.16;
			const pitch = compact ? 0.62 : 0.6;
			const bounds: Vec3[] = [
				[0, -0.2, 0],
				[LANE, -0.2, 0],
				[0, depthSpan + (compact ? 1.9 : 0.2), 0],
				[LANE, depthSpan + (compact ? 1.9 : 0.2), 0],
				[0, depthSpan, 0.9],
				[LANE, depthSpan, 0.9],
			];
			const rest = fitCamera(
				{yaw: restYaw, pitch, dist: 44, target: [LANE / 2, depthSpan / 2, 0]},
				bounds,
				{
					x: gutterL,
					y: compact ? 14 : 8,
					w: w - gutterL - gutterR,
					h: h - (compact ? 20 : 16),
				},
				compact ? 30 : 46,
				0.5,
			);
			const swing = 1 - outCubic(seg(t, 0, 1.8));
			const sway = Math.sin(idle * 0.5) * 0.025;
			const scene = new Scene(ctx, {...rest, yaw: restYaw - swing * 0.45 + sway});
			const labels: (() => void)[] = [];

			list.forEach((item, i) => {
				const y = (n - 1 - i) * lanePitch;
				const longest = Math.max(item.from, item.to, 1e-6);
				const fromX = (Math.max(0, item.from) / longest) * LANE;
				const toX = (Math.max(0, item.to) / longest) * LANE;
				const pct = change(item);
				const better = pct < 0;
				const t0 = 0.3 + i * 0.16;
				const t1 = t0 + 0.85;
				const run = inOutCubic(seg(t, t1, 1));
				const headX = lerp(fromX, toX, run);
				const done = seg(t, t1 + 0.95, 0.5);
				const accent: RGB = better ? a : pct > 0 ? MUTED : mix(a, MUTED, 0.5);

				scene.box({
					x: -0.25,
					y: y - 0.2,
					z: -0.14,
					w: LANE + 0.5,
					d: DEPTH + 0.4,
					h: 0.14,
					color: [24, 28, 40],
					alpha: outCubic(seg(t, i * 0.08, 0.5)) * 0.92,
					edge: 0.26,
					bias: -2e7,
				});

				for (let k = 0; k < cells; k++) {
					const x0 = k * cell;
					const build = seg(t, t0 + (k / cells) * 0.45, 0.35);
					if (build <= 0) continue;
					const live = clamp01((headX - x0) / cell);
					const was = clamp01((Math.max(fromX, toX) - x0) / cell);
					if (was <= 0.02) continue;
					const gapX = cell * 0.08;
					const pop = outBack(build, 2);
					if (live < 1) {
						const gx0 = x0 + live * cell;
						const gw = (was - live) * cell;
						if (gw > 0.03) {
							scene.box({
								x: gx0 + (live > 0 ? 0 : gapX),
								y,
								z: 0,
								w: gw - gapX - (live > 0 ? 0 : gapX),
								d: DEPTH,
								h: 0.06,
								color: PLASTIC,
								sticker: mix(PLASTIC, accent, 0.26),
								stickerSides: false,
								stickerInset: 0.12,
								alpha: clamp01(build * 3),
								edge: 0.14,
							});
						}
					}
					if (live > 0.04) {
						const level = (k + 0.5) / cells;
						const tone = mix(b, a, clamp01(level * (LANE / Math.max(toX, 1e-6)) * 0.9));
						const wave =
							Math.max(0, Math.sin(idle * 2.2 - k * 0.5 - i)) ** 8 * 0.5 * done;
						scene.box({
							x: x0 + gapX,
							y,
							z: 0,
							w: live * cell - gapX * 2,
							d: DEPTH,
							h: 0.5 * pop,
							color: PLASTIC,
							sticker: mix(
								better || run < 1 ? tone : mix(tone, MUTED, 0.5),
								WHITE,
								wave,
							),
							stickerInset: 0.1,
							stickerGlow: 0.3 + wave,
							alpha: clamp01(build * 3),
							edge: 0.1,
						});
					}
				}

				const runnerIn = seg(t, t0 + 0.45, 0.4);
				if (runnerIn > 0) {
					const size = compact ? 0.8 : 0.92;
					const rx = headX - size * 0.5;
					const speed = Math.sin(seg(t, t1, 1) * Math.PI);
					const hop = Math.abs(Math.sin(seg(t, t1, 1) * Math.PI * 3)) * 0.25 * speed;
					const dir = toX < fromX ? -1 : 1;
					scene.box({
						x: rx,
						y: y + (DEPTH - size) / 2,
						z: 0.5 + hop + (1 - outBack(runnerIn)) * 2,
						w: size,
						d: size,
						h: size,
						color: PLASTIC,
						sticker: mix(accent, WHITE, 0.25),
						stickerInset: 0.1,
						stickerGlow: 0.7,
						glow: 0.2,
						rot: dir * run * Math.PI * 2,
						alpha: clamp01(runnerIn * 3),
						edge: 0.2,
						bias: 2,
					});
					const center: Vec3 = [headX, y + DEPTH / 2, 0.95 + hop];
					scene.after(() => {
						scene.halo(
							center,
							(compact ? 22 : 34) * (1 + speed * 0.5),
							accent,
							0.28 + speed * 0.3,
						);
						if (speed > 0.05) {
							const p = scene.project(center);
							const q = scene.project([
								headX - dir * 2.6 * speed,
								center[1],
								center[2],
							]);
							const g = ctx.createLinearGradient(p[0], p[1], q[0], q[1]);
							g.addColorStop(0, css(accent, 0.55 * speed));
							g.addColorStop(1, css(accent, 0));
							ctx.save();
							ctx.globalCompositeOperation = 'lighter';
							ctx.strokeStyle = g;
							ctx.lineCap = 'round';
							ctx.lineWidth = compact ? 7 : 11;
							ctx.beginPath();
							ctx.moveTo(p[0], p[1]);
							ctx.lineTo(q[0], q[1]);
							ctx.stroke();
							ctx.restore();
						}
					});
				}

				const shown = outCubic(seg(t, t0, 0.45));
				const live = lerp(item.from, item.to, run);
				const timeText =
					run >= 1 ? item.toLabel : run <= 0 ? item.fromLabel : formatTime(live);
				const chip = changeText(pct);
				if (compact) {
					const left = scene.project([0, y + DEPTH + 0.95, 0]);
					labels.push(() => {
						const fit = fitLines(ctx, font, item.name, w * 0.36, 11.5, 700);
						const name = fit.lines.join(' ');
						text(ctx, font, name, left[0], left[1], {
							size: 11.5,
							weight: 700,
							align: 'left',
							alpha: shown,
							maxWidth: w * 0.36,
						});
						ctx.save();
						ctx.font = `700 11.5px ${font}`;
						const nameW = Math.min(w * 0.36, ctx.measureText(name).width);
						const timeW = Math.max(
							ctx.measureText(item.toLabel).width,
							ctx.measureText(timeText).width,
						);
						ctx.font = `500 10px ${font}`;
						const oldW = ctx.measureText(`${item.fromLabel} →`).width;
						ctx.restore();
						let x = left[0] + nameW + 10;
						text(ctx, font, `${item.fromLabel} →`, x, left[1], {
							size: 10,
							weight: 500,
							align: 'left',
							color: 'rgba(255,255,255,0.55)',
							alpha: done,
						});
						x += (oldW + 5) * done;
						text(ctx, font, timeText, x, left[1], {
							size: 11.5,
							weight: 700,
							align: 'left',
							alpha: shown,
						});
						text(ctx, font, chip, x + timeW + 8, left[1], {
							size: 11.5,
							weight: 700,
							align: 'left',
							color: css(mix(accent, WHITE, 0.15)),
							alpha: done,
						});
					});
				} else {
					const left = scene.project([-0.25, y + DEPTH / 2, 0]);
					const right = scene.project([LANE + 0.25, y + DEPTH / 2, 0]);
					labels.push(() => {
						const fit = fitLines(ctx, font, item.name, gutterL - 14, 14, 700);
						fit.lines.forEach((line, k) =>
							text(
								ctx,
								font,
								line,
								left[0] - 12,
								left[1] + (k - (fit.lines.length - 1) / 2) * (fit.size + 2),
								{
									size: fit.size,
									weight: 700,
									align: 'right',
									baseline: 'middle',
									alpha: shown,
									maxWidth: gutterL - 14,
								},
							),
						);
						let x = right[0] + 12;
						ctx.save();
						ctx.font = `500 11.5px ${font}`;
						const oldW = ctx.measureText(`${item.fromLabel} →`).width;
						ctx.font = `700 15px ${font}`;
						const newW = Math.max(
							ctx.measureText(item.toLabel).width,
							ctx.measureText(timeText).width,
						);
						ctx.font = `700 12px ${font}`;
						const chipW = ctx.measureText(chip).width + 16;
						ctx.restore();
						text(ctx, font, `${item.fromLabel} →`, x, right[1], {
							size: 11.5,
							weight: 500,
							align: 'left',
							baseline: 'middle',
							color: 'rgba(255,255,255,0.5)',
							alpha: done,
						});
						x += (oldW + 6) * done;
						text(ctx, font, timeText, x, right[1], {
							size: 15,
							weight: 700,
							align: 'left',
							baseline: 'middle',
							alpha: shown,
						});
						x += newW + 9;
						if (done > 0) {
							const pop = outBack(done);
							ctx.save();
							ctx.globalAlpha = clamp01(done * 2);
							ctx.translate(x + chipW / 2, right[1]);
							ctx.scale(pop, pop);
							pill(
								ctx,
								-chipW / 2,
								-10,
								chipW,
								20,
								css(accent, better ? 1 : 0.22),
								better ? undefined : css(accent, 0.6),
							);
							ctx.restore();
							text(ctx, font, chip, x + chipW / 2, right[1], {
								size: 12,
								weight: 700,
								baseline: 'middle',
								color: better ? '#06080c' : '#fff',
								dy: 0.5,
								alpha: clamp01(done * 2),
							});
						}
					});
				}
			});

			scene.flush();
			for (const fn of labels) fn();
		},
		[list],
	);

	return <VizCanvas draw={draw} label={label} className={className} />;
}

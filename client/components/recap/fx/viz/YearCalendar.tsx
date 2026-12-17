import React, {useCallback, useMemo} from 'react';
import {
	clamp01,
	css,
	fitCamera,
	formatCount,
	mix,
	outBack,
	outCubic,
	pill,
	RGB,
	Scene,
	seg,
	text,
	Vec3,
	WHITE,
} from './engine';
import {VizFrame} from './useVizCanvas';
import VizCanvas from './VizCanvas';

interface YearCalendarProps {
	days: number[];
	offset: number;
	monthLabels?: string[];
	className?: string;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const GAP = 0.14;
const EMPTY: RGB = [34, 39, 54];

interface Model {
	weeks: number;
	level: number[];
	monthStart: number[];
	monthOfDay: number[];
	best: number;
	active: number;
}

function buildModel(days: number[]): Model {
	const lengths = [31, days.length >= 366 ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
	const monthStart: number[] = [];
	const monthOfDay: number[] = [];
	let cursor = 0;
	lengths.forEach((len, m) => {
		monthStart.push(cursor);
		for (let i = 0; i < len; i++) monthOfDay.push(m);
		cursor += len;
	});
	const positive = days.filter((v) => v > 0).sort((p, q) => p - q);
	const ref = positive.length ? positive[Math.floor((positive.length - 1) * 0.92)] : 1;
	const level = days.map((v) => (v > 0 ? clamp01(0.22 + 0.78 * Math.pow(v / ref, 0.8)) : 0));
	let best = -1;
	days.forEach((v, i) => {
		if (v > 0 && (best < 0 || v > days[best])) best = i;
	});
	return {weeks: 0, level, monthStart, monthOfDay, best, active: positive.length};
}

export default function YearCalendar({days, offset, monthLabels, className}: YearCalendarProps) {
	const model = useMemo(() => buildModel(days), [days]);
	const names = monthLabels ?? MONTHS;
	const shift = ((offset % 7) + 7) % 7;
	const weeks = Math.max(1, Math.ceil((days.length + shift) / 7));

	const label = useMemo(() => {
		if (!model.active) return 'Practice calendar: no practice days recorded';
		const m = model.monthOfDay[model.best] ?? 0;
		const d = model.best - (model.monthStart[m] ?? 0) + 1;
		return `Practice calendar: ${model.active} active days out of ${days.length}. Busiest day ${names[m]} ${d} with ${formatCount(days[model.best])} solves`;
	}, [model, days, names]);

	const draw = useCallback(
		({ctx, w, h, t, idle, a, b, font}: VizFrame) => {
			const compact = w < 520;
			const rows = compact ? 2 : 1;
			const perRow = Math.ceil(weeks / rows);
			const rowGap = 7;
			const maxH = compact ? 1.5 : 2.3;
			const place = (week: number): [number, number] => {
				const r = Math.min(rows - 1, Math.floor(week / perRow));
				return [week - r * perRow, -r * (7 + rowGap)];
			};
			const depthSpan = rows * 7 + (rows - 1) * rowGap;
			const y0 = -(rows - 1) * (7 + rowGap);
			const bounds: Vec3[] = [
				[-0.6, y0 - 2, 0],
				[perRow + 0.6, y0 - 2, 0],
				[-0.6, 7, 0],
				[perRow + 0.6, 7, 0],
				[-0.6, 7, maxH],
				[perRow + 0.6, 7, maxH],
				[perRow + 0.6, y0, maxH],
			];
			const restYaw = compact ? -0.16 : -0.3;
			const pitch = compact ? 0.74 : 0.62;
			const target: Vec3 = [perRow / 2, y0 + depthSpan / 2, 0];
			const rest = fitCamera(
				{yaw: restYaw, pitch, dist: compact ? 70 : 62, target},
				bounds,
				{x: 4, y: compact ? 18 : 22, w: w - 8, h: h - (compact ? 24 : 30)},
				40,
				0.6,
			);
			const swing = 1 - outCubic(seg(t, 0, 2.2));
			const sway = Math.sin(idle * 0.45) * 0.03;
			const scene = new Scene(ctx, {
				...rest,
				yaw: restYaw - swing * 0.5 + sway,
				pitch: pitch + swing * 0.22,
			});
			const slabIn = outCubic(seg(t, 0, 0.6));

			for (let r = 0; r < rows; r++) {
				const count = Math.min(perRow, weeks - r * perRow);
				const ry = -r * (7 + rowGap);
				scene.box({
					x: -0.35,
					y: ry - 0.35,
					z: -0.5,
					w: count + 0.7 - GAP,
					d: 7.7 - GAP,
					h: 0.42,
					color: [20, 23, 33],
					alpha: slabIn * 0.92,
					edge: 0.28,
					bias: -3e7,
				});
				for (let k = 0; k < count; k++) {
					const week = r * perRow + k;
					let sum = 0;
					for (let d = 0; d < 7; d++) sum += model.level[week * 7 + d - shift] ?? 0;
					const glow = (sum / 7) * outCubic(seg(t, 0.5 + week * 0.022, 0.8));
					if (glow > 0.02) {
						scene.custom(-2.5e7 + week, () =>
							scene.floorBlob(
								[k + 0.5, ry + 3.5, 0],
								3.4,
								6.5,
								mix(b, a, 0.5),
								glow * 0.12,
								true,
							),
						);
					}
				}
			}

			let bestTop: Vec3 | null = null;
			for (let cell = 0; cell < weeks * 7; cell++) {
				const day = cell - shift;
				if (day < 0 || day >= days.length) continue;
				const week = Math.floor(cell / 7);
				const dow = cell % 7;
				const [kx, ry] = place(week);
				const x = kx;
				const y = ry + (6 - dow);
				const size = 1 - GAP;
				const level = model.level[day] ?? 0;
				const delay = 0.25 + week * 0.022 + dow * 0.025;
				const appear = outCubic(seg(t, delay - 0.2, 0.4));
				if (appear <= 0) continue;
				if (level <= 0) {
					scene.poly(
						[
							[x, y + size, 0],
							[x + size, y + size, 0],
							[x + size, y, 0],
							[x, y, 0],
						],
						css(EMPTY, appear * 0.9),
						scene.groundKey(x + size / 2, y + size / 2),
					);
					continue;
				}
				const p = seg(t, delay, 0.75);
				const rise = Math.max(0.02, outBack(p, 2.2));
				const height = (0.16 + level * (maxH - 0.16)) * rise;
				const flash = 1 - seg(t, delay + 0.25, 0.7);
				const shimmer =
					Math.max(0, Math.sin(idle * 1.4 - week * 0.32 - dow * 0.12)) ** 6 * 0.4;
				const tone = mix(
					mix(b, a, clamp01(level * 1.15)),
					WHITE,
					clamp01(flash * 0.6 + shimmer),
				);
				scene.box({
					x,
					y,
					z: 0,
					w: size,
					d: size,
					h: height,
					color: tone,
					glow: 0.04 + level * 0.16 + flash * 0.4,
					alpha: appear,
					edge: compact ? 0.12 : 0.26,
				});
				if (day === model.best) bestTop = [x + size / 2, y + size / 2, height];
			}

			const labels: (() => void)[] = [];
			model.monthStart.forEach((start, m) => {
				if (start >= days.length) return;
				const mid = start + 14;
				const week = Math.floor((mid + shift) / 7);
				const [kx, ry] = place(week);
				const pos = scene.project([kx + 0.5, ry - 1.5, -0.4]);
				let lit = false;
				for (let d = start; d < start + 31 && d < days.length; d++) {
					if (model.monthOfDay[d] === m && days[d] > 0) lit = true;
				}
				const shown = outCubic(seg(t, 0.3 + week * 0.022, 0.5));
				labels.push(() =>
					text(ctx, font, compact ? names[m].slice(0, 3) : names[m], pos[0], pos[1], {
						size: compact ? 9.5 : 11.5,
						weight: lit ? 600 : 500,
						color: lit ? 'rgba(255,255,255,0.82)' : 'rgba(255,255,255,0.4)',
						baseline: 'middle',
						alpha: shown,
						spacing: 0.4,
					}),
				);
			});

			if (bestTop) {
				const top = bestTop;
				const m = model.monthOfDay[model.best] ?? 0;
				const d = model.best - (model.monthStart[m] ?? 0) + 1;
				const week = Math.floor((model.best + shift) / 7);
				const shown = seg(t, 0.9 + week * 0.022, 0.5);
				if (shown > 0) {
					scene.after(() => scene.halo(top, compact ? 26 : 40, a, 0.5 * shown));
					labels.push(() => {
						const p = scene.project(top);
						const size = compact ? 10.5 : 12;
						const caption = `${names[m]} ${d} · ${formatCount(days[model.best])} solves`;
						ctx.save();
						ctx.font = `700 ${size}px ${font}`;
						const tw = ctx.measureText(caption).width + size * 1.4;
						const th = size * 1.9;
						const lift = (compact ? 22 : 46) + (1 - outBack(shown)) * 10;
						const px = Math.min(w - tw - 2, Math.max(2, p[0] - tw / 2));
						const py = Math.max(1, p[1] - lift - th);
						ctx.globalAlpha = clamp01(shown * 2);
						ctx.strokeStyle = css(a, 0.9);
						ctx.lineWidth = 1.25;
						ctx.beginPath();
						ctx.moveTo(p[0], p[1] - 2);
						ctx.lineTo(p[0], py + th);
						ctx.stroke();
						pill(ctx, px, py, tw, th, 'rgba(10,13,20,0.82)', css(a, 0.9));
						ctx.restore();
						text(ctx, font, caption, px + tw / 2, py + th / 2, {
							size,
							weight: 700,
							color: '#fff',
							baseline: 'middle',
							dy: 0.5,
							alpha: clamp01(shown * 2),
						});
					});
				}
			}

			scene.flush();
			for (const fn of labels) fn();
		},
		[days, model, names, shift, weeks],
	);

	return <VizCanvas draw={draw} label={label} className={className} />;
}

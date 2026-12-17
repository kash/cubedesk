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
	PLASTIC,
	RGB,
	Scene,
	seg,
	text,
	Vec3,
	WHITE,
} from './engine';
import {drawCube} from './puzzles';
import {VizFrame} from './useVizCanvas';
import VizCanvas from './VizCanvas';

interface RhythmClockProps {
	weekdays: number[];
	hours: number[];
	dayLabels?: string[];
	hour12?: boolean;
	className?: string;
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const RADIUS = 3.3;
const NIGHT: RGB = [52, 64, 140];
const DAY: RGB = [255, 238, 190];

function peakIndex(values: number[]): number {
	let best = -1;
	values.forEach((v, i) => {
		if (v > 0 && (best < 0 || v > values[best])) best = i;
	});
	return best;
}

function hourName(hour: number, hour12: boolean): string {
	if (!hour12) return `${String(hour).padStart(2, '0')}:00`;
	const base = hour % 12 === 0 ? 12 : hour % 12;
	return `${base} ${hour < 12 ? 'AM' : 'PM'}`;
}

function callout(
	ctx: CanvasRenderingContext2D,
	font: string,
	value: string,
	x: number,
	y: number,
	size: number,
	color: RGB,
	shown: number,
	width: number,
) {
	if (shown <= 0) return;
	ctx.save();
	ctx.font = `700 ${size}px ${font}`;
	const tw = ctx.measureText(value).width + size * 1.3;
	const th = size * 1.75;
	const px = Math.min(width - tw - 2, Math.max(2, x - tw / 2));
	const py = Math.max(1, y - th - 8 + (1 - outBack(shown)) * 8);
	ctx.globalAlpha = clamp01(shown * 2);
	ctx.shadowColor = css(color, 0.7);
	ctx.shadowBlur = 14;
	pill(ctx, px, py, tw, th, css(color));
	ctx.shadowBlur = 0;
	ctx.beginPath();
	ctx.moveTo(x - 4.5, py + th - 0.5);
	ctx.lineTo(x + 4.5, py + th - 0.5);
	ctx.lineTo(x, py + th + 4.5);
	ctx.closePath();
	ctx.fill();
	ctx.restore();
	text(ctx, font, value, px + tw / 2, py + th / 2, {
		size,
		weight: 700,
		color: '#06080c',
		baseline: 'middle',
		dy: 0.5,
		alpha: clamp01(shown * 2),
	});
}

export default function RhythmClock({
	weekdays,
	hours,
	dayLabels,
	hour12 = true,
	className,
}: RhythmClockProps) {
	const names = dayLabels ?? DAYS;
	const peakHour = useMemo(() => peakIndex(hours), [hours]);
	const peakDay = useMemo(() => peakIndex(weekdays), [weekdays]);
	const label = useMemo(() => {
		const parts: string[] = [];
		if (peakHour >= 0) {
			parts.push(
				`busiest hour ${hourName(peakHour, hour12)} with ${formatCount(hours[peakHour])} solves`,
			);
		}
		if (peakDay >= 0) {
			parts.push(
				`busiest weekday ${names[peakDay]} with ${formatCount(weekdays[peakDay])} solves`,
			);
		}
		return parts.length ? `Practice rhythm: ${parts.join('; ')}` : 'Practice rhythm: no data';
	}, [peakHour, peakDay, hours, weekdays, names, hour12]);

	const draw = useCallback(
		({ctx, w, h, t, idle, a, b, font}: VizFrame) => {
			const compact = w < 520;
			const maxHour = Math.max(1, ...hours);
			const maxDay = Math.max(1, ...weekdays);
			const barMax = 2.3;
			const outer = RADIUS + 1.55;
			const dayPitch = compact ? 1.3 : 1.5;
			const dayFoot = compact ? 1 : 1.1;
			const weekSpan = 6 * dayPitch + dayFoot;
			const weekX = compact ? -weekSpan / 2 : outer + 3.2;
			const weekY = compact ? -outer - 3.4 : -1.4;
			const weekMax = compact ? 1.3 : barMax;
			const restYaw = -0.2;
			const pitch = compact ? 0.5 : 0.54;
			const bounds: Vec3[] = [
				[-outer, -outer, 0],
				[outer, -outer, 0],
				[-outer, outer, 0],
				[outer, outer, 0],
				[-RADIUS, RADIUS, barMax],
				[0, RADIUS, barMax],
				[weekX + weekSpan + 0.3, weekY - 0.6, 0],
				[weekX - 0.3, weekY - 0.6, 0],
				[weekX + weekSpan + 0.3, weekY + dayFoot, weekMax + 0.3],
			];
			const rest = fitCamera(
				{
					yaw: restYaw,
					pitch,
					dist: 40,
					target: compact
						? [0, weekY / 2, 0.6]
						: [(weekX + weekSpan) / 2 - outer / 2, 0, 0.6],
				},
				bounds,
				{
					x: compact ? 34 : 10,
					y: compact ? 24 : 30,
					w: w - (compact ? 68 : 20),
					h: h - (compact ? 40 : 50),
				},
				44,
				0.6,
			);
			const swing = 1 - outCubic(seg(t, 0, 2.1));
			const sway = Math.sin(idle * 0.45) * 0.04;
			const scene = new Scene(ctx, {...rest, yaw: restYaw - swing * 0.9 + sway});
			const labels: (() => void)[] = [];
			const discIn = outCubic(seg(t, 0, 0.6));

			const ring = (r: number, steps = 64): Vec3[] =>
				Array.from({length: steps}, (_, i) => {
					const angle = (i / steps) * Math.PI * 2;
					return [Math.sin(angle) * r, Math.cos(angle) * r, 0] as Vec3;
				});
			scene.poly(ring(outer + 0.25), `rgba(255,255,255,${0.035 * discIn})`, -3e7, {
				stroke: `rgba(255,255,255,${0.12 * discIn})`,
			});
			scene.poly(ring(RADIUS - 0.75), `rgba(6,8,12,${0.5 * discIn})`, -2.9e7, {
				stroke: `rgba(255,255,255,${0.1 * discIn})`,
			});

			for (let hour = 0; hour < 24; hour++) {
				const a0 = (hour / 24) * Math.PI * 2 - Math.PI / 24 + 0.02 + restYaw;
				const a1 = ((hour + 1) / 24) * Math.PI * 2 - Math.PI / 24 - 0.02 + restYaw;
				const r0 = RADIUS + 0.9;
				const r1 = RADIUS + 1.22;
				const sun = clamp01(0.5 + 0.62 * Math.sin(((hour - 6) / 24) * Math.PI * 2));
				const lit = outCubic(seg(t, 0.2 + hour * 0.035, 0.4));
				const mid = (a0 + a1) / 2;
				scene.poly(
					[
						[Math.sin(a0) * r0, Math.cos(a0) * r0, 0],
						[Math.sin(mid) * r0, Math.cos(mid) * r0, 0],
						[Math.sin(a1) * r0, Math.cos(a1) * r0, 0],
						[Math.sin(a1) * r1, Math.cos(a1) * r1, 0],
						[Math.sin(mid) * r1, Math.cos(mid) * r1, 0],
						[Math.sin(a0) * r1, Math.cos(a0) * r1, 0],
					],
					css(mix(NIGHT, DAY, sun), (0.3 + sun * 0.45) * lit),
					-2.8e7 + hour,
				);
			}

			const hourAngle = (hour: number) => (hour / 24) * Math.PI * 2 + restYaw;
			for (let hour = 0; hour < hours.length && hour < 24; hour++) {
				const v = Math.max(0, hours[hour] ?? 0);
				const angle = hourAngle(hour);
				const cx = Math.sin(angle) * RADIUS;
				const cy = Math.cos(angle) * RADIUS;
				const level = v / maxHour;
				const hot = hour === peakHour;
				const t0 = 0.35 + hour * 0.04;
				const rise = seg(t, t0, 0.7);
				if (rise <= 0) continue;
				const height = v > 0 ? Math.max(0.14, level * barMax) * outBack(rise, 2) : 0.07;
				const flash = 1 - seg(t, t0 + 0.2, 0.6);
				const tone = hot ? mix(a, WHITE, 0.2) : mix(b, a, clamp01(level * 1.1));
				scene.box({
					x: cx - 0.33,
					y: cy - 0.5,
					z: 0,
					w: 0.66,
					d: 1,
					h: Math.max(0.03, height),
					rot: -angle,
					color: PLASTIC,
					sticker: v > 0 ? mix(tone, WHITE, flash * 0.5) : mix(PLASTIC, b, 0.22),
					stickerInset: 0.1,
					stickerGlow: v > 0 ? (hot ? 0.7 : 0.15 + level * 0.3) : 0,
					alpha: clamp01(rise * 4),
					edge: 0.14,
				});
				if (hot) {
					const top: Vec3 = [cx, cy, Math.max(0.14, level * barMax)];
					const shown = seg(t, t0 + 0.7, 0.5);
					const pulse = 0.85 + 0.15 * Math.sin(idle * 2);
					scene.custom(-2e7, () =>
						scene.floorBlob([cx, cy, 0], 2.4, 2.4, a, 0.4 * shown * pulse, true),
					);
					scene.after(() =>
						scene.halo(
							[cx, cy, top[2] * 0.6],
							compact ? 34 : 56,
							a,
							0.3 * shown * pulse,
						),
					);
					labels.push(() => {
						const p = scene.project(top);
						callout(
							ctx,
							font,
							hourName(hour, hour12),
							p[0],
							p[1],
							compact ? 11.5 : 13.5,
							a,
							shown,
							w,
						);
					});
				}
			}

			(compact ? [0, 6, 18] : [0, 6, 12, 18]).forEach((hour) => {
				const angle = hourAngle(hour);
				const r = outer + (compact ? 1.15 : 0.95);
				const p = scene.project([Math.sin(angle) * r, Math.cos(angle) * r, 0]);
				const shown = outCubic(seg(t, 0.3 + hour * 0.035, 0.5));
				labels.push(() =>
					text(ctx, font, hourName(hour, hour12), p[0], p[1], {
						size: compact ? 9 : 11,
						weight: 600,
						color: 'rgba(255,255,255,0.6)',
						baseline: 'middle',
						alpha: shown,
						spacing: 0.3,
					}),
				);
			});

			const cubeIn = seg(t, 0.5, 0.8);
			if (cubeIn > 0) {
				drawCube(scene, 3, {
					cx: 0,
					cy: 0,
					z: 0.25 + Math.sin(idle * 1.3) * 0.08 + (1 - outBack(cubeIn)) * 3,
					size: 1.2,
					rot: idle * 0.5 + (1 - outCubic(cubeIn)) * 4,
					twist: 0,
					alpha: clamp01(cubeIn * 3),
					glow: 0.25,
					body: PLASTIC,
				});
			}
			if (peakHour >= 0) {
				const sweep = outCubic(seg(t, 0.4, 1.5));
				const angle = hourAngle(peakHour) * sweep + (1 - sweep) * -1.2;
				const from: Vec3 = [Math.sin(angle) * 1.2, Math.cos(angle) * 1.2, 0.02];
				const to: Vec3 = [
					Math.sin(angle) * (RADIUS - 0.6),
					Math.cos(angle) * (RADIUS - 0.6),
					0.02,
				];
				scene.custom(-2.7e7, () => {
					const p = scene.project(from);
					const q = scene.project(to);
					const g = ctx.createLinearGradient(p[0], p[1], q[0], q[1]);
					g.addColorStop(0, css(a, 0));
					g.addColorStop(1, css(a, 0.9 * discIn));
					ctx.save();
					ctx.lineCap = 'round';
					ctx.strokeStyle = g;
					ctx.lineWidth = compact ? 2 : 3;
					ctx.shadowColor = css(a, 0.8);
					ctx.shadowBlur = 8;
					ctx.beginPath();
					ctx.moveTo(p[0], p[1]);
					ctx.lineTo(q[0], q[1]);
					ctx.stroke();
					ctx.restore();
				});
			}

			scene.box({
				x: weekX - 0.4,
				y: weekY - 0.4,
				z: -0.14,
				w: weekSpan + 0.8,
				d: dayFoot + 0.8,
				h: 0.14,
				color: [26, 30, 42],
				alpha: discIn * 0.9,
				edge: 0.3,
				bias: -2e7,
			});
			for (let day = 0; day < 7; day++) {
				const v = Math.max(0, weekdays[day] ?? 0);
				const level = v / maxDay;
				const hot = day === peakDay;
				const x = weekX + day * dayPitch;
				const t0 = 1 + day * 0.08;
				const rise = seg(t, t0, 0.7);
				const full = v > 0 ? Math.max(0.14, level * weekMax) : 0.07;
				const tone = hot ? mix(a, WHITE, 0.2) : mix(b, a, clamp01(level * 0.7));
				if (rise > 0) {
					scene.box({
						x,
						y: weekY,
						z: 0,
						w: dayFoot,
						d: dayFoot,
						h: Math.max(0.03, v > 0 ? full * outBack(rise, 1.6) : full),
						color: PLASTIC,
						sticker: v > 0 ? tone : mix(PLASTIC, b, 0.22),
						stickerInset: 0.09,
						stickerGlow: hot ? 0.7 : 0.12,
						alpha: clamp01(rise * 4) * (hot || v === 0 ? 1 : 0.92),
						edge: 0.14,
					});
				}
				const base = scene.project([x + dayFoot / 2, weekY - 0.4, -0.14]);
				const shown = outCubic(seg(t, 0.8 + day * 0.06, 0.5));
				labels.push(() =>
					text(
						ctx,
						font,
						compact ? (names[day] ?? '').slice(0, 1) : (names[day] ?? ''),
						base[0],
						base[1] + 5,
						{
							size: compact ? 9.5 : 11.5,
							weight: hot ? 700 : 500,
							color: hot ? css(a) : 'rgba(255,255,255,0.62)',
							baseline: 'top',
							alpha: shown,
						},
					),
				);
				if (hot) {
					const top: Vec3 = [x + dayFoot / 2, weekY + dayFoot / 2, full];
					const pop = seg(t, t0 + 0.7, 0.5);
					scene.custom(-1.9e7, () =>
						scene.floorBlob([top[0], top[1], 0], 2, 2, a, 0.35 * pop, true),
					);
					labels.push(() => {
						const p = scene.project(top);
						callout(
							ctx,
							font,
							names[day] ?? '',
							p[0],
							p[1],
							compact ? 11.5 : 13.5,
							a,
							pop,
							w,
						);
					});
				}
			}

			scene.flush();
			for (const fn of labels) fn();
		},
		[hours, weekdays, peakHour, peakDay, names, hour12],
	);

	return <VizCanvas draw={draw} label={label} className={className} />;
}

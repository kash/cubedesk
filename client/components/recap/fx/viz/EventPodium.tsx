import React, {useCallback, useMemo} from 'react';
import {
	clamp01,
	css,
	fitCamera,
	fitLines,
	formatCount,
	inOutCubic,
	mix,
	outBack,
	outBounce,
	outCubic,
	PLASTIC,
	Scene,
	seg,
	text,
	Vec3,
	WHITE,
} from './engine';
import {drawCube, drawPyraminx, puzzleFor} from './puzzles';
import {VizFrame} from './useVizCanvas';
import VizCanvas from './VizCanvas';

interface EventPodiumItem {
	name: string;
	count: number;
}

interface EventPodiumProps {
	items: EventPodiumItem[];
	className?: string;
}

const FOOT = 1.7;
const PUZZLE = 1.2;
const MAX_H = 2.5;

export default function EventPodium({items, className}: EventPodiumProps) {
	const list = useMemo(() => items.slice(0, 5), [items]);
	const max = useMemo(() => Math.max(1, ...list.map((i) => i.count)), [list]);
	const label = useMemo(
		() =>
			list.length
				? `Most practiced events: ${list.map((i) => `${i.name} ${formatCount(i.count)} solves`).join(', ')}`
				: 'Most practiced events: none',
		[list],
	);

	const draw = useCallback(
		({ctx, w, h, t, idle, a, b, font}: VizFrame) => {
			const n = list.length;
			if (!n) return;
			const compact = w < 520;
			const pitchX = compact ? 2.45 : 3.5;
			const maxH = compact ? 2 : MAX_H;
			const span = (n - 1) * pitchX + FOOT;
			const textH = compact ? 46 : 42;
			const restYaw = -0.34;
			const pitch = 0.42;
			const bounds: Vec3[] = [
				[-0.5, -0.4, 0],
				[span + 0.5, -0.4, 0],
				[-0.5, FOOT + 0.4, 0],
				[span + 0.5, FOOT + 0.4, 0],
				[0, FOOT, maxH + PUZZLE * 1.25],
				[span, FOOT, maxH + PUZZLE * 1.25],
				[span, 0, maxH + PUZZLE * 1.25],
			];
			const rest = fitCamera(
				{yaw: restYaw, pitch, dist: 34, target: [span / 2, FOOT / 2, 1.4]},
				bounds,
				{x: 8, y: 6, w: w - 16, h: h - textH - 10},
				64,
				1,
			);
			const swing = 1 - outCubic(seg(t, 0, 2));
			const sway = Math.sin(idle * 0.5) * 0.04;
			const scene = new Scene(ctx, {...rest, yaw: restYaw - swing * 0.7 + sway});
			const labels: (() => void)[] = [];

			scene.box({
				x: -0.45,
				y: -0.35,
				z: -0.16,
				w: span + 0.9,
				d: FOOT + 0.7,
				h: 0.16,
				color: [26, 30, 42],
				alpha: outCubic(seg(t, 0, 0.5)) * 0.9,
				edge: 0.3,
				bias: -2e7,
			});

			list.forEach((item, i) => {
				const x = i * pitchX;
				const share = clamp01(item.count / max);
				const t0 = 0.25 + i * 0.14;
				const rise = seg(t, t0, 0.8);
				const height = Math.max(0.12, share * maxH) * Math.max(0.001, outBack(rise, 1.4));
				const tone = mix(a, b, n > 1 ? i / (n - 1) : 0);
				const first = i === 0;
				if (first) {
					const g = outCubic(seg(t, t0 + 0.4, 0.8)) * (0.85 + 0.15 * Math.sin(idle * 2));
					scene.custom(-1.5e7, () =>
						scene.floorBlob([x + FOOT / 2, FOOT / 2, 0], 3.4, 3.4, a, 0.32 * g, true),
					);
				}
				scene.box({
					x,
					y: 0,
					z: 0,
					w: FOOT,
					d: FOOT,
					h: height,
					color: mix(PLASTIC, tone, 0.2),
					sticker: tone,
					stickerInset: 0.07,
					stickerGlow: first ? 0.35 : 0.08,
					alpha: clamp01(rise * 4),
					edge: 0.18,
				});

				const dropT = seg(t, t0 + 0.55, 0.8);
				if (dropT > 0) {
					const drop = (1 - outBounce(dropT)) * 4;
					const spinIn = (1 - outCubic(dropT)) * 3.2;
					const rot = spinIn + idle * 0.32 + i * 0.5;
					const cycle = (idle + 1.5) % 4.6;
					const twist = first ? (inOutCubic(seg(cycle, 2.6, 0.8)) * Math.PI) / 2 : 0;
					const kind = puzzleFor(item.name);
					const options = {
						cx: x + FOOT / 2,
						cy: FOOT / 2,
						z: height + 0.02 + drop,
						size: PUZZLE,
						rot,
						twist,
						alpha: clamp01(dropT * 5),
						glow: 0.25,
						body: PLASTIC,
					};
					if (kind.type === 'pyraminx') drawPyraminx(scene, options);
					else drawCube(scene, kind.n, options);
				}

				const front = scene.project([x + FOOT / 2, -0.35, -0.16]);
				const shown = outCubic(seg(t, t0 + 0.2, 0.5));
				const maxWidth =
					Math.abs(scene.project([pitchX, 0, 0])[0] - scene.project([0, 0, 0])[0]) - 2;
				labels.push(() => {
					const base = compact ? 11 : 14;
					const fit = fitLines(ctx, font, item.name, maxWidth, base, 700);
					fit.lines.forEach((line, k) =>
						text(ctx, font, line, front[0], front[1] + 8 + k * (fit.size + 1), {
							size: fit.size,
							weight: 700,
							color: '#fff',
							baseline: 'top',
							alpha: shown,
							maxWidth,
						}),
					);
					text(
						ctx,
						font,
						formatCount(item.count * outCubic(seg(t, t0 + 0.2, 1.1))),
						front[0],
						front[1] + 8 + fit.lines.length * (fit.size + 1) + 3,
						{
							size: compact ? 10.5 : 12.5,
							weight: 600,
							color: css(mix(tone, WHITE, 0.25)),
							baseline: 'top',
							alpha: shown,
						},
					);
				});
				if (rise > 0.6 && share * maxH > 0.7) {
					const mid = scene.project([x + FOOT / 2, 0, height / 2]);
					labels.push(() =>
						text(ctx, font, String(i + 1), mid[0], mid[1], {
							size: compact ? 15 : 22,
							weight: 800,
							color: 'rgba(6,8,12,0.62)',
							baseline: 'middle',
							alpha: seg(rise, 0.6, 0.4),
						}),
					);
				}
			});

			scene.flush();
			for (const fn of labels) fn();
		},
		[list, max],
	);

	return <VizCanvas draw={draw} label={label} className={className} />;
}

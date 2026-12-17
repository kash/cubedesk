import React, {useCallback, useMemo} from 'react';
import {
	clamp01,
	fitCamera,
	fitLines,
	mix,
	outBounce,
	outCubic,
	PLASTIC,
	Scene,
	seg,
	text,
	Vec3,
} from './engine';
import {VizFrame} from './useVizCanvas';
import VizCanvas from './VizCanvas';

interface StatCubesItem {
	label: string;
	value: string;
}

interface StatCubesProps {
	items: StatCubesItem[];
	className?: string;
}

const W = 3.3;
const D = 1.3;
const H = 1.75;

export default function StatCubes({items, className}: StatCubesProps) {
	const list = useMemo(() => items.slice(0, 4), [items]);
	const label = useMemo(
		() => list.map((i) => `${i.label}: ${i.value}`).join(', ') || 'No stats',
		[list],
	);

	const draw = useCallback(
		({ctx, w, h, t, idle, a, b, font}: VizFrame) => {
			const n = list.length;
			if (!n) return;
			const compact = w < 520;
			const cols = compact ? Math.min(2, n) : n;
			const rows = Math.ceil(n / cols);
			const pitchX = W + 0.75;
			const pitchY = D + 5.4;
			const spanX = (cols - 1) * pitchX + W;
			const spanY = (rows - 1) * pitchY + D;
			const restYaw = -0.22;
			const pitch = 0.5;
			const bounds: Vec3[] = [
				[-0.3, -1.3, 0],
				[spanX + 0.3, -1.3, 0],
				[-0.3, spanY, H],
				[spanX + 0.3, spanY, H],
				[spanX + 0.3, 0, H],
			];
			const rest = fitCamera(
				{yaw: restYaw, pitch, dist: 36, target: [spanX / 2, spanY / 2, H / 2]},
				bounds,
				{x: 8, y: 8, w: w - 16, h: h - 16},
				compact ? 40 : 46,
				0.5,
			);
			const swing = 1 - outCubic(seg(t, 0, 1.8));
			const sway = Math.sin(idle * 0.5) * 0.04;
			const scene = new Scene(ctx, {...rest, yaw: restYaw - swing * 0.6 + sway});
			const labels: (() => void)[] = [];

			list.forEach((item, i) => {
				const col = i % cols;
				const row = Math.floor(i / cols);
				const x = col * pitchX;
				const y = (rows - 1 - row) * pitchY;
				const tone = mix(a, b, n > 1 ? i / (n - 1) : 0);
				const t0 = 0.2 + i * 0.14;
				const p = seg(t, t0, 0.8);
				if (p <= 0) return;
				const drop = (1 - outBounce(p)) * 4.5;
				const bob = Math.sin(idle * 1.2 + i * 1.3) * 0.06;
				const z = 0.12 + drop + bob;
				scene.custom(-1e7, () =>
					scene.floorBlob(
						[x + W / 2, y + D / 2, 0],
						W * 0.85,
						D * 1.9,
						tone,
						0.2 * outCubic(p),
						true,
					),
				);
				scene.box({
					x,
					y,
					z,
					w: W,
					d: D,
					h: H,
					color: mix(PLASTIC, tone, 0.12),
					sticker: tone,
					stickerInset: 0.07,
					stickerGlow: 0.22,
					rot: (1 - outCubic(p)) * 1.4,
					alpha: clamp01(p * 4),
					edge: 0.2,
				});
				const settled = seg(t, t0 + 0.5, 0.4);
				const face = scene.project([x + W / 2, y, z + H * 0.5]);
				const floor = scene.project([x + W / 2, y - 0.55, 0]);
				const faceWidth =
					Math.abs(scene.project([x + W, y, z])[0] - scene.project([x, y, z])[0]) * 0.8;
				labels.push(() => {
					const base = compact ? 19 : 25;
					const fit = fitLines(ctx, font, item.value, faceWidth, base, 800);
					fit.lines.slice(0, 1).forEach((line) =>
						text(ctx, font, line, face[0], face[1], {
							size: fit.size,
							weight: 800,
							color: 'rgba(6,8,12,0.88)',
							baseline: 'middle',
							alpha: settled,
							maxWidth: faceWidth,
						}),
					);
					text(ctx, font, item.label, floor[0], floor[1], {
						size: compact ? 11 : 12.5,
						weight: 600,
						color: 'rgba(255,255,255,0.78)',
						baseline: 'top',
						dy: 4,
						alpha: settled,
						maxWidth: faceWidth * 1.35,
					});
				});
			});

			scene.flush();
			for (const fn of labels) fn();
		},
		[list],
	);

	return <VizCanvas draw={draw} label={label} className={className} />;
}

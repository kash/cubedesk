import type {createCubeScene} from '@/components/common/cube/scene';
import CubeCanvas from '@/components/common/cube/CubeCanvas';
import Loading from '@/components/common/Loading';
import ScrambleVisual from '@/components/modules/scramble/ScrambleVisual';
import {Replay} from '@/components/solve-info/replay/replay';
import {Button} from '@/components/ui/button';
import {cn} from '@/util/cn';
import {SMART_PUZZLES} from '@/util/smart-cube/puzzle';
import {ArrowsLeftRight, Cube} from 'phosphor-react';
import React, {memo, useEffect, useRef, useState} from 'react';

export default memo(function ReplayCube({
	replay,
	cursor,
	compact,
}: {
	replay: Replay;
	cursor: number;
	compact?: boolean;
}) {
	const canvas = useRef<HTMLCanvasElement>(null);
	const [motion] = useState(() =>
		typeof window === 'undefined'
			? null
			: window.matchMedia('(prefers-reduced-motion: reduce)'),
	);
	const [scene, setScene] = useState<ReturnType<typeof createCubeScene>>();
	const [rotated, setRotated] = useState(false);
	const {moves, turns, event} = replay;
	const {size} = SMART_PUZZLES[event];
	const position = moves.length - turns.length + cursor;

	useEffect(() => {
		let cancelled = false;
		let model: ReturnType<typeof createCubeScene>;
		import('@/components/common/cube/scene')
			.then(({createCubeScene}) => {
				if (cancelled || !canvas.current) return;
				model = createCubeScene(canvas.current, moves, size);
				model?.cube.rotation.set(0.49, -0.68, 0);
				setRotated(false);
				setScene(model);
			})
			.catch(() => {
				if (!cancelled) setScene(null);
			});
		return () => {
			cancelled = true;
			model?.dispose();
		};
	}, [moves, size]);

	useEffect(() => {
		scene?.draw(motion?.matches ? Math.floor(position) : position);
	}, [scene, position, motion]);

	if (scene === null) {
		return (
			<div className="mx-auto w-full max-w-60 py-4">
				<ScrambleVisual
					eventType={event}
					scramble={moves.slice(0, position).join(' ')}
					compact
				/>
			</div>
		);
	}

	return (
		<div className="relative flex flex-col items-center">
			{!scene && (
				<div className="absolute inset-0 grid place-items-center">
					<Loading />
				</div>
			)}
			<CubeCanvas
				ref={canvas}
				aria-label={`${size}×${size} cube at turn ${Math.floor(cursor)}`}
				className={cn(
					'aspect-square max-w-full cursor-grab touch-none active:cursor-grabbing',
					{
						'size-56 @2xl:size-64': !compact,
						'w-48 scale-[1.13] lg:w-[calc(246px-8*var(--trim))]': compact,
					},
				)}
				title="Drag to rotate"
				onRotate={(dx, dy) => {
					if (scene) setRotated(scene.rotate(dx, dy));
				}}
			/>
			{!compact && (
				<span className="text-text/60 flex items-center gap-1.5 text-xs">
					<ArrowsLeftRight aria-hidden /> Drag to rotate
				</span>
			)}
			{rotated && (
				<Button
					size="icon-sm"
					variant="ghost"
					className="absolute top-0 right-0"
					aria-label="Reset view"
					title="Reset view"
					onClick={() => {
						scene?.resetView();
						setRotated(false);
					}}
				>
					<Cube />
				</Button>
			)}
		</div>
	);
});

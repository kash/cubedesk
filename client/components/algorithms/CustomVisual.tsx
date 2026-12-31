import PllArrows from '@/components/algorithms/PllArrows';
import {PllArrow} from '@/components/algorithms/util/pll';
import {Button} from '@/components/ui/button';
import {cn} from '@/util/cn';
import {getEventTypeInfoById} from '@/util/cubes/util';
import {clsx} from 'clsx';
import CSS from 'csstype';
import React, {ReactNode} from 'react';

const DEFAULT_COLOR = '#3F464F';
const GRID_GAP_MULTIPLIER = 0.15;
const THREE_D_SIDE_MULTIPLIER = 0.78;

interface Props {
	cubeletSize: number;
	colors: string | string[];
	eventType: string;
	rotate?: number;
	threeD?: boolean;
	arrows?: PllArrow[];
	onSelect?: (index: number) => void;
}

export default function CustomVisual(props: Props) {
	const {threeD, cubeletSize, onSelect} = props;
	const colors = typeof props.colors === 'string' ? props.colors.split(',') : props.colors;
	const edgeSize = cubeletSize / 2;

	const eventType = getEventTypeInfoById(props.eventType);
	const cubeSize = eventType?.size ?? 0;

	function get2DCubelets() {
		const cubelets: ReactNode[] = [];
		const cubeWidth = cubeSize + 2;
		let sub = 0;
		for (let i = 0; i < cubeWidth; i += 1) {
			for (let k = 0; k < cubeWidth; k += 1) {
				const index = i * cubeWidth + k;
				const kEmpty = k === 0 || k === cubeWidth - 1;
				const empty = (i === 0 && kEmpty) || (i === cubeWidth - 1 && kEmpty);

				if (empty) {
					sub += 1;
				}

				const off = index - sub;
				let color = colors[off];
				if (color === '#000000') {
					color = 'rgb(var(--primary-color))';
				}

				let tag = (
					<span
						key={`cubeNumber-${index}`}
						className={clsx('table h-full w-full rounded', empty && '!opacity-0')}
						style={{backgroundColor: color || DEFAULT_COLOR}}
					/>
				);

				if (onSelect) {
					tag = (
						<Button
							variant="ghost"
							aria-label={`Paint cube sticker ${off + 1}`}
							type="button"
							disabled={empty}
							onClick={() => onSelect(off)}
							key={`cubeNumber-${index}`}
							className={cn(
								'h-auto p-0 font-normal whitespace-normal hover:bg-transparent',
								clsx(
									'table h-full w-full rounded hover:opacity-80 disabled:!opacity-0',
									empty && '!opacity-0',
								),
							)}
							style={{backgroundColor: color || DEFAULT_COLOR}}
						/>
					);
				}

				cubelets.push(tag);
			}
		}

		return cubelets;
	}

	function get3DCubelets() {
		const output: ReactNode[] = [];
		const faceTransforms = [
			'translate(13%, -50%) skew(0, 29deg) rotateY(46deg)',
			'translate(-50%, calc((100% + 13%) * -1)) rotateX(57deg) rotate(45deg)',
			'translate(-13%, -50%) skew(0, -29deg) rotateY(-46deg)',
		];

		let sub = 0;
		for (let j = 0; j < 3; j += 1) {
			const cubelets: ReactNode[] = [];
			for (let i = 0; i < cubeSize; i += 1) {
				for (let k = 0; k < cubeSize; k += 1) {
					const off = sub;

					let color: string | null = colors[off];
					if (color === '#000000') {
						color = null;
					}
					let tag = (
						<span
							key={`cubeNumber-${off}`}
							className="table h-full w-full rounded"
							style={{backgroundColor: color || DEFAULT_COLOR}}
						/>
					);

					if (onSelect) {
						tag = (
							<Button
								variant="ghost"
								aria-label={`Paint cube sticker ${off + 1}`}
								type="button"
								onClick={() => onSelect(off)}
								key={`cubeNumber-${off}`}
								className="table h-auto h-full w-full rounded p-0 font-normal whitespace-normal hover:bg-transparent hover:opacity-80 disabled:!opacity-0"
								style={{backgroundColor: color || DEFAULT_COLOR}}
							/>
						);
					}

					cubelets.push(tag);

					sub += 1;
				}
			}

			const cz = `${cubeletSize * (j === 1 ? 1 : THREE_D_SIDE_MULTIPLIER)}`;
			output.push(
				<div
					className={clsx(
						'!m-0 grid',
						j === 0 && 'absolute top-0 right-0',
						j === 1 && 'absolute top-0 left-0',
						j === 2 && 'absolute top-0 left-0',
					)}
					key={`cube-side-${j}`}
					style={{
						gridTemplateColumns: `repeat(${cubeSize}, ${cubeletSize}px)`,
						gridTemplateRows: `repeat(${cubeSize}, ${cz}px)`,
						gridGap: `${Math.max(1, cubeletSize * GRID_GAP_MULTIPLIER)}px`,
						transform: faceTransforms[j],
					}}
				>
					{cubelets}
				</div>,
			);
		}

		return output;
	}

	// Non-NxN puzzles have no size, so there is no cube to draw
	if (!cubeSize) {
		return null;
	}

	const gap = Math.max(1, cubeletSize * GRID_GAP_MULTIPLIER);

	let body;
	if (threeD) {
		body = <div className="relative z-[100] h-px w-px">{get3DCubelets()}</div>;
	} else {
		body = (
			<div
				className="relative z-[100] grid"
				style={{
					gridTemplateColumns: `${edgeSize}px repeat(${cubeSize}, ${cubeletSize}px) ${edgeSize}px`,
					gridTemplateRows: `${edgeSize}px repeat(${cubeSize}, ${cubeletSize}px) ${edgeSize}px`,
					gridGap: `${gap}px`,
				}}
			>
				{get2DCubelets()}
				{props.arrows && (
					<PllArrows
						arrows={props.arrows}
						cubeSize={cubeSize}
						edgeSize={edgeSize}
						cellSize={cubeletSize}
						gap={gap}
					/>
				)}
			</div>
		);
	}

	const style: CSS.Properties = {};
	if (props.rotate) {
		style.transform = `rotate(${props.rotate}deg)`;
	}
	return (
		<div style={style} className={clsx(threeD && 'flex items-center justify-center pt-[50px]')}>
			{body}
		</div>
	);
}

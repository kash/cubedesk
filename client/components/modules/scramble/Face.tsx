import {COLOR_MAP} from '@/components/modules/scramble/ScrambleVisual';
import React from 'react';

interface Props {
	size?: number;
	data?: string[];
	width: string;
}

export default function Face({size, data, width}: Props) {
	if (!size || !data || size ** 2 !== data.length) {
		return <div className="grid h-full max-h-full w-full max-w-full gap-[3px]" />;
	}

	return (
		<div
			className="grid max-h-full max-w-full gap-[3px]"
			style={{gridTemplateColumns: `repeat(${size}, 1fr)`, width, height: width}}
		>
			{data.map((color, i) => (
				<span
					className="bg-module box-border h-full w-full rounded-sm !transition-none"
					key={i}
					style={{backgroundColor: COLOR_MAP[color]}}
				/>
			))}
		</div>
	);
}

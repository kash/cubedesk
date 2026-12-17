import {cn} from '@/util/cn';
import React, {CSSProperties, HTMLAttributes} from 'react';

export interface RevealProps extends HTMLAttributes<HTMLDivElement> {
	index?: number;
}

export default function Reveal({index = 0, className, style, ...rest}: RevealProps) {
	return (
		<div
			{...rest}
			className={cn('recap-fx-reveal', className)}
			style={{...style, '--i': index} as CSSProperties}
		/>
	);
}

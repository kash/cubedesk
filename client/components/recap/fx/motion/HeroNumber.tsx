import HeroGlyphs from '@/components/recap/fx/motion/HeroGlyphs';
import React from 'react';

export interface HeroNumberProps {
	value: number;
	format?: (value: number) => string;
	suffix?: string;
	delay?: number;
	className?: string;
}

function group(value: number) {
	return value.toLocaleString('en-US');
}

export default function HeroNumber({
	value,
	format = group,
	suffix,
	delay,
	className,
}: HeroNumberProps) {
	return <HeroGlyphs text={format(value)} suffix={suffix} delay={delay} className={className} />;
}

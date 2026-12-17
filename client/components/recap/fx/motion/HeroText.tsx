import HeroGlyphs from '@/components/recap/fx/motion/HeroGlyphs';
import React from 'react';

export interface HeroTextProps {
	text: string;
	delay?: number;
	className?: string;
}

export default function HeroText({text, delay, className}: HeroTextProps) {
	return <HeroGlyphs text={text} delay={delay} className={className} />;
}

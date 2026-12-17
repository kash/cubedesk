import {cn} from '@/util/cn';
import React, {CSSProperties} from 'react';

const NOTATION = ['R', 'U', 'F', 'L', 'D', 'B'];
const DIGIT = /[0-9]/;
const ROLLS = /[0-9A-Za-z]/;

export interface HeroGlyphsProps {
	text: string;
	suffix?: string;
	delay?: number;
	className?: string;
}

function sides(char: string, index: number) {
	if (DIGIT.test(char)) {
		const digit = Number(char);
		return [1, 2, 3].map((step) => String((digit + step * (3 + (index % 3) * 2)) % 10));
	}
	const code = char.charCodeAt(0);
	const lower = char === char.toLowerCase();
	return [1, 2, 3].map((step) => {
		const move = NOTATION[(code + index + step * 2) % NOTATION.length];
		return lower ? move.toLowerCase() : move;
	});
}

function Word({text, offset}: {text: string; offset: number}) {
	return (
		<span className="recap-fx-hero-word">
			{Array.from(text).map((char, position) => {
				const index = offset + position;
				const style = {'--i': index} as CSSProperties;
				if (!ROLLS.test(char)) {
					return (
						<span key={position} className="recap-fx-hero-mark" style={style}>
							{char}
						</span>
					);
				}
				return (
					<span
						key={position}
						className="recap-fx-hero-cell"
						data-letter={DIGIT.test(char) ? undefined : ''}
						style={style}
					>
						<span className="recap-fx-hero-prism">
							<span className="recap-fx-hero-face">{char}</span>
							{sides(char, index).map((side, face) => (
								<span
									key={face}
									className="recap-fx-hero-face"
									data-face={face + 1}
								>
									{side}
								</span>
							))}
						</span>
					</span>
				);
			})}
		</span>
	);
}

export default function HeroGlyphs({text, suffix, delay = 0, className}: HeroGlyphsProps) {
	const words = text.split(' ');
	const count = text.length + (suffix?.length ?? 0);
	const offsets = words.map((_, index) => words.slice(0, index).join('').length);
	return (
		<span
			key={`${text}|${suffix ?? ''}`}
			className={cn('recap-fx-hero', className)}
			role="img"
			aria-label={`${text}${suffix ?? ''}`}
			style={
				{
					'--recap-fx-delay': `${delay}ms`,
					'--recap-fx-step': `${Math.round(Math.min(80, Math.max(34, 380 / count)))}ms`,
				} as CSSProperties
			}
		>
			<span className="recap-fx-hero-line" aria-hidden="true">
				{words.map((word, index) => (
					<React.Fragment key={index}>
						{index > 0 && ' '}
						<Word text={word} offset={offsets[index]} />
					</React.Fragment>
				))}
				{suffix && (
					<span className="recap-fx-hero-suffix">
						<Word text={suffix.trim()} offset={text.replace(/ /g, '').length} />
					</span>
				)}
			</span>
		</span>
	);
}

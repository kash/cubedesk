import {LogoBrandmark} from '@/components/common/Logo';
import {cn} from '@/util/cn';
import React from 'react';
import './cube.css';

export default function WelcomeCube({solved, size}: {solved?: boolean; size?: number}) {
	const layers = size ?? 3;
	function face(side: string, rows = layers) {
		return (
			<div
				className={`welcome-face welcome-${side}`}
				style={{gridTemplateColumns: `repeat(${layers}, 1fr)`}}
			>
				{Array.from({length: layers * rows}, (_, i) => (
					<div key={i}>
						{!size && side === 'top' && i === 4 && <LogoBrandmark dark />}
					</div>
				))}
			</div>
		);
	}

	return (
		<div aria-hidden className={cn('welcome-cube', {'is-mini': !!size, 'is-solved': solved})}>
			<div className="welcome-cube-body">
				{size ? (
					<>
						{face('top')}
						{face('front')}
						{face('right')}
					</>
				) : (
					<>
						<div className="welcome-cap">
							{face('top')}
							{face('front', 1)}
							{face('right', 1)}
						</div>
						<div className="welcome-base">
							<div className="welcome-seam" />
							{face('front', 2)}
							{face('right', 2)}
						</div>
					</>
				)}
			</div>
		</div>
	);
}

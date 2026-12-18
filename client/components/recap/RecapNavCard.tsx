import './recap-nav.css';
import {useRecapEntry} from '@/components/recap/useRecapEntry';
import {RootState} from '@/reducers/reducers';
import {cn} from '@/util/cn';
import {ArrowRight} from 'phosphor-react';
import React from 'react';
import {useSelector} from 'react-redux';

const LAYERS = ['top', 'middle', 'bottom'];
const FACES = ['front', 'right', 'back', 'left', 'up', 'down'];

function MiniCube() {
	return (
		<span className="recap-mini" aria-hidden="true">
			<span className="recap-mini-cube">
				{LAYERS.map((layer) => (
					<span key={layer} className={`recap-mini-layer recap-mini-${layer}`}>
						{FACES.map((face) => (
							<i key={face} className={`recap-mini-face recap-mini-${face}`} />
						))}
					</span>
				))}
			</span>
		</span>
	);
}

export default function RecapNavCard({collapsed}: {collapsed: boolean}) {
	const {year, openRecap, dialog} = useRecapEntry();
	const timerRunning = useSelector((state: RootState) => !!state.timer?.timeStartedAt);

	if (!year) {
		return null;
	}

	return (
		<>
			<button
				type="button"
				className={cn('recap-nav', {
					'recap-nav-collapsed': collapsed,
					'recap-nav-paused': timerRunning,
				})}
				aria-label={`Open your ${year} recap`}
				title={collapsed ? `Your ${year} recap` : undefined}
				onClick={openRecap}
			>
				<MiniCube />
				{!collapsed && (
					<>
						<span className="recap-nav-text">
							<strong>{year} recap</strong>
							<span>Your year in cubing</span>
						</span>
						<ArrowRight className="recap-nav-arrow" weight="bold" aria-hidden="true" />
					</>
				)}
			</button>
			{dialog}
		</>
	);
}

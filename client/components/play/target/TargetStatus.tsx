import {PlayerStatus} from '@/client/shared/match/types';
import {GameContext} from '@/components/play/game/Game';
import {Button} from '@/components/ui/button';
import {useMe} from '@/util/hooks/useMe';
import {clsx} from 'clsx';
import React, {useContext} from 'react';

export default function TargetStatus() {
	const {retrySolve, solves, getPlayerStatusInfo, timeIndex} = useContext(GameContext);
	const me = useMe();
	const playerStatus = getPlayerStatusInfo(me.id, timeIndex, solves);
	const lost = playerStatus.status === PlayerStatus.Lost;

	return (
		<div className="relative box-border flex h-full flex-col items-center p-[15px]">
			<div className="flex flex-col items-center">
				<h3 className="text-text mt-2.5 text-[1.1rem] font-semibold opacity-80">
					{playerStatus.statusPrompt}
				</h3>
				<h2
					className={clsx('text-text mt-[5px] text-[4.5rem] font-bold', {
						'text-error': lost,
					})}
				>
					{playerStatus.statusBody}
				</h2>
				{playerStatus.statusSubHeader ? (
					<p className="text-text text-[0.9rem] opacity-70">
						{playerStatus.statusSubHeader}
					</p>
				) : null}
				{lost && (
					<>
						<div className="absolute top-0 left-0">
							<Button variant="secondary" onClick={retrySolve}>
								Retry failed solve
							</Button>
						</div>
						<span className="bg-error mt-2.5 rounded-[15px] px-3.5 py-1 text-[0.9rem] font-medium text-white">
							You completed {solves.length} solve{solves.length === 1 ? '' : 's'}
						</span>
					</>
				)}
			</div>
		</div>
	);
}

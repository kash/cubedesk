import DrillSessionEdit from '@/components/algorithms/DrillSessionEdit';
import {cleanAlgorithm} from '@/components/algorithms/util/clean';
import {invertAlgorithm} from '@/components/algorithms/util/invert';
import AlgoModule from '@/components/modules/algo-module/AlgoModule';
import {TimerModuleType} from '@/components/timer/@types/enums';
import Timer from '@/components/timer/Timer';
import {Button} from '@/components/ui/button';
import {DialogClose} from '@/components/ui/dialog';
import {AlgorithmWithProgress} from '@/db/algorithms/init';
import {fetchAlgorithmById} from '@/db/algorithms/query';
import {isF2L} from '@/shared/algorithms/f2l';
import {getAlgorithmCasePath} from '@/shared/algorithms/sets';
import {generateUUID} from '@/shared/code';
import {useMe} from '@/util/hooks/useMe';
import {useSettings} from '@/util/hooks/useSettings';
import {CaretLeft, X} from 'phosphor-react';
import React, {useState} from 'react';
import {useHistory} from 'react-router-dom';
import seedrandom from 'seedrandom';

interface Props {
	selection: AlgorithmWithProgress | AlgorithmWithProgress[];
}

export default function DrillTimer({selection}: Props) {
	const me = useMe();
	const smartTimer = useSettings('timer_type') === 'smart';
	const history = useHistory<{fromOverview?: boolean}>();
	const [sessionId] = useState(generateUUID);
	const single = !Array.isArray(selection);
	const eventType = single ? selection.event_type : selection[0].event_type;

	function getAlgorithm(index: number) {
		if (single) return selection;
		const random = seedrandom(sessionId + index);
		const algo = selection[Math.floor(random() * selection.length)];
		return fetchAlgorithmById(algo.id) ?? algo;
	}

	function getScramble(index: number) {
		const record = getAlgorithm(index);
		const algo = cleanAlgorithm(record);
		if (smartTimer && isF2L(algo) && !record.overrides?.scrambles) {
			const setup = invertAlgorithm(algo.solution ?? '');
			if (setup) return setup;
		}
		const scrambles = algo.scrambles
			?.split('\n')
			.map((line) => line.trim())
			.filter(Boolean);
		if (scrambles?.length) return scrambles[Math.floor(Math.random() * scrambles.length)];
		return invertAlgorithm(algo.solution ?? '') ?? '';
	}

	const exitButton = single ? (
		<Button
			variant="secondary"
			aria-label="Back to case overview"
			onClick={() => {
				if (history.location.state?.fromOverview) history.goBack();
				else history.replace(getAlgorithmCasePath(selection));
			}}
		>
			<CaretLeft aria-hidden />
			<span className="max-w-[35vw] truncate">
				{selection.overrides?.name ?? selection.name}
			</span>
		</Button>
	) : (
		<DialogClose asChild>
			<Button variant="ghost" size="icon" aria-label="Close drill">
				<X aria-hidden />
			</Button>
		</DialogClose>
	);

	return (
		<Timer
			demoMode={!me}
			ignorePbEvents
			inDialog
			headerOptions={{
				hideEventType: true,
				hideNewSession: true,
				hideSessionSelector: true,
				hideTimerType: true,
				customHeadersRight: <DrillSessionEdit getAlgorithm={getAlgorithm} />,
				exitButton,
			}}
			timerCustomFooterModules={[
				{moduleType: TimerModuleType.HISTORY, hideAllOptions: true},
				{moduleType: TimerModuleType.STATS, hideAllOptions: true},
				{
					customBody: ({sessionSolveCount}) => ({
						module: <AlgoModule algoExt={getAlgorithm(sessionSolveCount)} />,
					}),
					hideAllOptions: true,
				},
			]}
			scrambleLocked
			hideScrambleActions
			eventType={eventType}
			solvesFilter={
				single
					? {event_type: eventType, trainer_name: selection.id}
					: {event_type: eventType, training_session_id: sessionId}
			}
			solvesSaveOverride={({sessionSolveCount}) => ({
				training_session_id: sessionId,
				trainer_name: getAlgorithm(sessionSolveCount).id,
			})}
			customScrambleFunc={({sessionSolveCount}) => getScramble(sessionSolveCount)}
		/>
	);
}

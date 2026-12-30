import Empty from '@/components/common/Empty';
import Scramble from '@/components/modules/scramble/ScrambleVisual';
import {useModuleSolveActions} from '@/components/modules/solve-source';
import DeleteSolveDialog from '@/components/solve-info/DeleteSolveDialog';
import SolveInfoDialog from '@/components/solve-info/SolveInfoDialog';
import {Button} from '@/components/ui/button';
import {FilterSolvesOptions} from '@/db/solves/query';
import {Solve} from '@/types/solve';
import {cn} from '@/util/cn';
import {getEventTypeInfoById} from '@/util/cubes/util';
import {useSolveDb} from '@/util/hooks/useSolveDb';
import {getTimeString} from '@/util/time';
import {Info} from 'phosphor-react';
import React from 'react';

interface Props {
	filterOptions: FilterSolvesOptions;
}

function LastSolve(props: Props) {
	const {temporary, deletion, getLastSolve, toggleDnf, togglePlusTwo} = useModuleSolveActions(
		props.filterOptions,
	);
	const [selectedSolve, setSelectedSolve] = React.useState<Solve | null>(null);

	useSolveDb();
	const lastSolve = getLastSolve();

	if (!lastSolve) {
		return <Empty text="No solves yet" centered />;
	}

	const dnf = lastSolve.dnf;
	const plusTwo = lastSolve.plus_two;
	const eventType = lastSolve.event_type;
	const scramble = lastSolve.scramble;

	const time = getTimeString(lastSolve.time);
	const eventTypeName = getEventTypeInfoById(eventType)?.name ?? eventType;

	const timeClasses = [
		'text-[2.3rem]',
		'font-bold',
		dnf ? 'text-error' : plusTwo ? 'text-warning' : 'text-text',
	];

	return (
		<>
			<>
				<div className="relative flex h-full justify-center">
					<div className="box-border flex w-full flex-row items-start justify-between">
						<div className="mb-[15px]">
							<h5 className="text-text text-[0.9rem] font-medium opacity-70">
								Last Solve
							</h5>
							<h4 className={timeClasses.join(' ')}>{time}</h4>
							<h6 className="text-text text-base font-medium opacity-70">
								{eventTypeName}
							</h6>
						</div>
						<div>
							<Scramble
								frontFace
								width="70px"
								scramble={scramble}
								eventType={eventType}
							/>
						</div>
					</div>

					<div className="absolute bottom-0 left-0 flex w-full flex-row items-center justify-between">
						<div className="flex flex-row gap-[5px]">
							<Button
								variant="secondary"
								onClick={() => setSelectedSolve(lastSolve)}
								size="icon-sm"
								aria-label="View solve details"
							>
								<Info weight="bold" />
							</Button>
							<Button
								variant="secondary"
								aria-pressed={plusTwo}
								className={cn({'text-warning': plusTwo})}
								onClick={() => togglePlusTwo(lastSolve)}
								size="sm"
							>
								{'+2'}
							</Button>
							<Button
								variant="secondary"
								aria-pressed={dnf}
								className={cn({'text-error': dnf})}
								onClick={() => toggleDnf(lastSolve)}
								size="sm"
							>
								{'DNF'}
							</Button>
						</div>
						<div className="flex flex-row gap-[5px]">
							<Button
								variant="destructive"
								title="Delete solve"
								onClick={() => deletion.requestDelete(lastSolve)}
								size="sm"
							>
								{'Delete'}
							</Button>
						</div>
					</div>
				</div>
				<SolveInfoDialog
					solve={selectedSolve}
					localOnly={!!temporary}
					onOpenChange={(open) => {
						if (!open) setSelectedSolve(null);
					}}
				/>
			</>
			<DeleteSolveDialog {...deletion.dialogProps} />
		</>
	);
}

export default LastSolve;

import HistoryDialog from '@/components/modules/history/HistoryDialog';
import {
	getStatsBlockDescription,
	getStatsBlockValueFromFilter,
	getStatsBlockValueFromSolves,
} from '@/components/modules/quick-stats/util';
import {TemporarySolvesContext} from '@/components/modules/solve-source';
import SolveInfoDialog from '@/components/solve-info/SolveInfoDialog';
import {Dialog, DialogContent, DialogTitle} from '@/components/ui/dialog';
import {FilterSolvesOptions} from '@/db/solves/query';
import {Solve} from '@/types/solve';
import {StatsModuleBlock} from '@/types/stats-module';
import {useSettings} from '@/util/hooks/useSettings';
import {useSolveDb} from '@/util/hooks/useSolveDb';
import {useColor} from '@/util/hooks/useTheme';
import {getTimeString} from '@/util/time';
import CSS from 'csstype';
import React, {ReactNode, useContext} from 'react';

interface Props {
	filterOptions?: FilterSolvesOptions;
	statOptions: StatsModuleBlock;
	rowSpan: number;
	colSpan: number;
	interactive?: boolean;
}

export default React.memo(QuickStatsBlock);

function QuickStatsBlock(props: Props) {
	const [historyOpen, setHistoryOpen] = React.useState(false);
	const [selectedSolve, setSelectedSolve] = React.useState<Solve | null>(null);
	const temporary = useContext(TemporarySolvesContext);

	const {filterOptions, statOptions, interactive = true} = props;
	const ValueElement = interactive ? 'button' : 'span';

	const sessionId = useSettings('session_id');
	useSolveDb();

	const statsBlockSolvesFilter = temporary
		? getStatsBlockValueFromSolves(statOptions, temporary.solves)
		: getStatsBlockValueFromFilter(statOptions, filterOptions, sessionId);
	const statsBlockDescription = getStatsBlockDescription(statOptions, filterOptions);
	const solveCount = statsBlockSolvesFilter?.solves?.length;
	if (historyOpen && !solveCount) setHistoryOpen(false);

	const blockClasses = [
		'grid',
		'grid-rows-[max-content_1fr]',
		'bg-tmo-module/5',
		'rounded-md',
		'w-full',
		'h-full',
		'p-1.5',
	];

	const buttonClasses = [
		'relative',
		'border-b-2',
		'border-solid',
		'border-transparent',
		'-translate-y-1/2',
		'top-[45%]',
		'p-0',
		'p-y-1',
		'font-bold',
		'table',
		'text-left',
		'text-text',
	];

	const buttonStyle: CSS.Properties = {
		fontSize: 'clamp(12px, min(33.333333cqh, 22.222222cqw), 70px)',
		lineHeight: 0.9,
	};
	const colorHex = useColor(statOptions.colorName, 'button_color');
	if (colorHex) {
		buttonStyle.color = colorHex.hex;
	}

	if (statsBlockSolvesFilter?.solve || solveCount) {
		buttonClasses.push('hover:border-current');
	}

	const statValue = getTimeString(statsBlockSolvesFilter?.time ?? 0);

	function openSolve(e) {
		const singleSolve = statsBlockSolvesFilter?.solve;

		if (solveCount && solveCount > 1) {
			setHistoryOpen(true);
		} else if (solveCount && singleSolve) {
			setSelectedSolve(singleSolve);
		} else {
			e.preventDefault();
		}
	}

	return (
		<>
			<div className="relative h-full w-full">
				{/* The grid sizes the outer block; containment only applies to its contents. */}
				<div className="[container-type:size] absolute inset-0">
					<div className={blockClasses.join(' ')}>
						<div className="flex flex-row">
							<StatDescription statOptions={statOptions} />
						</div>
						<div className="relative flex h-full w-full items-start justify-center">
							<ValueElement
								onClick={interactive ? openSolve : undefined}
								className={buttonClasses.join(' ')}
								style={buttonStyle}
							>
								{statValue}
							</ValueElement>
						</div>
					</div>
				</div>
			</div>
			<Dialog open={historyOpen} onOpenChange={setHistoryOpen}>
				{historyOpen && statsBlockSolvesFilter?.solves?.length ? (
					<DialogContent>
						<DialogTitle className="sr-only">Solve history</DialogTitle>
						<HistoryDialog
							time={statsBlockSolvesFilter.time}
							solves={statsBlockSolvesFilter.solves}
							preserveOrder={!!temporary}
							description={statsBlockDescription}
						/>
					</DialogContent>
				) : null}
			</Dialog>
			<SolveInfoDialog
				solve={selectedSolve}
				localOnly={!!temporary}
				onOpenChange={(open) => {
					if (!open) setSelectedSolve(null);
				}}
			/>
		</>
	);
}

interface DescProps {
	statOptions: StatsModuleBlock;
}

function StatDescription(props: DescProps) {
	const {statOptions} = props;

	if (!statOptions) {
		return null;
	}

	const {statType, averageCount, sortBy, session} = statOptions;

	const text: ReactNode[] = [];
	if (session) {
		text.push('ses.');
	}

	if (statType === 'average') {
		if (averageCount) {
			text.push('ao' + String(averageCount));
		} else {
			text.push('avg');
		}
	}

	if (sortBy === 'best') {
		text.push('pb');
	} else if (sortBy === 'worst') {
		text.push('worst');
	}

	return <span className="text-text/70 px-0.5 text-[0.8rem]">{text.join(' ')}</span>;
}

import AddCustom from '@/components/algorithms/add-custom/AddCustom';
import {CUSTOM_ALGORITHM_TYPE} from '@/components/algorithms/algorithm-data';
import AlgorithmCaseVisual, {getCubeletSize} from '@/components/algorithms/AlgorithmCaseVisual';
import AlgorithmLearned from '@/components/algorithms/AlgorithmLearned';
import AlgorithmLoadState from '@/components/algorithms/AlgorithmLoadState';
import {useAlgorithmCatalog} from '@/components/algorithms/useAlgorithmCatalog';
import {countLearningStates} from '@/components/algorithms/util/groups';
import {compareAlgorithms} from '@/components/algorithms/util/sort';
import PageTitle from '@/components/common/PageTitle';
import AuthDialog from '@/components/login/AuthDialog';
import {Button} from '@/components/ui/button';
import {Dialog, DialogContent} from '@/components/ui/dialog';
import {AlgorithmWithProgress} from '@/db/algorithms/init';
import {AlgorithmSet, getAlgorithmSetDescription, getAlgorithmSets} from '@/shared/algorithms/sets';
import {getEventTypeName} from '@/util/cubes/util';
import {useMe} from '@/util/hooks/useMe';
import {getBasicPlural} from '@/util/strings/plural';
import {LockSimple, Plus} from 'phosphor-react';
import React, {useState} from 'react';
import {Link} from 'react-router-dom';

const COVER_SIZE = 76;
const GRID_CLASS = 'grid gap-4 sm:grid-cols-2 xl:grid-cols-3';
const CARD_CLASS =
	'bg-module border-tmo-module/15 hover:border-text/30 focus-visible:outline-primary flex items-center gap-5 rounded-xl border p-5 text-left shadow-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2';

interface SetCardProps {
	set: AlgorithmSet;
	algos: AlgorithmWithProgress[];
	name: string;
	description?: string;
}

function SetCard({set, algos, name, description}: SetCardProps) {
	const cover = [...algos].sort(compareAlgorithms)[0];

	return (
		<Link to={set.path} className={CARD_CLASS} onClick={() => window.scrollTo(0, 0)}>
			<span className="flex size-20 shrink-0 items-center justify-center">
				<AlgorithmCaseVisual
					algo={cover}
					cubeletSize={getCubeletSize(set.eventType, COVER_SIZE)}
					isometricSize={COVER_SIZE}
				/>
			</span>
			<span className="flex min-w-0 flex-1 flex-col">
				<span className="flex items-baseline justify-between gap-3">
					<h3 className="text-xl font-semibold">{name}</h3>
					<span className="text-text/50 shrink-0 text-xs">
						{getBasicPlural(set.count, 'case')}
					</span>
				</span>
				{description && <span className="text-text/60 mt-1 text-sm">{description}</span>}
				<AlgorithmLearned className="mt-3" {...countLearningStates(algos)} showPercent />
			</span>
		</Link>
	);
}

function CreateCard(props: React.ComponentProps<'button'> & {locked?: boolean}) {
	const {locked, ...buttonProps} = props;

	return (
		<button
			type="button"
			{...buttonProps}
			className="border-tmo-module/25 text-text/70 hover:border-text/40 hover:text-text focus-visible:outline-primary flex min-h-28 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed p-5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
		>
			{locked ? <LockSimple aria-hidden /> : <Plus aria-hidden />}
			Create custom case
		</button>
	);
}

export default function AlgorithmsHome() {
	const me = useMe();
	const {db, error, retry} = useAlgorithmCatalog();
	const [addCustomOpen, setAddCustomOpen] = useState(false);

	const title = (
		<PageTitle
			pageName="Algorithms"
			description="Pick an algorithm set to learn its cases and drill them with the timer."
			actions={
				me ? (
					<Button onClick={() => setAddCustomOpen(true)} size="lg">
						Create Custom
						<Plus />
					</Button>
				) : undefined
			}
		/>
	);

	if (!db) {
		return (
			<div>
				{title}
				<AlgorithmLoadState error={error} onRetry={retry} />
			</div>
		);
	}

	const algos = db.all();
	const algosBySet = new Map<string, AlgorithmWithProgress[]>();
	for (const algo of algos) {
		const key = `${algo.event_type}/${algo.algo_type}`;
		algosBySet.set(key, [...(algosBySet.get(key) ?? []), algo]);
	}
	const getSetAlgos = (set: AlgorithmSet) => algosBySet.get(`${set.eventType}/${set.algoType}`)!;

	const sets = getAlgorithmSets(algos);
	const customSets = sets.filter((set) => set.algoType === CUSTOM_ALGORITHM_TYPE);
	const catalogSets = sets.filter((set) => set.algoType !== CUSTOM_ALGORITHM_TYPE);
	const eventTypes = [...new Set(catalogSets.map((set) => set.eventType))];

	return (
		<>
			{title}
			<div className="flex flex-col gap-10">
				{eventTypes.map((eventType) => (
					<section key={eventType} aria-labelledby={`algorithm-event-${eventType}`}>
						<h2 id={`algorithm-event-${eventType}`} className="mb-4 text-lg font-semibold">
							{getEventTypeName(eventType) ?? eventType}
						</h2>
						<div className={GRID_CLASS}>
							{catalogSets
								.filter((set) => set.eventType === eventType)
								.map((set) => (
									<SetCard
										key={set.path}
										set={set}
										algos={getSetAlgos(set)}
										name={set.algoType}
										description={getAlgorithmSetDescription(
											set.eventType,
											set.algoType,
										)}
									/>
								))}
						</div>
					</section>
				))}
				<section aria-labelledby="algorithm-custom">
					<h2 id="algorithm-custom" className="mb-4 text-lg font-semibold">
						Custom
					</h2>
					<div className={GRID_CLASS}>
						{customSets.map((set) => (
							<SetCard
								key={set.path}
								set={set}
								algos={getSetAlgos(set)}
								name={`${getEventTypeName(set.eventType) ?? set.eventType} Custom`}
								description="Cases you added yourself"
							/>
						))}
						{me ? (
							<CreateCard onClick={() => setAddCustomOpen(true)} />
						) : (
							<AuthDialog view="signup">
								<CreateCard locked title="Sign up to create custom cases" />
							</AuthDialog>
						)}
					</div>
				</section>
			</div>
			<Dialog open={addCustomOpen} onOpenChange={setAddCustomOpen}>
				{addCustomOpen && (
					<DialogContent>
						<AddCustom onComplete={() => setAddCustomOpen(false)} />
					</DialogContent>
				)}
			</Dialog>
		</>
	);
}

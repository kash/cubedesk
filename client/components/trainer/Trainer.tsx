import Empty from '@/components/common/Empty';
import ActionMenu from '@/components/common/inputs/ActionMenu';
import SelectField from '@/components/common/inputs/SelectField';
import AlgoModule from '@/components/modules/algo-module/AlgoModule';
import {TimerModuleType} from '@/components/timer/@types/enums';
import Timer, {ITimerContext} from '@/components/timer/Timer';
import AddCustom from '@/components/trainer/add-custom/AddCustom';
import {ITrainerContext, TrainerContext, TrainerView} from '@/components/trainer/trainer-context';
import {CUSTOM_TRAINER_ALGO_TYPE, getTrainerName} from '@/components/trainer/trainer-data';
import TrainerGroupSection from '@/components/trainer/TrainerGroupSection';
import TrainerLoadState from '@/components/trainer/TrainerLoadState';
import TrainerProgress from '@/components/trainer/TrainerProgress';
import TrainerSessionEdit from '@/components/trainer/TrainerSessionEdit';
import {useTrainerCatalog} from '@/components/trainer/useTrainerCatalog';
import {
	filterTrainerGroups,
	groupTrainerAlgorithms,
	matchesTrainerSearch,
} from '@/components/trainer/util/groups';
import {compareTrainerAlgorithms} from '@/components/trainer/util/sort';
import {Button} from '@/components/ui/button';
import {Dialog, DialogClose, DialogContent, DialogTitle} from '@/components/ui/dialog';
import {Input} from '@/components/ui/input';
import {ToggleGroup, ToggleGroupItem} from '@/components/ui/toggle-group';
import {fetchTrainerSolveCounts} from '@/db/solves/query';
import {TrainerAlgorithmExtended} from '@/db/trainer/init';
import {fetchTrainerAlgorithmById} from '@/db/trainer/query';
import {generateUUID} from '@/shared/code';
import {
	TRAINER_LEARNING_STATE_LABELS,
	TRAINER_LEARNING_STATES,
	TrainerLearningStateValue,
} from '@/shared/trainer/progress';
import {
	getTrainerPath,
	getTrainerSetDescription,
	getTrainerSets,
	TRAINER_PATH,
} from '@/shared/trainer/sets';
import {Solve} from '@/types/solve';
import {useMe} from '@/util/hooks/useMe';
import {useSolveDb} from '@/util/hooks/useSolveDb';
import {useToggle} from '@/util/hooks/useToggle';
import {getBasicPlural} from '@/util/strings/plural';
import {CaretLeft, List, Plus, SquaresFour, Star, X} from 'phosphor-react';
import React, {useCallback, useEffect, useState} from 'react';
import {Link, useHistory, useLocation, useParams} from 'react-router-dom';
import seedrandom from 'seedrandom';

type LearningStateFilter = TrainerLearningStateValue | 'all';

const DEFAULT_ALGO_EVENT_TYPE = '333';
const DEFAULT_ALGO_TYPE = 'OLL';
const VIEW_STORAGE_KEY = 'trainer_view';
const SEARCH_MIN_CASES = 12;

function getSavedView(): TrainerView {
	try {
		return localStorage.getItem(VIEW_STORAGE_KEY) === 'list' ? 'list' : 'grid';
	} catch {
		return 'grid';
	}
}

function scrollToGroup(anchor: string) {
	document.getElementById(anchor)?.scrollIntoView({behavior: 'smooth', block: 'start'});
}

export default function Trainer() {
	const me = useMe();
	const [timerDialog, setTimerDialog] = useState<React.ComponentProps<typeof Timer> | null>(null);
	const [addCustomOpen, setAddCustomOpen] = useState(false);

	const history = useHistory();
	const {hash, search: query} = useLocation();
	const caseId = new URLSearchParams(query).get('case');
	const {eventType = DEFAULT_ALGO_EVENT_TYPE, algoType = DEFAULT_ALGO_TYPE} = useParams<{
		eventType: string;
		algoType: string;
	}>();

	const {db, ssr, error, retry} = useTrainerCatalog();
	const [favsOnly, toggleFavsOnly] = useToggle(false);
	const [stateFilter, setStateFilter] = useState<LearningStateFilter>('all');
	const [search, setSearch] = useState('');
	const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
	const [view, setView] = useState<TrainerView>(() => (ssr ? 'grid' : getSavedView()));

	useSolveDb();

	useEffect(() => {
		if (ssr) setView(getSavedView());
	}, [ssr]);

	useEffect(() => {
		setSearch('');
		setCollapsed({});
	}, [eventType, algoType]);

	const ready = !!db;
	useEffect(() => {
		if (!ready || !hash) return;
		document.getElementById(hash.slice(1))?.scrollIntoView();
	}, [ready, hash, eventType, algoType]);

	const demoMode = !me;
	const startSession = useCallback(
		(algos: TrainerAlgorithmExtended[], singleCase: boolean) => {
			const sessionId = generateUUID();
			const solvesFilter: Partial<Solve> = singleCase
				? {event_type: eventType, trainer_name: algos[0]?.id}
				: {event_type: eventType, training_session_id: sessionId};
			// Keep this session's selection stable as favorites and names are edited.
			// Resolve each ID again so the editor, module, and scrambles use fresh data.
			const algorithmIds = algos.map((algorithm) => algorithm.id);
			if (!algorithmIds.length) return;

			function getCurrentTrainerAlgo(index: number) {
				const random = seedrandom(sessionId + index);
				const randomIndex = Math.floor(random() * algorithmIds.length);
				return fetchTrainerAlgorithmById(algorithmIds[randomIndex])!;
			}

			function getCustomScramble(index: number) {
				const currentAlgo = getCurrentTrainerAlgo(index);
				const scrambles = (
					currentAlgo.overrides?.scrambles ??
					currentAlgo.scrambles ??
					''
				).split('\n');
				return scrambles[Math.floor(Math.random() * scrambles.length)];
			}

			const solvesOverride = (context: ITimerContext): Partial<Solve> => ({
				training_session_id: sessionId,
				trainer_name: getCurrentTrainerAlgo(context.sessionSolveCount).id,
			});

			setTimerDialog({
				demoMode,
				ignorePbEvents: true,
				inDialog: true,
				headerOptions: {
					hideEventType: true,
					hideNewSession: true,
					hideSessionSelector: true,
					hideTimerType: true,
					customHeadersRight: (
						<>
							<TrainerSessionEdit getAlgorithm={getCurrentTrainerAlgo} />
							<DialogClose asChild>
								<Button variant="ghost" size="icon" aria-label="Close trainer">
									<X aria-hidden="true" />
								</Button>
							</DialogClose>
						</>
					),
				},
				timerCustomFooterModules: [
					{
						moduleType: TimerModuleType.HISTORY,
						hideAllOptions: true,
					},
					{
						moduleType: TimerModuleType.STATS,
						hideAllOptions: true,
					},
					{
						customBody: (context) => {
							const ag = getCurrentTrainerAlgo(context.sessionSolveCount);
							return {
								module: <AlgoModule algoExt={ag} />,
							};
						},
						hideAllOptions: true,
					},
				],
				scrambleLocked: true,
				hideScrambleActions: true,
				eventType: eventType,
				solvesFilter: solvesFilter,
				solvesSaveOverride: solvesOverride,
				customScrambleFunc: (context) => getCustomScramble(context.sessionSolveCount),
			});
		},
		[eventType, demoMode],
	);

	useEffect(() => {
		if (!db || !caseId || timerDialog) return;
		const algo = fetchTrainerAlgorithmById(caseId);
		if (algo?.event_type === eventType && algo.algo_type === algoType) {
			startSession([algo], true);
		}
	}, [db, caseId, timerDialog, eventType, algoType, startSession]);

	function trainCase(algo: TrainerAlgorithmExtended) {
		startSession([algo], true);
	}

	function trainCases(algos: TrainerAlgorithmExtended[]) {
		startSession(algos, false);
	}

	const isCustom = algoType === CUSTOM_TRAINER_ALGO_TYPE;
	const title = getTrainerName(eventType, algoType);
	const backLink = (
		<Link
			to={TRAINER_PATH}
			className="text-text/60 hover:text-text focus-visible:outline-primary -ml-1 inline-flex items-center gap-1 rounded-sm text-sm focus-visible:outline-2 focus-visible:outline-offset-2"
		>
			<CaretLeft aria-hidden className="size-3.5" />
			Trainer
		</Link>
	);

	if (!db) {
		return (
			<div>
				<div className="mb-6">{backLink}</div>
				<TrainerLoadState error={error} onRetry={retry} />
			</div>
		);
	}

	const setAlgos = db
		.find({event_type: eventType, algo_type: algoType})
		.sort(compareTrainerAlgorithms);
	const filtering = favsOnly || stateFilter !== 'all' || !!search.trim();
	const setGroups = groupTrainerAlgorithms(setAlgos);
	const groups = filtering
		? filterTrainerGroups(
				setGroups,
				(algo) =>
					(!favsOnly || !!algo.favorite) &&
					(stateFilter === 'all' || algo.learning_state === stateFilter) &&
					matchesTrainerSearch(algo, search),
			)
		: setGroups;
	const visible = groups.flatMap((group) => group.algos);
	const groupTotals = new Map(setGroups.map((group) => [group.name, group.algos.length]));
	const showGroupHeaders = setGroups.length > 1 || !!setGroups[0]?.name;
	const favorites = visible.filter((algo) => algo.favorite);
	const learning = visible.filter((algo) => algo.learning_state === 'learning');
	const otherSets = me
		? []
		: getTrainerSets(db.all()).filter(
				(set) => set.eventType !== eventType || set.algoType !== algoType,
			);
	const description = getTrainerSetDescription(eventType, algoType);

	const context: ITrainerContext = {
		view,
		solveCounts: fetchTrainerSolveCounts(eventType),
		trainCase,
		trainCases,
	};

	function selectView(value: string) {
		if (value !== 'grid' && value !== 'list') return;
		setView(value);
		try {
			localStorage.setItem(VIEW_STORAGE_KEY, value);
		} catch {
			return;
		}
	}

	function selectStateFilter(value: string) {
		if (value === 'all' || (TRAINER_LEARNING_STATES as readonly string[]).includes(value)) {
			setStateFilter(value as LearningStateFilter);
		}
	}

	function jumpToGroup(event: React.MouseEvent, groupName: string, anchor: string) {
		event.preventDefault();
		setCollapsed((current) => ({...current, [groupName]: false}));
		window.history.replaceState(window.history.state, '', `#${anchor}`);
		requestAnimationFrame(() => scrollToGroup(anchor));
	}

	return (
		<>
			<TrainerContext.Provider value={context}>
				<div className="flex h-full min-h-0 flex-col">
					<header className="mb-8">
						{backLink}
						<div className="mt-2 flex flex-wrap items-center justify-between gap-4">
							<div>
								<h1 className="font-sans text-3xl font-medium tracking-tight">
									{title}
									<span className="sr-only"> Trainer</span>
								</h1>
								<p className="text-text/60 mt-2 text-base">
									{[
										description,
										getBasicPlural(setAlgos.length, 'case'),
										showGroupHeaders &&
											getBasicPlural(setGroups.length, 'group'),
									]
										.filter(Boolean)
										.join(' · ')}
								</p>
							</div>
							<div className="flex flex-wrap items-center gap-4">
								<TrainerProgress algos={setAlgos} />
								{me && isCustom && (
									<Button onClick={() => setAddCustomOpen(true)} size="lg">
										Create Custom
										<Plus />
									</Button>
								)}
							</div>
						</div>
						<div className="mt-6 flex flex-wrap items-center justify-between gap-2.5">
							<div className="flex flex-wrap items-center gap-2.5">
								{setAlgos.length > SEARCH_MIN_CASES && (
									<Input
										type="search"
										className="w-44"
										placeholder="Search cases"
										aria-label="Search cases"
										value={search}
										onChange={(event) => setSearch(event.target.value)}
									/>
								)}
								<SelectField
									label="Learning state"
									value={stateFilter}
									onValueChange={selectStateFilter}
									options={[
										{value: 'all', text: 'All cases'},
										...(['learning', 'learned', 'not_started'] as const).map(
											(value) => ({
												value,
												text: TRAINER_LEARNING_STATE_LABELS[value],
											}),
										),
									]}
								/>
								<Button
									variant={favsOnly ? 'default' : 'secondary'}
									onClick={() => toggleFavsOnly()}
									size="icon"
									aria-label="Show favorites only"
									aria-pressed={favsOnly}
								>
									<Star />
								</Button>
								<ActionMenu
									text="Drill"
									openLeft
									triggerProps={{
										variant: 'default',
									}}
									options={[
										{
											text: 'Drill All',
											disabled: !visible.length,
											onClick: () => trainCases(visible),
										},
										{
											text: 'Drill Favorites',
											disabled: !favorites.length,
											onClick: () => trainCases(favorites),
										},
										{
											text: 'Drill Learning',
											disabled: !learning.length,
											onClick: () => trainCases(learning),
										},
									]}
								/>
							</div>
							<ToggleGroup
								type="single"
								variant="outline"
								value={view}
								onValueChange={selectView}
								aria-label="Trainer layout"
							>
								<ToggleGroupItem value="grid" aria-label="Grid view">
									<SquaresFour />
								</ToggleGroupItem>
								<ToggleGroupItem value="list" aria-label="List view">
									<List />
								</ToggleGroupItem>
							</ToggleGroup>
						</div>
						{showGroupHeaders && groups.length > 1 && (
							<nav
								aria-label="Groups"
								className="mt-4 flex w-0 min-w-full [scrollbar-width:thin] gap-2 overflow-x-auto pb-1"
							>
								{groups.map((group) => (
									<a
										key={group.name}
										href={`#${group.anchor}`}
										onClick={(event) =>
											jumpToGroup(event, group.name, group.anchor)
										}
										className="border-tmo-module/15 text-text/75 hover:border-text/30 hover:text-text focus-visible:outline-primary shrink-0 rounded-full border px-3 py-1 text-sm whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
									>
										{group.name}
										<span className="text-text/45 ml-1.5 tabular-nums">
											{group.algos.length}
										</span>
									</a>
								))}
							</nav>
						)}
					</header>
					{visible.length ? (
						<div className="flex flex-col gap-10">
							{groups.map((group) => (
								<TrainerGroupSection
									key={group.name}
									group={group}
									totalCount={groupTotals.get(group.name) ?? group.algos.length}
									showHeader={showGroupHeaders}
									filtering={filtering}
									collapsed={!!collapsed[group.name]}
									onToggle={() =>
										setCollapsed((current) => ({
											...current,
											[group.name]: !current[group.name],
										}))
									}
								/>
							))}
						</div>
					) : (
						<div className="flex min-h-0 flex-1 items-center">
							<Empty
								text={
									filtering
										? 'No cases match these filters'
										: isCustom
											? 'No custom trainers yet'
											: 'No algorithms available in this set'
								}
							/>
						</div>
					)}
					{otherSets.length > 0 && (
						<nav
							aria-label="Other trainers"
							className="border-tmo-module/10 mt-8 border-t pt-5"
						>
							<p className="text-text/70 mb-5 text-sm">
								{title} has {getBasicPlural(setAlgos.length, 'case')}. Select a case
								to practice it with the timer, or star several and choose Drill
								Favorites.
							</p>
							<h2 className="text-base font-medium">More trainers</h2>
							<div className="mt-2 flex flex-wrap gap-x-5 gap-y-2">
								{otherSets.map((set) => (
									<Link
										key={set.path}
										to={set.path}
										className="text-text/65 hover:text-text py-1 text-sm hover:underline"
										onClick={() => window.scrollTo(0, 0)}
									>
										{getTrainerName(set.eventType, set.algoType)}
									</Link>
								))}
							</div>
						</nav>
					)}
				</div>
			</TrainerContext.Provider>
			<Dialog
				open={timerDialog !== null}
				onOpenChange={(open) => {
					if (!open) {
						setTimerDialog(null);
						if (caseId) history.replace(getTrainerPath(eventType, algoType));
					}
				}}
			>
				{timerDialog && (
					<DialogContent fullSize noPadding hideCloseButton className="border-0">
						<DialogTitle className="sr-only">Timer</DialogTitle>
						<Timer {...timerDialog} />
					</DialogContent>
				)}
			</Dialog>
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

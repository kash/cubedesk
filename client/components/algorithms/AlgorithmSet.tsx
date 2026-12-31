import AddCustom from '@/components/algorithms/add-custom/AddCustom';
import {AlgorithmContext, AlgorithmView, IAlgorithmContext} from '@/components/algorithms/algorithm-context';
import {CUSTOM_ALGORITHM_TYPE, getAlgorithmSetName} from '@/components/algorithms/algorithm-data';
import AlgorithmGroupSection from '@/components/algorithms/AlgorithmGroupSection';
import AlgorithmLoadState from '@/components/algorithms/AlgorithmLoadState';
import AlgorithmProgress from '@/components/algorithms/AlgorithmProgress';
import DrillSessionEdit from '@/components/algorithms/DrillSessionEdit';
import {useAlgorithmCatalog} from '@/components/algorithms/useAlgorithmCatalog';
import {
	filterAlgorithmGroups,
	groupAlgorithms,
	matchesAlgorithmSearch,
} from '@/components/algorithms/util/groups';
import {compareAlgorithms} from '@/components/algorithms/util/sort';
import Empty from '@/components/common/Empty';
import ActionMenu from '@/components/common/inputs/ActionMenu';
import SelectField from '@/components/common/inputs/SelectField';
import AlgoModule from '@/components/modules/algo-module/AlgoModule';
import {TimerModuleType} from '@/components/timer/@types/enums';
import Timer, {ITimerContext} from '@/components/timer/Timer';
import {Button} from '@/components/ui/button';
import {Dialog, DialogClose, DialogContent, DialogTitle} from '@/components/ui/dialog';
import {Input} from '@/components/ui/input';
import {ToggleGroup, ToggleGroupItem} from '@/components/ui/toggle-group';
import {AlgorithmWithProgress} from '@/db/algorithms/init';
import {fetchAlgorithmById} from '@/db/algorithms/query';
import {fetchDrillSolveCounts} from '@/db/solves/query';
import {
	ALGORITHM_LEARNING_STATE_LABELS,
	ALGORITHM_LEARNING_STATES,
	AlgorithmLearningStateValue,
} from '@/shared/algorithms/progress';
import {
	ALGORITHMS_PATH,
	getAlgorithmPath,
	getAlgorithmSetDescription,
	getAlgorithmSets,
} from '@/shared/algorithms/sets';
import {generateUUID} from '@/shared/code';
import {Solve} from '@/types/solve';
import {useMe} from '@/util/hooks/useMe';
import {useSolveDb} from '@/util/hooks/useSolveDb';
import {useToggle} from '@/util/hooks/useToggle';
import {getBasicPlural} from '@/util/strings/plural';
import {CaretLeft, List, Plus, SquaresFour, Star, X} from 'phosphor-react';
import React, {useCallback, useEffect, useState} from 'react';
import {Link, useHistory, useLocation, useParams} from 'react-router-dom';
import seedrandom from 'seedrandom';

type LearningStateFilter = AlgorithmLearningStateValue | 'all';

const DEFAULT_ALGO_EVENT_TYPE = '333';
const DEFAULT_ALGO_TYPE = 'OLL';
const VIEW_STORAGE_KEY = 'trainer_view';
const SEARCH_MIN_CASES = 12;

function getSavedView(): AlgorithmView {
	try {
		return localStorage.getItem(VIEW_STORAGE_KEY) === 'list' ? 'list' : 'grid';
	} catch {
		return 'grid';
	}
}

function scrollToGroup(anchor: string) {
	document.getElementById(anchor)?.scrollIntoView({behavior: 'smooth', block: 'start'});
}

export default function AlgorithmSet() {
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

	const {db, ssr, error, retry} = useAlgorithmCatalog();
	const [favsOnly, toggleFavsOnly] = useToggle(false);
	const [stateFilter, setStateFilter] = useState<LearningStateFilter>('all');
	const [search, setSearch] = useState('');
	const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
	const [view, setView] = useState<AlgorithmView>(() => (ssr ? 'grid' : getSavedView()));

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
		(algos: AlgorithmWithProgress[], singleCase: boolean) => {
			const sessionId = generateUUID();
			const solvesFilter: Partial<Solve> = singleCase
				? {event_type: eventType, trainer_name: algos[0]?.id}
				: {event_type: eventType, training_session_id: sessionId};
			// Keep this session's selection stable as favorites and names are edited.
			// Resolve each ID again so the editor, module, and scrambles use fresh data.
			const algorithmIds = algos.map((algorithm) => algorithm.id);
			if (!algorithmIds.length) return;

			function getCurrentAlgorithm(index: number) {
				const random = seedrandom(sessionId + index);
				const randomIndex = Math.floor(random() * algorithmIds.length);
				return fetchAlgorithmById(algorithmIds[randomIndex])!;
			}

			function getCustomScramble(index: number) {
				const currentAlgo = getCurrentAlgorithm(index);
				const scrambles = (
					currentAlgo.overrides?.scrambles ??
					currentAlgo.scrambles ??
					''
				).split('\n');
				return scrambles[Math.floor(Math.random() * scrambles.length)];
			}

			const solvesOverride = (context: ITimerContext): Partial<Solve> => ({
				training_session_id: sessionId,
				trainer_name: getCurrentAlgorithm(context.sessionSolveCount).id,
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
							<DrillSessionEdit getAlgorithm={getCurrentAlgorithm} />
							<DialogClose asChild>
								<Button variant="ghost" size="icon" aria-label="Close drill">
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
							const ag = getCurrentAlgorithm(context.sessionSolveCount);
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
		const algo = fetchAlgorithmById(caseId);
		if (algo?.event_type === eventType && algo.algo_type === algoType) {
			startSession([algo], true);
		}
	}, [db, caseId, timerDialog, eventType, algoType, startSession]);

	function drillCase(algo: AlgorithmWithProgress) {
		startSession([algo], true);
	}

	function drillCases(algos: AlgorithmWithProgress[]) {
		startSession(algos, false);
	}

	const isCustom = algoType === CUSTOM_ALGORITHM_TYPE;
	const title = getAlgorithmSetName(eventType, algoType);
	const backLink = (
		<Link
			to={ALGORITHMS_PATH}
			className="text-text/60 hover:text-text focus-visible:outline-primary -ml-1 inline-flex items-center gap-1 rounded-sm text-sm focus-visible:outline-2 focus-visible:outline-offset-2"
		>
			<CaretLeft aria-hidden className="size-3.5" />
			Algorithms
		</Link>
	);

	if (!db) {
		return (
			<div>
				<div className="mb-6">{backLink}</div>
				<AlgorithmLoadState error={error} onRetry={retry} />
			</div>
		);
	}

	const setAlgos = db
		.find({event_type: eventType, algo_type: algoType})
		.sort(compareAlgorithms);
	const filtering = favsOnly || stateFilter !== 'all' || !!search.trim();
	const setGroups = groupAlgorithms(setAlgos);
	const groups = filtering
		? filterAlgorithmGroups(
				setGroups,
				(algo) =>
					(!favsOnly || !!algo.favorite) &&
					(stateFilter === 'all' || algo.learning_state === stateFilter) &&
					matchesAlgorithmSearch(algo, search),
			)
		: setGroups;
	const visible = groups.flatMap((group) => group.algos);
	const groupTotals = new Map(setGroups.map((group) => [group.name, group.algos.length]));
	const showGroupHeaders = setGroups.length > 1 || !!setGroups[0]?.name;
	const favorites = visible.filter((algo) => algo.favorite);
	const learning = visible.filter((algo) => algo.learning_state === 'learning');
	const otherSets = me
		? []
		: getAlgorithmSets(db.all()).filter(
				(set) => set.eventType !== eventType || set.algoType !== algoType,
			);
	const description = getAlgorithmSetDescription(eventType, algoType);

	const context: IAlgorithmContext = {
		view,
		solveCounts: fetchDrillSolveCounts(eventType),
		drillCase,
		drillCases,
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
		if (value === 'all' || (ALGORITHM_LEARNING_STATES as readonly string[]).includes(value)) {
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
			<AlgorithmContext.Provider value={context}>
				<div className="flex h-full min-h-0 flex-col">
					<header className="mb-8">
						{backLink}
						<div className="mt-2 flex flex-wrap items-center justify-between gap-4">
							<div>
								<h1 className="font-sans text-3xl font-medium tracking-tight">
									{title}
									<span className="sr-only"> Algorithms</span>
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
								<AlgorithmProgress algos={setAlgos} />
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
												text: ALGORITHM_LEARNING_STATE_LABELS[value],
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
											onClick: () => drillCases(visible),
										},
										{
											text: 'Drill Favorites',
											disabled: !favorites.length,
											onClick: () => drillCases(favorites),
										},
										{
											text: 'Drill Learning',
											disabled: !learning.length,
											onClick: () => drillCases(learning),
										},
									]}
								/>
							</div>
							<ToggleGroup
								type="single"
								variant="outline"
								value={view}
								onValueChange={selectView}
								aria-label="Algorithm layout"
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
								<AlgorithmGroupSection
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
											? 'No custom cases yet'
											: 'No algorithms available in this set'
								}
							/>
						</div>
					)}
					{otherSets.length > 0 && (
						<nav
							aria-label="Other algorithm sets"
							className="border-tmo-module/10 mt-8 border-t pt-5"
						>
							<p className="text-text/70 mb-5 text-sm">
								{title} has {getBasicPlural(setAlgos.length, 'case')}. Select a case
								to practice it with the timer, or star several and choose Drill
								Favorites.
							</p>
							<h2 className="text-base font-medium">More algorithm sets</h2>
							<div className="mt-2 flex flex-wrap gap-x-5 gap-y-2">
								{otherSets.map((set) => (
									<Link
										key={set.path}
										to={set.path}
										className="text-text/65 hover:text-text py-1 text-sm hover:underline"
										onClick={() => window.scrollTo(0, 0)}
									>
										{getAlgorithmSetName(set.eventType, set.algoType)}
									</Link>
								))}
							</div>
						</nav>
					)}
				</div>
			</AlgorithmContext.Provider>
			<Dialog
				open={timerDialog !== null}
				onOpenChange={(open) => {
					if (!open) {
						setTimerDialog(null);
						if (caseId) history.replace(getAlgorithmPath(eventType, algoType));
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

import AddCustom from '@/components/algorithms/add-custom/AddCustom';
import {
	AlgorithmContext,
	AlgorithmView,
	IAlgorithmContext,
} from '@/components/algorithms/algorithm-context';
import {CUSTOM_ALGORITHM_TYPE, getAlgorithmSetName} from '@/components/algorithms/algorithm-data';
import AlgorithmGroupSection from '@/components/algorithms/AlgorithmGroupSection';
import AlgorithmLoadState from '@/components/algorithms/AlgorithmLoadState';
import AlgorithmProgress from '@/components/algorithms/AlgorithmProgress';
import DrillTimer from '@/components/algorithms/DrillTimer';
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
import {Button} from '@/components/ui/button';
import {Dialog, DialogContent, DialogTitle} from '@/components/ui/dialog';
import {Input} from '@/components/ui/input';
import {ToggleGroup, ToggleGroupItem} from '@/components/ui/toggle-group';
import {AlgorithmWithProgress} from '@/db/algorithms/init';
import {fetchDrillSolveCounts} from '@/db/solves/query';
import {
	ALGORITHM_LEARNING_STATE_LABELS,
	ALGORITHM_LEARNING_STATES,
	AlgorithmLearningStateValue,
} from '@/shared/algorithms/progress';
import {
	ALGORITHMS_PATH,
	getAlgorithmCasePath,
	getAlgorithmSetDescription,
	getAlgorithmSets,
} from '@/shared/algorithms/sets';
import {useMe} from '@/util/hooks/useMe';
import {useSolveDb} from '@/util/hooks/useSolveDb';
import {useToggle} from '@/util/hooks/useToggle';
import {getBasicPlural} from '@/util/strings/plural';
import {CaretLeft, List, Plus, SquaresFour, Star} from 'phosphor-react';
import React, {useEffect, useState} from 'react';
import {Link, Redirect, useLocation, useParams} from 'react-router-dom';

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
	const [selection, setSelection] = useState<AlgorithmWithProgress[] | null>(null);
	const [addCustomOpen, setAddCustomOpen] = useState(false);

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

	const selected = caseId && db.get(caseId);
	if (selected && selected.event_type === eventType && selected.algo_type === algoType) {
		return <Redirect to={getAlgorithmCasePath(selected)} />;
	}

	const setAlgos = db.find({event_type: eventType, algo_type: algoType}).sort(compareAlgorithms);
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
		drillCases: setSelection,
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
											onClick: () => setSelection(visible),
										},
										{
											text: 'Drill Favorites',
											disabled: !favorites.length,
											onClick: () => setSelection(favorites),
										},
										{
											text: 'Drill Learning',
											disabled: !learning.length,
											onClick: () => setSelection(learning),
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
				open={selection !== null}
				onOpenChange={(open) => {
					if (!open) setSelection(null);
				}}
			>
				{!!selection?.length && (
					<DialogContent fullSize noPadding hideCloseButton className="border-0">
						<DialogTitle className="sr-only">Timer</DialogTitle>
						<DrillTimer selection={selection} />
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

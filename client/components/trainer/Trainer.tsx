import Empty from '@/components/common/Empty';
import ActionMenu from '@/components/common/inputs/ActionMenu';
import SelectField from '@/components/common/inputs/SelectField';
import PageTitle from '@/components/common/PageTitle';
import AuthDialog from '@/components/login/AuthDialog';
import AlgoModule from '@/components/modules/algo-module/AlgoModule';
import {TimerModuleType} from '@/components/timer/@types/enums';
import Timer, {ITimerContext} from '@/components/timer/Timer';
import AddCustom from '@/components/trainer/add-custom/AddCustom';
import TrainerAlgo from '@/components/trainer/trainer-algo/TrainerAlgo';
import {getTrainerName, TRAINER_CATALOG_KEY} from '@/components/trainer/trainer-data';
import TrainerProgress from '@/components/trainer/TrainerProgress';
import TrainerSessionEdit from '@/components/trainer/TrainerSessionEdit';
import {initTrainerData} from '@/components/trainer/util/init';
import {compareTrainerAlgorithms, sortAlgoTypesByPopularity} from '@/components/trainer/util/sort';
import {Alert, AlertDescription} from '@/components/ui/alert';
import {Button} from '@/components/ui/button';
import {Card, CardContent} from '@/components/ui/card';
import {Dialog, DialogClose, DialogContent, DialogTitle} from '@/components/ui/dialog';
import {Skeleton} from '@/components/ui/skeleton';
import {ToggleGroup, ToggleGroupItem} from '@/components/ui/toggle-group';
import {fetchTrainerSolveCounts} from '@/db/solves/query';
import {createDemoTrainerDb, getTrainerDb, TrainerAlgorithmExtended} from '@/db/trainer/init';
import {
	fetchTrainerAlgorithmById,
	fetchTrainerAlgorithmEventTypes,
	fetchTrainerAlgorithms,
	fetchTrainerAlgorithmTypes,
	FilterTrainerOptions,
} from '@/db/trainer/query';
import {generateUUID} from '@/shared/code';
import {
	TRAINER_LEARNING_STATE_LABELS,
	TRAINER_LEARNING_STATES,
	TrainerLearningStateValue,
} from '@/shared/trainer/progress';
import {getTrainerPath, getTrainerSets} from '@/shared/trainer/sets';
import {Solve} from '@/types/solve';
import {TrainerAlgorithm} from '@/types/trainer';
import {EventType} from '@/util/cubes/event_types';
import {getEventTypeInfoById} from '@/util/cubes/util';
import {useMe} from '@/util/hooks/useMe';
import {useSolveDb} from '@/util/hooks/useSolveDb';
import {useSsr} from '@/util/hooks/useSsr';
import {useToggle} from '@/util/hooks/useToggle';
import {useTrainerDb} from '@/util/hooks/useTrainerDb';
import {clsx} from 'clsx';
import {List, LockSimple, Plus, SquaresFour, Star, X} from 'phosphor-react';
import React, {
	createContext,
	ReactNode,
	useCallback,
	useContext,
	useEffect,
	useMemo,
	useState,
} from 'react';
import {Link, useHistory, useLocation, useParams} from 'react-router-dom';
import seedrandom from 'seedrandom';

export type TrainerView = 'grid' | 'list';

export interface ITrainerContext {
	eventType?: EventType;
	view: TrainerView;
	algoType: string;
	filter: FilterTrainerOptions;
	openTrainer: (
		trainingSessionType: TrainingSessionType,
		algo?: TrainerAlgorithmExtended,
	) => void;
}

export type TrainingSessionType = 'all' | 'single' | 'favorites' | 'learning';
type LearningStateFilter = TrainerLearningStateValue | 'all';
const TrainerContext = createContext<ITrainerContext | null>(null);

export function useTrainerContext(): ITrainerContext {
	const ctx = useContext(TrainerContext);
	if (!ctx) {
		throw new Error('useTrainerContext must be used within TrainerContext.Provider');
	}
	return ctx;
}

export const CUSTOM_TRAINER_ALGO_TYPE = 'Custom';
const DEFAULT_ALGO_EVENT_TYPE = '333';
const DEFAULT_ALGO_TYPE = 'OLL';
const VIEW_STORAGE_KEY = 'trainer_view';

function getSavedView(): TrainerView {
	try {
		return localStorage.getItem(VIEW_STORAGE_KEY) === 'list' ? 'list' : 'grid';
	} catch {
		return 'grid';
	}
}

function TrainerHeader({children, onCreate}: {children: ReactNode; onCreate?: () => void}) {
	const {eventType, algoType} = useTrainerContext();
	if (!onCreate) {
		return (
			<header className="mb-8">
				<h1 className="sr-only">
					{getTrainerName(eventType?.id ?? DEFAULT_ALGO_EVENT_TYPE, algoType)} Trainer
				</h1>
				{children}
			</header>
		);
	}

	return (
		<PageTitle
			pageName="Trainer"
			actions={
				<Button onClick={onCreate} size="lg">
					Create New
					<Plus />
				</Button>
			}
		>
			{children}
		</PageTitle>
	);
}

export default function Trainer() {
	const me = useMe();
	const [timerDialog, setTimerDialog] = React.useState<{
		props: React.ComponentProps<typeof Timer>;
		fullSize: boolean;
	} | null>(null);
	const [addCustomDialog, setAddCustomDialog] = React.useState<React.ComponentProps<
		typeof AddCustom
	> | null>(null);

	const history = useHistory();
	const caseId = new URLSearchParams(useLocation().search).get('case');
	const {eventType = DEFAULT_ALGO_EVENT_TYPE, algoType = DEFAULT_ALGO_TYPE} = useParams<{
		eventType: string;
		algoType: string;
	}>();

	const [catalog] = useSsr<TrainerAlgorithm[]>(TRAINER_CATALOG_KEY);
	const [loaded, setLoaded] = useState(false);
	const initialDb = useMemo(
		() => (!loaded && catalog ? createDemoTrainerDb(catalog, []) : null),
		[catalog, loaded],
	);
	const db = loaded ? getTrainerDb() : initialDb;
	const otherSets = useMemo(
		() =>
			me || !db
				? []
				: getTrainerSets(db.all()).filter(
						(set) => set.eventType !== eventType || set.algoType !== algoType,
					),
		[me, db, eventType, algoType],
	);
	const [loadError, setLoadError] = useState('');
	const [loadAttempt, setLoadAttempt] = useState(0);
	const [favsOnly, toggleFavsOnly] = useToggle(false);
	const [stateFilter, setStateFilter] = useState<LearningStateFilter>('all');
	const [view, setView] = useState<TrainerView>(() => (catalog ? 'grid' : getSavedView()));

	useTrainerDb();
	useSolveDb();

	useEffect(() => {
		let cancelled = false;
		setLoadError('');
		setLoaded(false);
		if (catalog) setView(getSavedView());
		initTrainerData(catalog)
			.then(() => {
				if (!cancelled) setLoaded(true);
			})
			.catch((error) => {
				if (!cancelled) setLoadError(error.message || 'Could not load trainer algorithms.');
			});
		return () => {
			cancelled = true;
		};
	}, [catalog, loadAttempt]);

	const filter = useMemo<FilterTrainerOptions>(
		() => ({
			event_type: eventType,
			algo_type: algoType,
			...(favsOnly ? {favorite: true} : {}),
			...(stateFilter !== 'all' ? {learning_state: stateFilter} : {}),
		}),
		[eventType, algoType, favsOnly, stateFilter],
	);

	const demoMode = !me;
	const openTrainer = useCallback(
		(trainingSessionType: TrainingSessionType, algo?: TrainerAlgorithmExtended) => {
			const sessionFilter: FilterTrainerOptions = algo ? {id: algo.id} : {...filter};

			const sessionId = generateUUID();
			let solvesFilter: Partial<Solve> = {
				event_type: eventType,
				training_session_id: sessionId,
			};

			if (trainingSessionType === 'single') {
				solvesFilter = {
					event_type: eventType,
					trainer_name: algo?.id,
				};
			} else if (trainingSessionType === 'favorites') {
				sessionFilter.favorite = true;
			} else if (trainingSessionType === 'learning') {
				sessionFilter.learning_state = 'learning';
			}

			// Keep this session's selection stable as favorites and names are edited.
			// Resolve each ID again so the editor, module, and scrambles use fresh data.
			const algorithmIds = fetchTrainerAlgorithms(sessionFilter).map(
				(algorithm) => algorithm.id,
			);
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
				props: {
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
				},
				fullSize: true,
			});
		},
		[eventType, filter, demoMode],
	);

	useEffect(() => {
		if (!loaded || !caseId || timerDialog) return;
		const algo = fetchTrainerAlgorithmById(caseId);
		if (algo?.event_type === eventType && algo.algo_type === algoType) {
			openTrainer('single', algo);
		}
	}, [loaded, caseId, timerDialog, eventType, algoType, openTrainer]);

	const eventTypes = fetchTrainerAlgorithmEventTypes(db);
	const algoTypes = fetchTrainerAlgorithmTypes({event_type: eventType}, db);
	const algos = (db?.find(filter) ?? []).sort(compareTrainerAlgorithms);

	const favCount = algos.reduce((acc, alg) => {
		if (alg.favorite) {
			acc++;
		}
		return acc;
	}, 0);
	const learningCount = algos.filter((alg) => alg.learning_state === 'learning').length;
	const setAlgos = db?.find({event_type: eventType, algo_type: algoType}) ?? [];

	if (!loaded && (!initialDb || loadError)) {
		return (
			<div>
				{me && <PageTitle pageName="Trainer" />}
				{loadError ? (
					<Alert variant="destructive">
						<AlertDescription>{loadError}</AlertDescription>
						<Button onClick={() => setLoadAttempt((attempt) => attempt + 1)}>
							Retry
						</Button>
					</Alert>
				) : (
					<div role="status" aria-label="Loading trainers" className="grid gap-4">
						{[0, 1, 2].map((key) => (
							<Card key={key} aria-hidden>
								<CardContent className="space-y-4">
									<Skeleton className="h-5 w-40" />
									<Skeleton className="h-4 w-2/3" />
									<Skeleton className="h-9 w-32" />
								</CardContent>
							</Card>
						))}
					</div>
				)}
			</div>
		);
	}

	const context: ITrainerContext = {
		openTrainer,
		view,
		eventType: getEventTypeInfoById(eventType),
		algoType,
		filter,
	};

	function openCreateCustomTrainer() {
		setAddCustomDialog({});
	}

	function selectEventType(ct: string) {
		const newAlgoTypes = fetchTrainerAlgorithmTypes({
			event_type: ct,
		})
			.map((at) => at.value)
			.filter((at) => at !== CUSTOM_TRAINER_ALGO_TYPE);

		const fallbackAlgType = newAlgoTypes.includes(DEFAULT_ALGO_TYPE)
			? DEFAULT_ALGO_TYPE
			: (newAlgoTypes[0] ?? DEFAULT_ALGO_TYPE);
		const newAlgType =
			newAlgoTypes.includes(algoType) || algoType === CUSTOM_TRAINER_ALGO_TYPE
				? algoType
				: fallbackAlgType;
		history.replace(getTrainerPath(ct, newAlgType));
	}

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

	function selectAlgoType(at: string) {
		history.replace(getTrainerPath(eventType, at));
	}

	const catalogAlgoTypes = sortAlgoTypesByPopularity(
		eventType,
		algoTypes.map((algo) => algo.value).filter((value) => value !== CUSTOM_TRAINER_ALGO_TYPE),
	);
	const showAlgoTypeSelect =
		catalogAlgoTypes.length !== 1 ||
		catalogAlgoTypes[0] !== algoType ||
		algoTypes.some((algo) => algo.value === CUSTOM_TRAINER_ALGO_TYPE);
	const setOptions = me ? [CUSTOM_TRAINER_ALGO_TYPE, ...catalogAlgoTypes] : catalogAlgoTypes;

	let body: ReactNode;
	if (algos && algos.length) {
		const counts = fetchTrainerSolveCounts(eventType);
		body = algos.map((algo) => (
			<TrainerAlgo key={algo.id} algoExt={algo} solveCount={counts?.get(algo.id) ?? 0} />
		));
	} else {
		body = (
			<Empty
				text={
					favsOnly || stateFilter !== 'all'
						? 'No cases match these filters'
						: 'No algorithms available in this set'
				}
			/>
		);
	}

	return (
		<>
			<TrainerContext.Provider value={context}>
				<div className="flex h-full min-h-0 flex-col">
					<TrainerHeader onCreate={me ? openCreateCustomTrainer : undefined}>
						<div className="flex flex-wrap items-start justify-between gap-2.5">
							<div className="flex flex-wrap gap-2.5">
								<SelectField
									label="Trainer event type"
									value={eventType}
									onValueChange={selectEventType}
									options={eventTypes.map((cube) => ({
										value: cube.value,
										text: getEventTypeInfoById(cube.value)?.name || cube.value,
									}))}
								/>
								{showAlgoTypeSelect && (
									<SelectField
										label="Algorithm set"
										value={algoType}
										onValueChange={selectAlgoType}
										options={setOptions.map((value) => ({value, text: value}))}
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
									text="Train"
									openLeft
									triggerProps={{
										variant: 'default',
									}}
									options={[
										{
											text: 'Train All',
											disabled: !algos.length,
											onClick: () => openTrainer('all'),
										},
										{
											text: 'Train Favorites',
											disabled: !favCount,
											onClick: () => openTrainer('favorites'),
										},
										{
											text: 'Train Learning',
											disabled: !learningCount,
											onClick: () => openTrainer('learning'),
										},
									]}
								/>
							</div>
							<div className="flex flex-wrap items-center gap-2.5">
								<TrainerProgress algos={setAlgos} />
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
								{!me && (
									<AuthDialog view="signup">
										<Button
											variant="secondary"
											title="Sign up to create custom trainers"
										>
											<LockSimple />
											Create custom trainer
										</Button>
									</AuthDialog>
								)}
							</div>
						</div>
					</TrainerHeader>
					<div
						className={clsx('grid gap-5', {
							'[grid-template-columns:repeat(auto-fit,minmax(min(100%,400px),1fr))]':
								view === 'grid',
							'grid-cols-1 gap-2.5': view === 'list',
							'min-h-0 flex-1 !grid-cols-1 items-center': !algos?.length,
						})}
					>
						{body}
					</div>
					{otherSets.length > 0 && (
						<nav
							aria-label="Other trainers"
							className="border-tmo-module/10 mt-8 border-t pt-5"
						>
							<p className="text-text/70 mb-5 text-sm">
								{getTrainerName(eventType, algoType)} has {setAlgos.length}{' '}
								{setAlgos.length === 1 ? 'case' : 'cases'}. Select a case to
								practice it with the timer, or star several and choose Train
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
					<DialogContent
						fullSize={timerDialog.fullSize}
						noPadding={timerDialog.fullSize}
						hideCloseButton
						className={clsx({'border-0': timerDialog.fullSize})}
					>
						<DialogTitle className="sr-only">Timer</DialogTitle>
						<Timer {...timerDialog.props} />
					</DialogContent>
				)}
			</Dialog>
			<Dialog
				open={addCustomDialog !== null}
				onOpenChange={(open) => {
					if (!open) {
						setAddCustomDialog(null);
					}
				}}
			>
				{addCustomDialog && (
					<DialogContent>
						<AddCustom
							{...addCustomDialog}
							onComplete={() => {
								setAddCustomDialog((current) =>
									current === addCustomDialog ? null : current,
								);
							}}
						/>
					</DialogContent>
				)}
			</Dialog>
		</>
	);
}

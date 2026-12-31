import AlgorithmFavButton from '@/components/algorithms/algorithm-case/AlgorithmFavButton';
import LearningStateMenu from '@/components/algorithms/algorithm-case/LearningStateMenu';
import {getAlgorithmSetName} from '@/components/algorithms/algorithm-data';
import AlgorithmCaseStats from '@/components/algorithms/AlgorithmCaseStats';
import AlgorithmCaseVisual, {getCubeletSize} from '@/components/algorithms/AlgorithmCaseVisual';
import AlgorithmLoadState from '@/components/algorithms/AlgorithmLoadState';
import AlgorithmSolutions from '@/components/algorithms/AlgorithmSolutions';
import {EditAlgorithmButton} from '@/components/algorithms/DrillSessionEdit';
import DrillTimer from '@/components/algorithms/DrillTimer';
import {useAlgorithmCatalog} from '@/components/algorithms/useAlgorithmCatalog';
import {cleanAlgorithm} from '@/components/algorithms/util/clean';
import {groupAlgorithms} from '@/components/algorithms/util/groups';
import {invertAlgorithm} from '@/components/algorithms/util/invert';
import {compareAlgorithms} from '@/components/algorithms/util/sort';
import CopyText from '@/components/common/CopyText';
import Header from '@/components/layout/Header';
import {Button} from '@/components/ui/button';
import {Card} from '@/components/ui/card';
import {AlgorithmWithProgress} from '@/db/algorithms/init';
import {
	ALGORITHM_DRILL_ROUTE,
	ALGORITHMS_PATH,
	getAlgorithmCasePath,
	getAlgorithmGroupAnchor,
	getAlgorithmPath,
} from '@/shared/algorithms/sets';
import {cn} from '@/util/cn';
import {getEventTypeInfoById} from '@/util/cubes/util';
import {ArrowClockwise, ArrowCounterClockwise, CaretLeft, CaretRight, Play} from 'phosphor-react';
import React, {useLayoutEffect, useState} from 'react';
import {Link, useRouteMatch} from 'react-router-dom';

const DIAGRAM_SIZE = 168;

interface OverviewProps {
	algo: AlgorithmWithProgress;
	cases: AlgorithmWithProgress[];
}

function CaseDiagram({algo}: {algo: AlgorithmWithProgress}) {
	const [turns, setTurns] = useState(0);
	const canRotate = !algo.three_d && algo.event_type !== '444';
	const rotation = (((turns % 4) + 4) % 4) * 90;
	const visualSize = algo.three_d ? 142 : DIAGRAM_SIZE;
	return (
		<div
			className="border-tmo-module/10 bg-text/[0.025] relative isolate flex flex-col items-center justify-center gap-5 overflow-hidden border-b p-6 md:border-r md:border-b-0"
			style={{
				backgroundImage:
					'radial-gradient(rgba(var(--text-color),0.12) 0.8px, transparent 0.8px)',
				backgroundSize: '14px 14px',
			}}
		>
			<div
				className="flex size-44 items-center justify-center motion-safe:transition-transform motion-safe:duration-200"
				style={{transform: `rotate(${turns * 90}deg)`}}
				role="img"
				aria-label={`${algo.overrides?.name ?? algo.name} case diagram`}
			>
				<AlgorithmCaseVisual
					algo={algo}
					rotate={algo.overrides?.rotate ?? algo.rotate ?? 0}
					cubeletSize={getCubeletSize(algo.event_type, visualSize)}
					isometricSize={DIAGRAM_SIZE}
				/>
			</div>
			{canRotate && (
				<div className="bg-module border-tmo-module/15 flex items-center gap-1 rounded-lg border shadow-xs">
					<Button
						variant="ghost"
						size="icon-sm"
						aria-label="Rotate diagram left"
						onClick={() => setTurns(turns - 1)}
					>
						<ArrowCounterClockwise aria-hidden />
					</Button>
					<span
						className="text-text/65 w-9 text-center text-xs tabular-nums"
						aria-live="polite"
					>
						{rotation}°
					</span>
					<Button
						variant="ghost"
						size="icon-sm"
						aria-label="Rotate diagram right"
						onClick={() => setTurns(turns + 1)}
					>
						<ArrowClockwise aria-hidden />
					</Button>
				</div>
			)}
		</div>
	);
}

function CaseNavigation({algo, cases}: OverviewProps) {
	const index = cases.findIndex((item) => item.id === algo.id);
	const previous = cases[(index + cases.length - 1) % cases.length];
	const next = cases[(index + 1) % cases.length];
	const {event_type: eventType, algo_type: algoType} = algo;
	const group = [algo.group_name, algo.subgroup_name].filter(Boolean).join(' · ');

	return (
		<nav
			className="text-text/60 flex items-center justify-between gap-3 text-sm"
			aria-label="Case navigation"
		>
			<div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
				<Link to={ALGORITHMS_PATH} className="hover:text-text max-sm:hidden">
					Algorithms
				</Link>
				<CaretRight aria-hidden className="size-3 max-sm:hidden" />
				<Link
					to={getAlgorithmPath(eventType, algoType)}
					className="hover:text-text flex items-center gap-1"
				>
					<CaretLeft aria-hidden className="sm:hidden" />
					{getAlgorithmSetName(eventType, algoType)}
				</Link>
				{group && (
					<>
						<CaretRight aria-hidden className="size-3" />
						<Link
							to={`${getAlgorithmPath(eventType, algoType)}#${getAlgorithmGroupAnchor(algo.group_name ?? '')}`}
							className="hover:text-text wrap-anywhere"
						>
							{group}
						</Link>
					</>
				)}
			</div>
			{cases.length > 1 && (
				<div className="flex shrink-0 items-center gap-3">
					<Button asChild variant="secondary" size="icon-sm">
						<Link
							to={getAlgorithmCasePath(previous)}
							aria-label="Previous case"
							title={previous.overrides?.name ?? previous.name}
						>
							<CaretLeft aria-hidden />
						</Link>
					</Button>
					<span className="tabular-nums">
						{index + 1} of {cases.length}
					</span>
					<Button asChild variant="secondary" size="icon-sm">
						<Link
							to={getAlgorithmCasePath(next)}
							aria-label="Next case"
							title={next.overrides?.name ?? next.name}
						>
							<CaretRight aria-hidden />
						</Link>
					</Button>
				</div>
			)}
		</nav>
	);
}

function CaseOverview({algo, cases}: OverviewProps) {
	const current = cleanAlgorithm(algo);
	const setup =
		invertAlgorithm(current.solution ?? '') ||
		current.scrambles?.split('\n').find((line) => line.trim());
	const showDiagram =
		!!getEventTypeInfoById(algo.event_type)?.size &&
		(!!algo.colors || algo.event_type === '444' || algo.algo_type === 'PLL');

	return (
		<main className="mx-auto flex w-full max-w-5xl flex-col gap-6 pb-6">
			<CaseNavigation algo={algo} cases={cases} />
			<header className="flex flex-wrap items-center justify-between gap-4">
				<div className="flex min-w-0 flex-wrap items-center gap-2">
					<h1 className="font-sans text-3xl font-semibold tracking-tight wrap-anywhere sm:text-4xl">
						{current.name}
					</h1>
					<AlgorithmFavButton
						algoExt={algo}
						variant="ghost"
						className={cn('[&_svg]:size-5', {'text-amber-400': current.favorite})}
					/>
					<LearningStateMenu algoExt={algo} className="h-7 px-2.5 text-sm" />
				</div>
				<div className="flex items-center gap-2 max-sm:w-full">
					<EditAlgorithmButton algo={algo} />
					<Button size="lg" className="min-w-32 max-sm:flex-1" asChild>
						<Link
							to={{
								pathname: `${getAlgorithmCasePath(algo)}/drill`,
								state: {fromOverview: true},
							}}
						>
							<Play weight="fill" aria-hidden />
							Drill
						</Link>
					</Button>
				</div>
			</header>
			{algo.description && (
				<p className="text-text/70 -mt-3 wrap-anywhere">{algo.description}</p>
			)}
			<Card
				className={cn('grid grid-cols-1 gap-0 overflow-hidden p-0', {
					'md:grid-cols-[29%_minmax(0,1fr)]': showDiagram,
				})}
			>
				{showDiagram && <CaseDiagram algo={algo} />}
				<div className="flex min-w-0 flex-col justify-center gap-5 p-4 sm:p-6">
					<AlgorithmSolutions algoExt={algo} overview />
					{setup && (
						<div className="border-tmo-module/10 flex items-center gap-3 border-t pt-4">
							<div className="min-w-0 flex-1">
								<h2 className="text-text/60 mb-1 text-sm font-medium">Setup</h2>
								<p className="font-mono wrap-anywhere">{setup}</p>
							</div>
							<CopyText
								text={setup}
								buttonProps={{
									variant: 'ghost',
									size: 'icon-sm',
									className: 'text-text/55 hover:text-text mr-2 sm:mr-3',
									title: 'Copy setup',
									'aria-label': 'Copy setup',
								}}
							/>
						</div>
					)}
				</div>
			</Card>
			<AlgorithmCaseStats algo={algo} />
		</main>
	);
}

export default function AlgorithmCasePage() {
	const {params, path} = useRouteMatch<{eventType: string; algoType: string; caseId: string}>();
	const {eventType, algoType, caseId} = params;
	const drilling = path === ALGORITHM_DRILL_ROUTE;
	const {db, error, retry} = useAlgorithmCatalog();

	useLayoutEffect(() => {
		window.scrollTo(0, 0);
	}, [caseId, drilling]);

	if (!db) return <AlgorithmLoadState error={error} onRetry={retry} />;

	const algo = db.get(caseId);
	if (!algo || algo.event_type !== eventType || algo.algo_type !== algoType) {
		return (
			<div className="flex flex-col items-center gap-4 py-16">
				<h1 className="text-2xl font-semibold">Case unavailable</h1>
				<Button asChild variant="secondary">
					<Link to={ALGORITHMS_PATH}>Back to algorithms</Link>
				</Button>
			</div>
		);
	}

	const casePath = getAlgorithmCasePath(algo);
	const name = algo.overrides?.name ?? algo.name;
	const set = getAlgorithmSetName(eventType, algoType);
	const cases = groupAlgorithms(
		db.find({event_type: eventType, algo_type: algoType}).sort(compareAlgorithms),
	).flatMap((group) =>
		group.subgroups.length
			? group.subgroups.flatMap((subgroup) => subgroup.algos)
			: group.algos,
	);

	return (
		<>
			<Header
				path={casePath}
				title={`${drilling ? 'Drill ' : ''}${name} · ${set} | CubeDesk`}
				description={`Explore ${name} solutions and setup moves, then drill this ${set} case with the CubeDesk timer.`}
			>
				<link rel="canonical" href={`${process.env.BASE_URI}${casePath}`} />
			</Header>
			{drilling ? (
				<DrillTimer key={caseId} selection={algo} />
			) : (
				<CaseOverview key={caseId} algo={algo} cases={cases} />
			)}
		</>
	);
}

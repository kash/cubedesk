import AlgorithmCase from '@/components/algorithms/algorithm-case/AlgorithmCase';
import {useAlgorithmContext} from '@/components/algorithms/algorithm-context';
import AlgorithmCaseVisual, {getCubeletSize} from '@/components/algorithms/AlgorithmCaseVisual';
import AlgorithmLearned from '@/components/algorithms/AlgorithmLearned';
import {
	AlgorithmGroup,
	AlgorithmSubgroup,
	countLearningStates,
} from '@/components/algorithms/util/groups';
import {Button} from '@/components/ui/button';
import {AlgorithmWithProgress} from '@/db/algorithms/init';
import {cn} from '@/util/cn';
import {getBasicPlural} from '@/util/strings/plural';
import {CaretDown, Play} from 'phosphor-react';
import React, {useState} from 'react';

const TILE_DIAGRAM_SIZE = 64;

interface Props {
	group: AlgorithmGroup;
	totalCount: number;
	showHeader: boolean;
	filtering: boolean;
	collapsed: boolean;
	onToggle: () => void;
}

function CaseGrid({algos}: {algos: AlgorithmWithProgress[]}) {
	const {view, solveCounts} = useAlgorithmContext();

	return (
		<div
			className={cn('grid', {
				'gap-5 [grid-template-columns:repeat(auto-fill,minmax(min(100%,320px),1fr))]':
					view === 'grid',
				'grid-cols-1 gap-2.5': view === 'list',
			})}
		>
			{algos.map((algo) => (
				<AlgorithmCase
					key={algo.id}
					algoExt={algo}
					solveCount={solveCounts?.get(algo.id) ?? 0}
				/>
			))}
		</div>
	);
}

function DrillButton({algos, label}: {algos: AlgorithmWithProgress[]; label: string}) {
	const {drillCases} = useAlgorithmContext();

	return (
		<Button
			variant="secondary"
			size="sm"
			className="shrink-0"
			onClick={() => drillCases(algos)}
			aria-label={`Drill ${label}`}
		>
			<Play weight="fill" aria-hidden />
			Drill
		</Button>
	);
}

function SubgroupTile({
	subgroup,
	open,
	onToggle,
}: {
	subgroup: AlgorithmSubgroup;
	open: boolean;
	onToggle: () => void;
}) {
	const cover = subgroup.algos[0];

	return (
		<button
			type="button"
			aria-expanded={open}
			onClick={onToggle}
			className={cn(
				'bg-module text-text hover:border-text/30 focus-visible:outline-primary flex cursor-pointer flex-col items-center gap-3 rounded-xl border p-4 text-left shadow-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2',
				{
					'border-tmo-module/15': !open,
					'border-primary': open,
				},
			)}
		>
			<AlgorithmCaseVisual
				algo={cover}
				cubeletSize={getCubeletSize(cover.event_type, TILE_DIAGRAM_SIZE)}
				isometricSize={TILE_DIAGRAM_SIZE}
				cornersOnly
			/>
			<span className="flex w-full flex-col gap-2">
				<span className="flex items-center justify-between gap-2">
					<span className="text-base font-semibold">{subgroup.name}</span>
					<CaretDown
						aria-hidden
						className={cn('text-text/50 size-4 transition-transform', {
							'rotate-180': open,
						})}
					/>
				</span>
				<AlgorithmLearned {...countLearningStates(subgroup.algos)} />
			</span>
		</button>
	);
}

function Subgroups({group}: {group: AlgorithmGroup}) {
	const [openName, setOpenName] = useState<string | null>(null);

	return (
		<div className="grid grid-flow-row-dense gap-3 [grid-template-columns:repeat(auto-fill,minmax(150px,1fr))]">
			{group.subgroups.map((subgroup) => {
				const open = openName === subgroup.name;
				return (
					<React.Fragment key={subgroup.name}>
						<SubgroupTile
							subgroup={subgroup}
							open={open}
							onToggle={() => setOpenName(open ? null : subgroup.name)}
						/>
						{open && (
							<div className="border-tmo-module/15 bg-text/[0.03] col-span-full rounded-xl border p-4">
								<div className="mb-4 flex items-center justify-between gap-3">
									<h3 className="text-base font-semibold">
										{subgroup.name}
										<span className="text-text/60 ml-2 text-sm font-normal">
											{getBasicPlural(subgroup.algos.length, 'case')}
										</span>
									</h3>
									<DrillButton algos={subgroup.algos} label={subgroup.name} />
								</div>
								<CaseGrid algos={subgroup.algos} />
							</div>
						)}
					</React.Fragment>
				);
			})}
		</div>
	);
}

export default function AlgorithmGroupSection({
	group,
	totalCount,
	showHeader,
	filtering,
	collapsed,
	onToggle,
}: Props) {
	const counts = countLearningStates(group.algos);

	let body: React.ReactNode;
	if (!group.subgroups.length) {
		body = <CaseGrid algos={group.algos} />;
	} else if (filtering) {
		body = (
			<div className="flex flex-col gap-5">
				{group.subgroups.map((subgroup) => (
					<div key={subgroup.name}>
						<h3 className="text-text/60 mb-2.5 text-sm font-medium">
							{subgroup.name}
						</h3>
						<CaseGrid algos={subgroup.algos} />
					</div>
				))}
			</div>
		);
	} else {
		body = <Subgroups group={group} />;
	}

	if (!showHeader) {
		return <section>{body}</section>;
	}

	return (
		<section id={group.anchor} className="scroll-mt-24">
			<div className="border-tmo-module/10 mb-4 flex items-center justify-between gap-3 border-b pb-3">
				<div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
					<h2 className="text-xl font-semibold">
						<button
							type="button"
							aria-expanded={!collapsed}
							onClick={onToggle}
							className="text-text focus-visible:outline-primary flex cursor-pointer items-center gap-2 rounded-md p-0 text-left text-xl font-semibold focus-visible:outline-2 focus-visible:outline-offset-2"
						>
							<CaretDown
								aria-hidden
								className={cn('text-text/50 size-4 shrink-0 transition-transform', {
									'-rotate-90': collapsed,
								})}
							/>
							{group.name}
						</button>
					</h2>
					<span className="text-text/60 text-sm">
						{filtering
							? `${group.algos.length} of ${getBasicPlural(totalCount, 'case')}`
							: `${counts.learned} / ${counts.total} learned`}
					</span>
				</div>
				<DrillButton algos={group.algos} label={group.name} />
			</div>
			{!collapsed && body}
		</section>
	);
}

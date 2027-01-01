import AlgoVisual from '@/components/algorithms/AlgoVisual';
import CopyText from '@/components/common/CopyText';
import {NativeSelect} from '@/components/ui/native-select';
import {Skeleton} from '@/components/ui/skeleton';
import {AlgorithmWithProgress} from '@/db/algorithms/init';
import {fetchAlgorithmById} from '@/db/algorithms/query';
import {getAlgorithmCasePath} from '@/shared/algorithms/sets';
import {SolveMethod} from '@/types/solve';
import {cn} from '@/util/cn';
import {useAlgorithmDb} from '@/util/hooks/useAlgorithmDb';
import {Cube} from 'phosphor-react';
import React, {memo} from 'react';
import {Link} from 'react-router-dom';
import {Step} from './timeline';

const colors: Record<string, string> = {
	U: '#F6F3E8',
	D: '#FFC744',
	F: '#24BE95',
	B: '#468AFA',
	R: '#EC4543',
	L: '#FF772C',
};
const faces: Record<string, string> = {
	U: 'White',
	D: 'Yellow',
	F: 'Green',
	B: 'Blue',
	R: 'Red',
	L: 'Orange',
};

const methodNames: Record<SolveMethod, string> = {cfop: 'CFOP', roux: 'Roux', zz: 'ZZ'};
const baseEdges: Record<string, number[]> = {
	cross: [1, 3, 5, 7],
	eocross: [1, 3, 5, 7],
	eoline: [1, 7],
};

function StepIcon({
	step,
	face,
	algorithm,
}: {
	step: Step;
	face?: string | null;
	algorithm: AlgorithmWithProgress | null;
}) {
	const pair = step.slot ?? step.block;
	if (pair) {
		const [a, b] = pair;
		return (
			<span
				className="size-4 shrink-0 rounded-[3px]"
				style={{
					background:
						'linear-gradient(135deg,' +
						colors[a] +
						' 44%,transparent 45% 55%,' +
						colors[b] +
						' 56%)',
				}}
			/>
		);
	}
	const edges = baseEdges[step.step_name];
	if (edges)
		return (
			<span className="grid size-4 shrink-0 grid-cols-3 gap-px">
				{Array.from({length: 9}, (_, i) => (
					<span
						key={i}
						className="bg-tmo-background/25 rounded-[1px]"
						style={{
							backgroundColor:
								i === 4 || edges.includes(i) ? colors[face ?? 'U'] : undefined,
						}}
					/>
				))}
			</span>
		);
	if (!algorithm || !algorithm.colors) return <Cube size={17} className="shrink-0 opacity-70" />;
	return (
		<span className="relative size-4 shrink-0">
			<span className="absolute -top-0.5 -left-0.5 origin-top-left scale-[.222]">
				<AlgoVisual
					colors={algorithm.colors}
					eventType={algorithm.event_type}
					rotate={algorithm.rotate ?? undefined}
				/>
			</span>
		</span>
	);
}

interface Props {
	steps: Step[];
	active?: Step;
	face?: string | null;
	method?: SolveMethod | null;
	methods?: SolveMethod[] | null;
	onMethodChange?: (method: SolveMethod) => void;
	solution?: string;
	loadingSteps: boolean;
	onSeek: (ms: number) => void;
	averages?: Record<string, number>;
}

const recognitionPattern =
	'bg-(--recognition)/20 [background-image:repeating-linear-gradient(115deg,var(--recognition)_0_2px,transparent_2px_5px)]';

const rowClass =
	'grid w-full items-center gap-x-2 px-2 text-right text-[13px] grid-cols-[1fr_auto_auto] @min-[650px]/table:grid-cols-[15%_1fr_24%_6%_6%_7%_9%]';

function StepSkeleton() {
	return (
		<div role="status" aria-label="Loading step comparison">
			{[65, 48, 74, 55, 70, 85, 95].map((width) => (
				<div
					key={width}
					className={cn(
						rowClass,
						'border-tmo-background/10 min-h-[calc(44px-var(--trim))] gap-y-3 border-b py-3 last:border-0 @min-[650px]/table:py-0.5',
					)}
				>
					<Skeleton className="h-4 w-16" />
					<Skeleton
						className="order-last col-span-full h-3 @min-[650px]/table:order-none @min-[650px]/table:col-span-1"
						style={{width: width + '%'}}
					/>
					<Skeleton className="order-1 col-span-full h-2.5 @min-[650px]/table:order-none @min-[650px]/table:col-span-1" />
					<Skeleton className="order-1 col-span-full h-3 w-28 @min-[650px]/table:hidden" />
					<Skeleton className="hidden h-3 w-5 justify-self-end @min-[650px]/table:block" />
					<Skeleton className="hidden h-3 w-8 justify-self-end @min-[650px]/table:block" />
					<Skeleton className="h-3 w-8 justify-self-end" />
					<Skeleton className="h-3 w-10 justify-self-end" />
				</div>
			))}
		</div>
	);
}

export default memo(function StepComparison({
	steps,
	active,
	face,
	method,
	methods,
	onMethodChange,
	solution,
	loadingSteps,
	onSeek,
	averages,
}: Props) {
	useAlgorithmDb();
	const max = Math.max(...steps.map((s) => s.total_time ?? 0), 0.01);
	const showSteps = loadingSteps || steps.length > 0;
	const copy = solution != null && (
		<CopyText
			text={solution}
			buttonProps={{
				variant: 'ghost',
				size: 'icon-xs',
				title: 'Copy solution',
				'aria-label': 'Copy solution',
			}}
		/>
	);
	return (
		<section className="@container/table min-w-0">
			<div className="flex min-h-[calc(49px-var(--trim))] flex-wrap items-center gap-3 py-2">
				<div className="mr-auto flex items-center gap-2.5">
					<h3 className="mb-0 text-lg font-semibold tracking-tight">
						{showSteps ? 'Step comparison' : 'Solution'}
					</h3>
					{steps.length > 0 && method && onMethodChange && (methods?.length ?? 0) > 1 ? (
						<div className="w-[86px]">
							<NativeSelect
								aria-label="Solving method"
								className="border-tmo-background/15 hover:bg-tmo-background/5 h-7 bg-transparent py-0 pr-8 pl-2 text-[13px] shadow-none"
								value={method}
								onChange={(e) => {
									const picked = methods?.find(
										(option) => option === e.target.value,
									);
									if (picked) onMethodChange(picked);
								}}
							>
								{methods?.map((option) => (
									<option key={option} value={option}>
										{methodNames[option]}
									</option>
								))}
							</NativeSelect>
						</div>
					) : (
						steps.length > 0 &&
						method &&
						method !== 'cfop' && (
							<span className="text-[13px] opacity-70">{methodNames[method]}</span>
						)
					)}
				</div>
				{showSteps && (
					<div className="order-last flex items-center gap-3 text-[13px] @min-[605px]/table:order-none">
						<span className="flex items-center gap-1.5">
							<span className={cn('h-2.5 w-4 rounded-xs', recognitionPattern)} />
							Recognition
						</span>
						<span className="flex items-center gap-1.5">
							<span className="h-2.5 w-4 rounded-xs bg-[#6ca8e9]" />
							Execution
						</span>
					</div>
				)}
				<span className={cn({'@min-[650px]/table:hidden': showSteps})}>{copy}</span>
			</div>
			{!showSteps ? (
				solution == null ? (
					<Skeleton
						role="status"
						aria-label="Loading solution"
						className="mb-4 h-7 w-full"
					/>
				) : (
					<p className="mb-4 font-mono text-sm leading-7 wrap-anywhere">{solution}</p>
				)
			) : (
				<>
					<div
						className={cn(
							rowClass,
							'border-tmo-background/10 hidden h-[31px] border-b font-medium opacity-70 @min-[650px]/table:grid',
						)}
					>
						<span className="text-left">Step</span>
						<span className="flex items-center gap-1">Solution{copy}</span>
						<span className="text-center">Time split (s)</span>
						<span>Turns</span>
						<span>TPS</span>
						<span>Time</span>
						<span>vs. avg.</span>
					</div>
					{loadingSteps && <StepSkeleton />}
					{steps.map((s) => {
						const selected = s === active;
						const ref = averages?.[s.step_name];
						const diff =
							ref == null || s.skipped
								? null
								: Number(((s.total_time ?? 0) - ref).toFixed(2));
						const empty = !s.turn_count;
						const first = s.step_name in baseEdges || s.step_name === 'fb';
						const disabled = empty || s.end <= s.start;
						const caseId = s.oll_case_key ?? s.pll_case_key ?? s.case_key;
						const algorithm = caseId && !s.skipped ? fetchAlgorithmById(caseId) : null;
						const caseName =
							s.case_key && algorithm && /[a-z]/i.test(algorithm.name)
								? algorithm.name.replace(new RegExp('^' + s.name + '\\s+', 'i'), '')
								: s.case_name;
						const detail =
							s.step_name in baseEdges
								? faces[face ?? '']
								: s.block
									? faces[s.block[0]] + '/' + faces[s.block[1]]
									: s.slot || (s.skipped && s.turn_count ? 'AUF' : caseName);
						const label = (
							<>
								<StepIcon step={s} face={face} algorithm={algorithm} />
								<span className="shrink-0">{s.name}</span>
								<span
									className="truncate text-[13px] font-normal opacity-70"
									title={detail ?? undefined}
								>
									{detail}
								</span>
							</>
						);
						const labelClass =
							'font-roboto flex min-w-0 items-center gap-2 text-left font-medium';
						return (
							<div
								key={s.step_name}
								className={cn(
									rowClass,
									'border-tmo-background/10 text-text relative isolate min-h-[calc(44px-var(--trim))] gap-y-2 border-b py-2 text-[14px] last:border-0 @min-[650px]/table:py-0.5 [&>span:not(:first-child)]:font-mono',
									{
										'before:absolute before:inset-y-2 before:-left-1.5 before:w-[3px] before:scale-y-60 before:rounded-full before:bg-(--speed)':
											selected,
										'hover:bg-tmo-background/5': !selected && !disabled,
										'opacity-55': disabled,
									},
								)}
							>
								{algorithm ? (
									<Link
										className={cn(
											labelClass,
											'text-text relative z-10 w-fit max-w-full underline-offset-4 hover:underline focus-visible:underline',
										)}
										to={getAlgorithmCasePath(algorithm)}
										aria-label={
											'View ' + s.name + ' ' + (detail ?? algorithm.name)
										}
									>
										{label}
									</Link>
								) : (
									<span className={labelClass}>{label}</span>
								)}
								<span className="order-2 col-span-full text-left text-[13px] leading-[17px] break-words opacity-85 @min-[650px]/table:order-none @min-[650px]/table:col-span-1">
									{empty ? 'Skipped' : s.turns}
								</span>
								<span className="order-1 col-span-full flex items-center justify-between gap-1.5 text-[13px] @min-[650px]/table:order-none @min-[650px]/table:col-span-1">
									<span className="min-w-8 font-mono text-(--recognition)">
										{empty || first ? '—' : s.recognition_time.toFixed(2)}
									</span>
									<span className="bg-tmo-background/10 flex h-2.5 flex-1 overflow-hidden rounded-xs">
										<span
											className={recognitionPattern}
											style={{width: (s.recognition_time / max) * 100 + '%'}}
										/>
										<span
											className="bg-[#6ca8e9]"
											style={{width: (s.execution_time / max) * 100 + '%'}}
										/>
									</span>
									<span className="min-w-8 font-mono text-(--speed)">
										{empty ? '—' : s.execution_time.toFixed(2)}
									</span>
								</span>
								{!empty && (
									<span className="order-1 col-span-full text-left text-xs opacity-80 @min-[650px]/table:hidden">
										{s.turn_count} turns · {s.tps?.toFixed(2)} TPS
									</span>
								)}
								<span className="hidden @min-[650px]/table:block">
									{s.turn_count}
								</span>
								<span className="hidden @min-[650px]/table:block">
									{s.tps?.toFixed(2) ?? '—'}
								</span>
								<span className="font-medium">
									{empty ? '—' : s.total_time?.toFixed(2)}
									{!empty && <span className="@min-[650px]/table:hidden">s</span>}
								</span>
								<button
									type="button"
									aria-label={'Replay ' + s.name}
									aria-description={
										empty
											? 'Skipped'
											: [
													detail,
													s.turns,
													s.turn_count + ' turns',
													s.recognition_time.toFixed(2) +
														' seconds recognition',
													s.execution_time.toFixed(2) +
														' seconds execution',
													s.tps?.toFixed(2) + ' TPS',
													s.total_time?.toFixed(2) + ' seconds total',
												]
													.filter(Boolean)
													.join(', ')
									}
									aria-current={selected ? 'step' : undefined}
									disabled={disabled}
									onClick={() => onSeek(s.start)}
									className="text-text p-0 text-right text-[14px] after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-(--speed) disabled:cursor-default"
								>
									<span
										title={
											ref == null
												? 'No comparable splits'
												: 'Average ' + ref.toFixed(2) + 's'
										}
										className={cn('relative z-10 font-mono font-medium', {
											'text-(--gain)': diff != null && diff < 0,
											'text-(--pause)': diff != null && diff > 0,
										})}
									>
										{diff == null
											? '—'
											: (diff > 0 ? '+' : '') + diff.toFixed(2)}
									</span>
								</button>
							</div>
						);
					})}
				</>
			)}
		</section>
	);
});

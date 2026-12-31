import AlgorithmFavButton from '@/components/algorithms/algorithm-case/AlgorithmFavButton';
import LearningStateMenu from '@/components/algorithms/algorithm-case/LearningStateMenu';
import {useAlgorithmContext} from '@/components/algorithms/algorithm-context';
import {CUSTOM_ALGORITHM_TYPE} from '@/components/algorithms/algorithm-data';
import AlgorithmCaseVisual from '@/components/algorithms/AlgorithmCaseVisual';
import AlgorithmSolutions from '@/components/algorithms/AlgorithmSolutions';
import {cleanAlgorithm} from '@/components/algorithms/util/clean';
import {getAlgorithmSolutionOptions} from '@/components/algorithms/util/solutions';
import ConfirmDialog from '@/components/common/ConfirmDialog';
import {Button} from '@/components/ui/button';
import {Card, CardContent} from '@/components/ui/card';
import {Dialog, DialogContent, DialogHeader} from '@/components/ui/dialog';
import {deleteCustomAlgorithm} from '@/db/algorithms/custom';
import {AlgorithmWithProgress} from '@/db/algorithms/init';
import {cn} from '@/util/cn';
import {getBasicPlural} from '@/util/strings/plural';
import {Stack, Trash} from 'phosphor-react';
import React, {useState} from 'react';
import {Link} from 'react-router-dom';

interface Props {
	algoExt: AlgorithmWithProgress;
	solveCount: number;
}

export default function AlgorithmCase(props: Props) {
	const algoExt = props.algoExt;

	const algo = cleanAlgorithm(algoExt);
	const context = useAlgorithmContext();

	const isCustom = algoExt.algo_type === CUSTOM_ALGORITHM_TYPE;
	const isList = context.view === 'list';
	const solutionCount = getAlgorithmSolutionOptions(algoExt).length;
	const [solutionsOpen, setSolutionsOpen] = useState(false);

	function openDrill() {
		context.drillCase(algoExt);
	}

	async function deleteCustom() {
		await deleteCustomAlgorithm(algoExt.id);
	}

	let originalBy: React.ReactNode = null;
	if (isCustom && algoExt.copy_of) {
		const copyUsername = algoExt.copy_of.user.username;
		originalBy = (
			<div className="text-text mb-2 text-[0.9rem] opacity-70">
				Original by{' '}
				<Link
					className="border-text relative z-10 inline border-b-2 text-inherit"
					to={`/user/${copyUsername}`}
				>
					{copyUsername}
				</Link>
			</div>
		);
	}

	return (
		<>
			<Card
				className={cn('group hover:border-text/30 relative transition-colors', {
					'py-3': isList,
				})}
			>
				<button
					type="button"
					className="focus-visible:outline-primary absolute inset-0 cursor-pointer rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2"
					onClick={openDrill}
					title={
						props.solveCount > 0 ? getBasicPlural(props.solveCount, 'solve') : undefined
					}
					aria-label={`Drill ${algo.name}`}
				>
					{props.solveCount > 0 && (
						<span
							aria-hidden
							className="absolute top-4 right-9 size-2 rounded-full bg-cyan-400/70"
						/>
					)}
				</button>
				<AlgorithmFavButton
					algoExt={algoExt}
					variant="ghost"
					size="icon-xs"
					className={cn(
						'absolute top-2 right-2 z-10 p-1 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100',
						{
							'[@media(hover:hover)]:opacity-0': !algo.favorite,
						},
					)}
				/>
				<CardContent
					className={cn(
						'pointer-events-none [&_a]:pointer-events-auto [&_button]:pointer-events-auto',
						{'px-4': isList, 'flex flex-1': !isList},
					)}
				>
					<div
						className={cn('flex w-full gap-4 pr-3', {
							'items-start': !isList,
							'pr-6': !isList && props.solveCount > 0,
							'items-center pr-8': isList,
						})}
					>
						<div
							className={cn('flex shrink-0 justify-center', {
								'min-h-20 min-w-20 items-start': !isList,
								'min-h-14 min-w-14 items-center': isList,
							})}
						>
							<AlgorithmCaseVisual
								algo={algoExt}
								cubeletSize={isList ? 11 : 16}
								isometricSize={isList ? 52 : 84}
								rotate={algo.rotate ?? undefined}
							/>
						</div>
						<div
							className={cn('flex min-w-0 flex-1', {
								'flex-col items-start gap-2 self-stretch': !isList,
								'flex-col items-start gap-2 sm:flex-row sm:items-center sm:gap-4':
									isList,
							})}
						>
							<div
								className={cn({
									'flex min-w-0 flex-1 flex-col gap-1 sm:flex-row sm:items-center sm:gap-6':
										isList,
								})}
							>
								<div className={cn({'sm:w-44 sm:shrink-0': isList})}>
									<h3
										className={cn('mb-[5px] text-[1.2rem] leading-none', {
											'mb-0': isList,
										})}
									>
										{algo.name}
									</h3>
									{originalBy}
								</div>
								<p
									className={cn('font-mono break-words', {
										'mt-2': !isList,
										'mb-0': isList,
									})}
								>
									{algo.solution}
								</p>
							</div>
							<div
								className={cn(
									'relative z-10 flex shrink-0 flex-wrap items-center gap-2',
									{
										'mt-auto pt-2': !isList,
									},
								)}
							>
								<LearningStateMenu algoExt={algoExt} />
								<Button
									variant="ghost"
									size="xs"
									className="text-text/70 hover:text-text"
									onClick={() => setSolutionsOpen(true)}
								>
									<Stack aria-hidden />
									{solutionCount === 1
										? '1 solution'
										: `${solutionCount} solutions`}
								</Button>
								{isCustom && (
									<ConfirmDialog
										{...{
											buttonText: 'Delete custom case',
											title: 'Delete custom case',
											description:
												'Are you sure you want to delete this custom case? This cannot be undone.',
											triggerAction: deleteCustom,
										}}
									>
										<Button
											variant="ghost"
											size="icon-xs"
											aria-label="Delete custom case"
										>
											<Trash />
										</Button>
									</ConfirmDialog>
								)}
							</div>
						</div>
					</div>
				</CardContent>
			</Card>
			<Dialog open={solutionsOpen} onOpenChange={setSolutionsOpen}>
				{solutionsOpen && (
					<DialogContent>
						<DialogHeader
							title={`Solutions: ${algo.name}`}
							description="Pick the solution you want to see for this case, or add your own."
						/>
						<AlgorithmSolutions algoExt={algoExt} />
					</DialogContent>
				)}
			</Dialog>
		</>
	);
}

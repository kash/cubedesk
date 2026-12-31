import {
	AlgorithmSolutionOption,
	AlgorithmSolutionSource,
	getActiveAlgorithmSolution,
	getAlgorithmSolutionOptions,
} from '@/components/algorithms/util/solutions';
import CopyText from '@/components/common/CopyText';
import {Badge} from '@/components/ui/badge';
import {Button} from '@/components/ui/button';
import {Field, FieldDescription, FieldLabel} from '@/components/ui/field';
import {Input} from '@/components/ui/input';
import {RadioGroup, RadioGroupItem} from '@/components/ui/radio-group';
import {Spinner} from '@/components/ui/spinner';
import {AlgorithmWithProgress} from '@/db/algorithms/init';
import {
	addAlgorithmSolution,
	deleteAlgorithmSolution,
	selectAlgorithmSolution,
} from '@/db/algorithms/operations';
import {fetchAlgorithmById} from '@/db/algorithms/query';
import {normalizeAlgorithm} from '@/shared/algorithms/last-layer';
import {
	MAX_ALGORITHM_SOLUTION_LENGTH,
	MAX_ALGORITHM_SOLUTIONS_PER_CASE,
	normalizeAlgorithmSolution,
} from '@/shared/algorithms/progress';
import {cn} from '@/util/cn';
import {useAlgorithmDb} from '@/util/hooks/useAlgorithmDb';
import {toastError} from '@/util/toast';
import {CaretDown, Plus, Trash, X} from 'phosphor-react';
import React, {useState} from 'react';

const SOURCE_BADGES = {
	default: {label: 'Default', variant: 'outline'},
	popular: {label: 'Popular', variant: 'secondary'},
	user: {label: 'Yours', variant: 'info'},
} as const satisfies Record<AlgorithmSolutionSource, {label: string; variant: string}>;

interface Props {
	algoExt: AlgorithmWithProgress;
	overview?: boolean;
}

export default function AlgorithmSolutions(props: Props) {
	const {overview} = props;
	const fieldId = React.useId();
	useAlgorithmDb();
	const algo = fetchAlgorithmById(props.algoExt.id) ?? props.algoExt;

	const [newSolution, setNewSolution] = useState('');
	const [busy, setBusy] = useState(false);
	const [adding, setAdding] = useState(false);
	const [expanded, setExpanded] = useState(false);

	const options = getAlgorithmSolutionOptions(algo);
	const active = getActiveAlgorithmSolution(algo);
	const userCount = algo.user_solutions.length;
	const preview = options.filter((option, index) => index < 3 || option.solution === active);
	const visible = overview && !expanded ? preview : options;

	async function run(action: () => Promise<unknown>) {
		setBusy(true);
		try {
			await action();
		} catch (e) {
			toastError(e);
		} finally {
			setBusy(false);
		}
	}

	function select(solution: string) {
		if (!options.some((o) => o.solution === solution) || solution === active) return;
		const isBaseSolution = options[0]?.solution === solution && options[0].source !== 'user';
		run(() => selectAlgorithmSolution(algo, isBaseSolution ? null : solution));
	}

	function remove(option: AlgorithmSolutionOption) {
		run(async () => {
			if (option.userSolutionId) {
				await deleteAlgorithmSolution(algo, option.userSolutionId);
			}
			if (option.solution === active) {
				await selectAlgorithmSolution(algo, null);
			}
		});
	}

	function add(event: React.FormEvent) {
		event.preventDefault();
		const solution = normalizeAlgorithmSolution(newSolution);
		if (!solution) return;
		if (
			options.some(
				(option) => normalizeAlgorithm(option.solution) === normalizeAlgorithm(solution),
			)
		) {
			toastError('That solution is already in the list');
			return;
		}
		run(async () => {
			await addAlgorithmSolution(algo, solution);
			await selectAlgorithmSolution(algo, solution);
			setNewSolution('');
			setAdding(false);
		});
	}

	return (
		<div className={cn('flex flex-col gap-5', {'gap-3': overview})}>
			{overview && (
				<div className="flex items-center justify-between gap-2">
					<h2 className="text-lg font-semibold">
						Solutions{' '}
						<span className="text-text/50 ml-1 text-sm font-normal">
							{options.length}
						</span>
					</h2>
					<Button
						variant="ghost"
						size="sm"
						className="text-text/70 hover:text-text -mr-2"
						onClick={() => setAdding(!adding)}
						aria-expanded={adding}
					>
						{adding ? <X aria-hidden /> : <Plus aria-hidden />}
						{adding ? 'Cancel' : 'Add solution'}
					</Button>
				</div>
			)}
			<RadioGroup
				value={active}
				onValueChange={select}
				disabled={busy}
				aria-label="Solution to show while drilling"
				className="gap-2"
			>
				{visible.map((option, index) => {
					const id = `${fieldId}-option-${index}`;
					const selected = option.solution === active;
					return (
						<div
							key={option.solution}
							className={cn(
								'border-tmo-module/15 flex items-center gap-3 rounded-lg border px-3 py-2.5',
								{
									'border-primary/60 bg-button/40': selected && !overview,
									'border-primary/55 bg-primary/[0.06]': selected && overview,
									'gap-2 px-2 py-2 sm:gap-3 sm:px-3': overview,
								},
							)}
						>
							<RadioGroupItem value={option.solution} id={id} />
							<label
								htmlFor={id}
								className="min-w-0 flex-1 cursor-pointer font-mono wrap-anywhere"
							>
								{option.solution}
							</label>
							<Badge
								variant={SOURCE_BADGES[option.source].variant}
								size="sm"
								className={cn({'max-sm:sr-only': overview})}
							>
								{SOURCE_BADGES[option.source].label}
							</Badge>
							{overview && (
								<CopyText
									text={option.solution}
									buttonProps={{
										variant: 'ghost',
										size: 'icon-sm',
										className: 'text-text/55 hover:text-text',
										title: 'Copy solution',
										'aria-label': 'Copy solution',
									}}
								/>
							)}
							{option.source === 'user' && (
								<Button
									variant="ghost"
									size="icon-xs"
									disabled={busy}
									onClick={() => remove(option)}
									aria-label={`Delete solution ${option.solution}`}
								>
									<Trash />
								</Button>
							)}
						</div>
					);
				})}
			</RadioGroup>
			{overview && options.length > preview.length && (
				<Button
					variant="ghost"
					size="sm"
					aria-expanded={expanded}
					onClick={() => setExpanded(!expanded)}
				>
					<CaretDown aria-hidden className={cn({'rotate-180': expanded})} />
					{expanded ? 'Show fewer' : `Show ${options.length - preview.length} more`}
				</Button>
			)}
			{(!overview || adding) && (
				<form onSubmit={add}>
					<Field>
						<FieldLabel htmlFor={`${fieldId}-new`}>
							{'Add your own solution'}
						</FieldLabel>
						<div className="flex gap-2">
							<Input
								id={`${fieldId}-new`}
								className="font-mono"
								value={newSolution}
								maxLength={MAX_ALGORITHM_SOLUTION_LENGTH}
								placeholder="e.g. R U R' U' R' F R2 U' R' U' R U R' F'"
								onChange={(e) => setNewSolution(e.target.value)}
								disabled={busy || userCount >= MAX_ALGORITHM_SOLUTIONS_PER_CASE}
							/>
							<Button
								type="submit"
								variant="secondary"
								disabled={busy || !normalizeAlgorithmSolution(newSolution)}
							>
								{busy ? <Spinner aria-hidden /> : <Plus aria-hidden />}
								{'Add'}
							</Button>
						</div>
						<FieldDescription>
							{
								'The selected solution is the one shown on the case and while drilling.'
							}
						</FieldDescription>
					</Field>
				</form>
			)}
		</div>
	);
}

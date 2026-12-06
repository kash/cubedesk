import {
	getActiveTrainerSolution,
	getTrainerSolutionOptions,
	TrainerSolutionOption,
	TrainerSolutionSource,
} from '@/components/trainer/util/solutions';
import {Badge} from '@/components/ui/badge';
import {Button} from '@/components/ui/button';
import {Field, FieldDescription, FieldLabel} from '@/components/ui/field';
import {Input} from '@/components/ui/input';
import {RadioGroup, RadioGroupItem} from '@/components/ui/radio-group';
import {Spinner} from '@/components/ui/spinner';
import {TrainerAlgorithmExtended} from '@/db/trainer/init';
import {
	addTrainerSolution,
	deleteTrainerSolution,
	selectTrainerSolution,
} from '@/db/trainer/operations';
import {fetchTrainerAlgorithmById} from '@/db/trainer/query';
import {normalizeAlgorithm} from '@/shared/trainer/last-layer';
import {
	MAX_TRAINER_SOLUTION_LENGTH,
	MAX_TRAINER_SOLUTIONS_PER_CASE,
	normalizeTrainerSolution,
} from '@/shared/trainer/progress';
import {cn} from '@/util/cn';
import {useTrainerDb} from '@/util/hooks/useTrainerDb';
import {toastError} from '@/util/toast';
import {Plus, Trash} from 'phosphor-react';
import React, {useState} from 'react';

const SOURCE_BADGES = {
	default: {label: 'Default', variant: 'outline'},
	popular: {label: 'Popular', variant: 'secondary'},
	user: {label: 'Yours', variant: 'info'},
} as const satisfies Record<TrainerSolutionSource, {label: string; variant: string}>;

interface Props {
	algoExt: TrainerAlgorithmExtended;
}

export default function TrainerSolutions(props: Props) {
	const fieldId = React.useId();
	useTrainerDb();
	const algo = fetchTrainerAlgorithmById(props.algoExt.id) ?? props.algoExt;

	const [newSolution, setNewSolution] = useState('');
	const [busy, setBusy] = useState(false);

	const options = getTrainerSolutionOptions(algo);
	const active = getActiveTrainerSolution(algo);
	const userCount = algo.user_solutions.length;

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
		run(() => selectTrainerSolution(algo, isBaseSolution ? null : solution));
	}

	function remove(option: TrainerSolutionOption) {
		run(async () => {
			if (option.userSolutionId) {
				await deleteTrainerSolution(algo, option.userSolutionId);
			}
			if (option.solution === active) {
				await selectTrainerSolution(algo, null);
			}
		});
	}

	function add(event: React.FormEvent) {
		event.preventDefault();
		const solution = normalizeTrainerSolution(newSolution);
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
			await addTrainerSolution(algo, solution);
			await selectTrainerSolution(algo, solution);
			setNewSolution('');
		});
	}

	return (
		<div className="flex flex-col gap-5">
			<RadioGroup
				value={active}
				onValueChange={select}
				disabled={busy}
				aria-label="Solution to show while training"
				className="gap-2"
			>
				{options.map((option, index) => {
					const id = `${fieldId}-option-${index}`;
					const selected = option.solution === active;
					return (
						<div
							key={option.solution}
							className={cn(
								'border-tmo-module/15 flex items-center gap-3 rounded-lg border px-3 py-2.5',
								{'border-primary/60 bg-button/40': selected},
							)}
						>
							<RadioGroupItem value={option.solution} id={id} />
							<label
								htmlFor={id}
								className="min-w-0 flex-1 cursor-pointer font-mono break-words"
							>
								{option.solution}
							</label>
							<Badge variant={SOURCE_BADGES[option.source].variant} size="sm">
								{SOURCE_BADGES[option.source].label}
							</Badge>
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
			<form onSubmit={add}>
				<Field>
					<FieldLabel htmlFor={`${fieldId}-new`}>{'Add your own solution'}</FieldLabel>
					<div className="flex gap-2">
						<Input
							id={`${fieldId}-new`}
							className="font-mono"
							value={newSolution}
							maxLength={MAX_TRAINER_SOLUTION_LENGTH}
							placeholder="e.g. R U R' U' R' F R2 U' R' U' R U R' F'"
							onChange={(e) => setNewSolution(e.target.value)}
							disabled={busy || userCount >= MAX_TRAINER_SOLUTIONS_PER_CASE}
						/>
						<Button
							type="submit"
							variant="secondary"
							disabled={busy || !normalizeTrainerSolution(newSolution)}
						>
							{busy ? <Spinner aria-hidden /> : <Plus aria-hidden />}
							{'Add'}
						</Button>
					</div>
					<FieldDescription>
						{'The selected solution is the one shown on the case and while training.'}
					</FieldDescription>
				</Field>
			</form>
		</div>
	);
}

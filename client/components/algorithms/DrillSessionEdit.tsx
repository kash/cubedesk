import type {AlgorithmWithProgress} from '@/db/algorithms/init';
import AddCustom from '@/components/algorithms/add-custom/AddCustom';
import {CUSTOM_ALGORITHM_TYPE} from '@/components/algorithms/algorithm-data';
import EditAlgo from '@/components/algorithms/EditAlgo';
import {useTimerContext} from '@/components/timer/Timer';
import {Button} from '@/components/ui/button';
import {Dialog, DialogContent} from '@/components/ui/dialog';
import {useAlgorithmDb} from '@/util/hooks/useAlgorithmDb';
import {Pencil} from 'phosphor-react';
import React, {useState} from 'react';

interface Props {
	getAlgorithm: (index: number) => AlgorithmWithProgress;
}

export default function DrillSessionEdit({getAlgorithm}: Props) {
	const {sessionSolveCount, timeStartedAt, inInspection} = useTimerContext();
	useAlgorithmDb();
	const algo = getAlgorithm(sessionSolveCount);
	return <EditAlgorithmButton algo={algo} disabled={!!timeStartedAt || inInspection} />;
}

export function EditAlgorithmButton({
	algo,
	disabled,
}: {
	algo: AlgorithmWithProgress;
	disabled?: boolean;
}) {
	const [editing, setEditing] = useState<AlgorithmWithProgress | null>(null);
	const close = () => setEditing(null);

	return (
		<>
			<Button
				variant="secondary"
				size="icon"
				aria-label="Edit algorithm"
				title="Edit algorithm"
				disabled={disabled}
				onClick={() => setEditing(algo)}
			>
				<Pencil />
			</Button>
			<Dialog
				open={editing !== null}
				onOpenChange={(open) => {
					if (!open) close();
				}}
			>
				{editing && (
					<DialogContent>
						{editing.algo_type === CUSTOM_ALGORITHM_TYPE ? (
							<AddCustom editingId={editing.id} onComplete={close} />
						) : (
							<EditAlgo algoExt={editing} onComplete={close} />
						)}
					</DialogContent>
				)}
			</Dialog>
		</>
	);
}

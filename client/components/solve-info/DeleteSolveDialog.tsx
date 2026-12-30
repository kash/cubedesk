import ConfirmDialog from '@/components/common/ConfirmDialog';
import {getSetting} from '@/db/settings/query';
import {deleteSolveDb} from '@/db/solves/update';
import {Solve} from '@/types/solve';
import React, {useState} from 'react';

export function useSolveDeletion(onDeleted?: () => void, deleteSolve = deleteSolveDb) {
	const [solve, setSolve] = useState<Solve | null>(null);
	function requestDelete(target: Solve) {
		if (getSetting('confirm_delete_solve')) {
			setSolve(target);
		} else {
			deleteSolve(target);
			onDeleted?.();
		}
	}
	return {
		requestDelete,
		dialogProps: {
			solve,
			deleteSolve,
			onOpenChange: (open: boolean) => {
				if (!open) setSolve(null);
			},
			onDeleted,
		},
	};
}

export default function DeleteSolveDialog({
	solve,
	deleteSolve = deleteSolveDb,
	onOpenChange,
	onDeleted,
}: {
	solve: Solve | null;
	deleteSolve?: (solve: Solve) => void;
	onOpenChange: (open: boolean) => void;
	onDeleted?: () => void;
}) {
	if (!solve) return null;
	return (
		<ConfirmDialog
			open
			onOpenChange={onOpenChange}
			title="Delete solve"
			description="Are you sure you want to delete this solve?"
			buttonText="Delete solve"
			hideInput
			triggerAction={async () => deleteSolve(solve)}
			onComplete={onDeleted}
		/>
	);
}

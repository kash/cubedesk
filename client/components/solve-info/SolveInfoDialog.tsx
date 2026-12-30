import SharedSolveInfo from '@/components/solve-info/SharedSolveInfo';
import SolveInfo from '@/components/solve-info/SolveInfo';
import {Dialog, DialogContent, DialogTitle} from '@/components/ui/dialog';
import {MatchSolve, PublishedSolve, Solve} from '@/types/solve';
import {PublicUserAccount} from '@/types/user';
import {useMe} from '@/util/hooks/useMe';
import React from 'react';

export default function SolveInfoDialog({
	solve,
	disabled,
	localOnly,
	publicUser,
	onOpenChange,
	focusFallbackRef,
}: {
	solve: Solve | PublishedSolve | MatchSolve | null;
	disabled?: boolean;
	localOnly?: boolean;
	publicUser?: PublicUserAccount;
	onOpenChange: (open: boolean) => void;
	focusFallbackRef?: React.RefObject<HTMLElement | null>;
}) {
	const me = useMe();
	const isOpponent =
		solve && 'user_id' in solve && !('session_id' in solve) && solve.user_id !== me?.id;

	return (
		<Dialog open={solve !== null} onOpenChange={onOpenChange}>
			<DialogContent focusFallbackRef={focusFallbackRef}>
				<DialogTitle className="sr-only">Solve details</DialogTitle>
				{solve &&
					(localOnly || publicUser || isOpponent || !('id' in solve) ? (
						<SharedSolveInfo solve={solve} user={publicUser} />
					) : (
						<SolveInfo
							solveId={solve.id}
							solve={'session_id' in solve ? solve : undefined}
							disabled={disabled}
							onComplete={() => onOpenChange(false)}
						/>
					))}
			</DialogContent>
		</Dialog>
	);
}

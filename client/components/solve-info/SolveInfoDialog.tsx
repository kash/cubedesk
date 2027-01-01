import SolveDetails from '@/components/solve-info/SolveDetails';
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
			<DialogContent
				centered
				focusFallbackRef={focusFallbackRef}
				onOpenAutoFocus={(event) => {
					const dialog = event.currentTarget;
					if (
						dialog instanceof HTMLElement &&
						dialog.querySelector('[data-solve-details]')
					) {
						event.preventDefault();
						dialog.focus();
					}
				}}
				className="border-tmo-background/20 max-w-[650px] rounded-[15px] has-[[data-smart-solve]]:max-w-[1184px] has-[[data-smart-solve]]:rounded-[18px] has-[[data-smart-solve]]:p-0 has-[[data-smart-solve]]:shadow-[0_22px_74px_#0008] has-[[data-solve-details]]:p-0"
			>
				<DialogTitle className="sr-only">Solve details</DialogTitle>
				{solve &&
					((localOnly && !('smart_turns' in solve && solve.smart_turns)) ||
					publicUser ||
					isOpponent ||
					!('id' in solve) ? (
						<SolveDetails solve={solve} user={publicUser} />
					) : (
						<SolveInfo
							key={solve.id}
							solveId={solve.id}
							solve={'session_id' in solve ? solve : undefined}
							disabled={disabled}
							localOnly={localOnly}
							onComplete={() => onOpenChange(false)}
						/>
					))}
			</DialogContent>
		</Dialog>
	);
}

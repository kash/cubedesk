import {useGamePlayerId} from '@/components/play/game/Game';
import {useQuickReactions} from '@/components/play/match/QuickReactions';
import {useFriendshipRequest} from '@/components/profile/FriendshipRequest';
import ReportUser from '@/components/profile/ReportUser';
import {Button} from '@/components/ui/button';
import {Dialog, DialogContent} from '@/components/ui/dialog';
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {isMatchGuest} from '@/shared/match/consts';
import {PublicUserAccount} from '@/types/user';
import {Check, DotsThree, Flag, SignOut, UserPlus} from 'phosphor-react';
import React, {useRef, useState} from 'react';

interface Props {
	matchId: string;
	opponent: PublicUserAccount;
	played: boolean;
	exitMatch: () => void;
}

export default function MatchActions({matchId, opponent, played, exitMatch}: Props) {
	const trigger = useRef<HTMLButtonElement>(null);
	const [reportOpen, setReportOpen] = useState(false);
	const [reported, setReported] = useState(false);
	const playerId = useGamePlayerId();
	const bothRegistered = !isMatchGuest(playerId) && !isMatchGuest(opponent.id);
	const friendship = useFriendshipRequest({user: opponent, fetchData: true}, bothRegistered);
	const added = friendship.isFriend || friendship.sent;
	const FriendIcon = added ? Check : UserPlus;
	const reactions = useQuickReactions(matchId);

	if (!played && !bothRegistered) {
		return (
			<Button className="h-11" variant="ghost" onClick={exitMatch}>
				Exit
			</Button>
		);
	}

	return (
		<>
			<DropdownMenu>
				<DropdownMenuTrigger asChild>
					<Button
						ref={trigger}
						variant="secondary"
						size="icon-lg"
						className="data-[state=open]:bg-tmo-module/10 size-11 rounded-lg"
						aria-label="More match actions"
					>
						<DotsThree weight="bold" className="size-6" />
					</Button>
				</DropdownMenuTrigger>
				<DropdownMenuContent
					side="top"
					align="end"
					sideOffset={8}
					className="w-52 rounded-xl p-1.5 [&_[role=menuitem]]:min-h-10 [&_[role=menuitem]]:rounded-lg [&_svg]:size-4"
				>
					{played && (
						<>
							<DropdownMenuLabel>Send in chat</DropdownMenuLabel>
							{reactions.map(({message, Icon, disabled, send}) => (
								<DropdownMenuItem key={message} disabled={disabled} onSelect={send}>
									<Icon weight="bold" /> {message}
								</DropdownMenuItem>
							))}
							<DropdownMenuSeparator />
						</>
					)}
					{bothRegistered && (
						<>
							<DropdownMenuItem
								disabled={friendship.loading || friendship.busy || added}
								onSelect={friendship.submit}
							>
								<FriendIcon weight="bold" />
								{friendship.isFriend
									? 'Friends'
									: friendship.sent
										? 'Request sent'
										: friendship.received
											? 'Accept friend request'
											: 'Add friend'}
							</DropdownMenuItem>
							<DropdownMenuItem
								disabled={reported}
								onSelect={() => setReportOpen(true)}
							>
								{reported ? <Check weight="bold" /> : <Flag weight="bold" />}
								{reported ? 'Reported' : 'Report player'}
							</DropdownMenuItem>
							<DropdownMenuSeparator />
						</>
					)}
					<DropdownMenuItem onSelect={exitMatch}>
						<SignOut weight="bold" /> Exit match
					</DropdownMenuItem>
				</DropdownMenuContent>
			</DropdownMenu>
			<Dialog open={reportOpen} onOpenChange={setReportOpen}>
				<DialogContent
					width={420}
					className="rounded-2xl p-5 sm:p-6"
					focusFallbackRef={trigger}
				>
					<ReportUser
						user={opponent}
						matchId={matchId}
						onComplete={() => {
							setReported(true);
							setReportOpen(false);
						}}
					/>
				</DialogContent>
			</Dialog>
		</>
	);
}

import {
	getParticipantMatch,
	getParticipantMatchRef,
	MatchPhase,
} from '@/server/match/authorization';
import {SocketClient} from '@/server/match/init';
import {onProtectedSocketEvent, socketIdSchema} from '@/server/match/socket_event';
import {MatchCacher} from '@/server/match/update/match_cacher';
import {emitMatchUpdate} from '@/server/match/update/send';
import {sendMatchUpdate} from '@/server/match/update/standings';
import {PublicUserAccount} from '@/types/user';
import {z} from 'zod';

const matchSolveArgs = z.tuple([socketIdSchema, z.object({time: z.number()})]);

function getPlayerMatch(user: PublicUserAccount, matchId: string) {
	return getParticipantMatch(user, matchId, [MatchPhase.Active]);
}

export function listenForSolveEvents(client: SocketClient) {
	onProtectedSocketEvent(
		client,
		'playerStartedSolve',
		z.tuple([socketIdSchema, z.number()]),
		async (user, matchId, startedAt) => {
			const match = await getParticipantMatchRef(user, matchId, [MatchPhase.Active]);
			if (!match) {
				return;
			}

			const matchCacher = new MatchCacher(match.id);
			await matchCacher.setPlayerSolving(user.id, true);

			emitMatchUpdate('opponentStartedSolve', match, user, startedAt);
		},
	);

	onProtectedSocketEvent(
		client,
		'playerEndedSolve',
		z.tuple([socketIdSchema, z.number(), z.number()]),
		async (user, matchId, endedAtUnix, finalTimeMillis) => {
			const match = await getParticipantMatchRef(user, matchId, [MatchPhase.Active]);
			if (!match) {
				return;
			}

			const matchCacher = new MatchCacher(match.id);
			await matchCacher.setPlayerSolving(user.id, false);

			emitMatchUpdate('opponentEndedSolve', match, user, endedAtUnix, finalTimeMillis);
		},
	);

	onProtectedSocketEvent(
		client,
		'playerSolveSaved',
		matchSolveArgs,
		async (user, matchId, solve) => {
			const match = await getPlayerMatch(user, matchId);
			if (!match) {
				return;
			}

			const matchCacher = new MatchCacher(match.id);
			await matchCacher.updatePlayerLastSolveAt(user.id, new Date());

			emitMatchUpdate('opponentSolveSaved', match, user, solve);

			await sendMatchUpdate(match);
		},
	);

	onProtectedSocketEvent(client, 'playedDnfSolve', matchSolveArgs, updateSolve);
	onProtectedSocketEvent(client, 'playerPlusTwoSolve', matchSolveArgs, updateSolve);

	async function updateSolve(user: PublicUserAccount, matchId: string, solve: {time: number}) {
		const match = await getPlayerMatch(user, matchId);
		if (!match) {
			return;
		}

		emitMatchUpdate('opponentSolveUpdated', match, user, solve);
		await sendMatchUpdate(match);
	}
}

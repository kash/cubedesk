import {MatchConst} from '@/client/shared/match/consts';
import {getParticipantMatchRef} from '@/server/match/authorization';
import {SocketClient} from '@/server/match/init';
import {onProtectedSocketEvent, socketIdSchema} from '@/server/match/socket_event';
import {emitMatchUpdate} from '@/server/match/update/send';
import {createChatMessage} from '@/server/models/chat_message';
import {allowRequest} from '@/server/services/rate_limit';
import {getClientIp} from '@/server/util/client_ip';
import {generateUUID} from '@/shared/code';
import {z} from 'zod';

const chatMessageSchema = z.object({
	matchId: socketIdSchema,
	matchSessionId: z.string(),
	message: z.string().trim().min(1).max(MatchConst.MAX_CHAT_MESSAGE_LENGTH),
	rawMessage: z.string(),
	badWords: z.boolean(),
});

export function listenForChatEvents(client: SocketClient) {
	onProtectedSocketEvent(
		client,
		'playerSentChatMessage',
		z.tuple([chatMessageSchema]),
		async (user, data) => {
			if (!(await allowRequest('chat', getClientIp(client.request), user.id))) return;
			const {matchId, message, rawMessage, badWords} = data;

			const match = await getParticipantMatchRef(user, matchId);
			if (!match) {
				return;
			}

			const msgId = generateUUID();

			await createChatMessage({
				id: msgId,
				user,
				message,
				rawMessage,
				badWords,
				match,
			});

			emitMatchUpdate('newMatchChatMessage', match, {
				user,
				message,
				id: msgId,
			});
		},
	);
}

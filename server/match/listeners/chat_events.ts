import {MatchConst} from '@/client/shared/match/consts';
import {getParticipantMatchRef} from '@/server/match/authorization';
import {SocketClient} from '@/server/match/init';
import {onProtectedSocketEvent, socketIdSchema} from '@/server/match/socket_event';
import {emitMatchUpdate} from '@/server/match/update/send';
import {createChatMessage} from '@/server/models/chat_message';
import {allowRequest} from '@/server/services/rate_limit';
import {getClientIp} from '@/server/util/client_ip';
import {generateUUID} from '@/shared/code';
import {filterChatMessage} from '@/shared/match/chat_filter';
import {z} from 'zod';

const chatMessageSchema = z.object({
	matchId: socketIdSchema,
	rawMessage: z.string().max(MatchConst.MAX_CHAT_MESSAGE_LENGTH).regex(/\S/),
});

export function listenForChatEvents(client: SocketClient) {
	onProtectedSocketEvent(
		client,
		'playerSentChatMessage',
		z.tuple([chatMessageSchema]),
		async (user, data) => {
			if (!(await allowRequest('chat', getClientIp(client.request), user.id))) return;
			const {matchId, rawMessage} = data;

			const match = await getParticipantMatchRef(user, matchId);
			if (!match) {
				return;
			}

			const {message, badWords} = filterChatMessage(rawMessage);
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

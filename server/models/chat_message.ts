import {getPrisma} from '@/server/database';
import {playerFields} from '@/server/match/guest';
import {Match} from '@/types/match';
import {PublicUserAccount} from '@/types/user';

interface CreateChatMessageInput {
	id: string;
	user: PublicUserAccount;
	match: Pick<Match, 'match_session_id'>;
	badWords: boolean;
	rawMessage: string;
	message: string;
}

export async function createChatMessage(input: CreateChatMessageInput) {
	const {id, user, message, match, badWords, rawMessage} = input;

	return getPrisma().chatMessage.create({
		data: {
			id,
			...playerFields(user.id),
			raw_message: rawMessage,
			bad_words: badWords,
			message,
			match_session_id: match.match_session_id,
		},
	});
}

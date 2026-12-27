import {Filter} from 'bad-words';

const filter = new Filter({splitRegex: /\b|(?=_)|(?<=_)/});

export function filterChatMessage(rawMessage: string) {
	const trimmed = rawMessage.trim();
	const message = filter.clean(trimmed);
	return {message, badWords: message !== trimmed};
}

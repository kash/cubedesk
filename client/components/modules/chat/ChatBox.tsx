import {setTimerDisabled} from '@/actions/timer';
import {MatchConst} from '@/client/shared/match/consts';
import {MatchUpdateChat} from '@/client/shared/match/types';
import ChatMessage from '@/components/modules/chat/ChatMessage';
import {ClientMatch, MatchSession} from '@/types/match';
import {PublicUserAccount} from '@/types/user';
import {useSocketListener} from '@/util/hooks/useSocketListener';
import {socketClient} from '@/util/socket/socketio';
import React, {ReactNode, useEffect, useMemo, useRef, useState} from 'react';
import {useDispatch} from 'react-redux';
import TextareaAutosize from 'react-textarea-autosize';

interface AggregatedChat {
	user: PublicUserAccount;
	id: string;
	messages: string[];
}

interface Props {
	disabled?: boolean;
	match: ClientMatch;
	messages: MatchUpdateChat[];
}

export function useMatchChat(session: MatchSession | null) {
	const [live, setLive] = useState<MatchUpdateChat[]>([]);
	useSocketListener('newMatchChatMessage', (chat) => {
		setLive((current) =>
			current.some((m) => m.id === chat.id) ? current : [...current, chat],
		);
	});
	return useMemo(() => {
		const history =
			session?.chat_messages?.flatMap(({id, user, message}) =>
				user ? [{id, user, message}] : [],
			) ?? [];
		return [...history, ...live];
	}, [session, live]);
}

export function sendMatchChat(matchId: string, rawMessage: string) {
	socketClient().emit('playerSentChatMessage', {matchId, rawMessage});
}

export default function ChatBox(props: Props) {
	const dispatch = useDispatch();

	const {disabled, match, messages} = props;

	const [message, setMessage] = useState('');
	const [messageFocused, setMessageFocused] = useState(false);

	const messageInput = useRef<HTMLTextAreaElement>(null);
	const chatList = useRef<HTMLDivElement>(null);

	useEffect(() => {
		scrollToBottomOfList();
	}, [messages]);

	function handleMessageChange(e) {
		setMessage(e.target.value);
	}

	function onFocus() {
		dispatch(setTimerDisabled(true));
		setMessageFocused(true);
	}

	function onBlur() {
		dispatch(setTimerDisabled(false));
		setMessageFocused(false);
	}

	function textBoxHeightChange() {
		setTimeout(scrollToBottomOfList);
	}

	function scrollToBottomOfList() {
		if (chatList.current) {
			chatList.current.scrollTop = chatList.current.scrollHeight;
		}
	}

	function handleMessageKeyPress(e) {
		if (e.key === 'Enter' && !e.shiftKey) {
			e.preventDefault();

			if (message.length > MatchConst.MAX_CHAT_MESSAGE_LENGTH || !message.trim()) {
				return;
			}

			setMessage('');

			sendMatchChat(match.id, message);
		}
	}

	function aggMessages() {
		const output: AggregatedChat[] = [];
		let temp: MatchUpdateChat[] = [];

		for (const msg of messages) {
			if (temp.length && temp[temp.length - 1].user.id !== msg.user.id) {
				output.push({
					user: temp[0].user,
					id: temp[0].id,
					messages: temp.map((t) => t.message),
				});
				temp = [];
			}

			temp.push(msg);
		}

		if (temp.length) {
			output.push({
				user: temp[0].user,
				id: temp[0].id,
				messages: temp.map((t) => t.message),
			});
		}

		return output;
	}

	const chatMessages = [...aggMessages()].map((m) => (
		<ChatMessage user={m.user} messages={m.messages} key={m.id} />
	));
	const textBoxClasses = [
		'box-border',
		'w-full',
		'resize-none',
		'overflow-hidden',
		'rounded-md',
		'border-2',
		'border-solid',
		'bg-button',
		'p-[7px]',
		'text-base',
		'text-tmo-button',
		'transition-all',
		'duration-100',
		'ease-in-out',
		messageFocused ? 'opacity-100' : 'opacity-80',
		message.length > MatchConst.MAX_CHAT_MESSAGE_LENGTH ? 'border-error' : 'border-transparent',
	];

	let textArea: ReactNode = (
		<div className="box-border flex w-full items-center justify-center p-[5px]">
			<TextareaAutosize
				onChange={handleMessageChange}
				onFocus={onFocus}
				onBlur={onBlur}
				onHeightChange={textBoxHeightChange}
				value={message}
				onKeyPress={handleMessageKeyPress}
				minRows={1}
				maxRows={4}
				placeholder="Send message..."
				ref={messageInput}
				className={textBoxClasses.join(' ')}
			/>
		</div>
	);

	if (disabled) {
		textArea = null;
	}

	return (
		<div className="relative grid h-full w-full grid-rows-[minmax(0,1fr)_min-content]">
			<div
				className="box-border flex w-full flex-col gap-3 overflow-auto px-[5px] pt-[5px]"
				ref={chatList}
			>
				{chatMessages.length ? (
					chatMessages
				) : (
					<span className="text-text/50 m-auto text-sm">No messages yet</span>
				)}
			</div>
			{textArea}
		</div>
	);
}

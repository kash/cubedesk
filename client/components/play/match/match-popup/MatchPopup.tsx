import type {MatchType} from '@/shared/match/consts';
import {reactState} from '@/@types/react';
import {getGameMetaData} from '@/components/play/game/GameCard';
import CustomMatch from '@/components/play/match/match-popup/custom-match/CustomMatch';
import CustomMatchOptions from '@/components/play/match/match-popup/custom-match/CustomMatchOptions';
import JoinOptions from '@/components/play/match/match-popup/JoinOptions';
import Lobby from '@/components/play/match/match-popup/Lobby';
import {DialogContent, DialogHeader} from '@/components/ui/dialog';
import React, {createContext, ReactNode, useContext, useState} from 'react';

export enum MatchPopupPage {
	HOME = 'home',
	LOBBY = 'lobby',
	CUSTOM_OPTIONS = 'custom_options',
	CUSTOM = 'custom',
}

interface Props {
	onClose: () => void;
	initialPage: MatchPopupPage;
	matchType: MatchType;
	eventType: string;
	minPlayers: number;
	maxPlayers: number;
}

export interface IMatchPopupContext extends Props {
	page: MatchPopupPage;
	setPage: reactState<MatchPopupPage>;

	setMinPlayers: reactState<number>;
	setMaxPlayers: reactState<number>;
	setEventType: reactState<string>;
}

const MatchPopupContext = createContext<IMatchPopupContext | null>(null);

export function useMatchPopupContext(): IMatchPopupContext {
	const ctx = useContext(MatchPopupContext);
	if (!ctx) {
		throw new Error('useMatchPopupContext must be used within MatchPopupContext.Provider');
	}
	return ctx;
}

export default function MatchPopup(props: Props) {
	const {matchType} = props;

	const [page, setPage] = useState(props.initialPage);
	const [minPlayers, setMinPlayers] = useState<number>(props.minPlayers);
	const [maxPlayers, setMaxPlayers] = useState<number>(props.maxPlayers);
	const [eventType, setEventType] = useState<string>(props.eventType);

	const context: IMatchPopupContext = {
		...props,
		page,
		setPage,
		minPlayers,
		setMinPlayers,
		maxPlayers,
		setMaxPlayers,
		eventType,
		setEventType,
	};

	let body: ReactNode = null;
	switch (page) {
		case MatchPopupPage.HOME: {
			body = <JoinOptions />;
			break;
		}
		case MatchPopupPage.LOBBY: {
			return <Lobby onClose={props.onClose} />;
		}
		case MatchPopupPage.CUSTOM_OPTIONS: {
			body = <CustomMatchOptions />;
			break;
		}
		case MatchPopupPage.CUSTOM: {
			body = <CustomMatch />;
			break;
		}
	}

	return (
		<DialogContent>
			<DialogHeader title={`Play ${getGameMetaData(matchType).name}`} />
			<MatchPopupContext.Provider value={context}>{body}</MatchPopupContext.Provider>
		</DialogContent>
	);
}

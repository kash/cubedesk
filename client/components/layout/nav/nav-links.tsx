import type {ComponentType} from 'react';
import {PLAY_PATH} from '@/components/play/helpers/links';
import {
	CommunityIcon,
	type NavIconProps,
	PlayIcon,
	SessionsIcon,
	SettingsIcon,
	SolvesIcon,
	StatsIcon,
	TimerIcon,
	TrainerIcon,
} from './NavIcons';

export interface NavLinkProps {
	name: string;
	icon: ComponentType<NavIconProps>;
	match: RegExp;
	link: string;
	newTag?: boolean;
	loginRequired?: boolean;
}

export const NAV_LINKS: NavLinkProps[] = [
	{
		name: 'Timer',
		icon: TimerIcon,
		match: /^\/$|^$/,
		link: '/',
	},
	{
		name: 'Play',
		icon: PlayIcon,
		match: /^\/play/,
		link: PLAY_PATH,
	},
	{
		name: 'Stats',
		icon: StatsIcon,
		match: /^\/stats/,
		link: '/stats',
	},
	{
		name: 'Community',
		icon: CommunityIcon,
		match: /^\/community|\/user\//,
		link: '/community/leaderboards',
	},
	{
		name: 'Trainer',
		icon: TrainerIcon,
		match: /^\/trainer/,
		link: '/trainer/333/OLL',
	},
	{
		name: 'Solves',
		icon: SolvesIcon,
		match: /^\/solves/,
		link: '/solves',
	},
	{
		name: 'Sessions',
		icon: SessionsIcon,
		match: /^\/sessions/,
		link: '/sessions',
		loginRequired: true,
	},
	{
		name: 'Settings',
		icon: SettingsIcon,
		match: /^\/settings/,
		link: '/settings/timer',
	},
];

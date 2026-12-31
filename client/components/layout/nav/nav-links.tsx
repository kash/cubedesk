import type {ComponentType} from 'react';
import {PLAY_PATH} from '@/components/play/helpers/links';
import {ALGORITHMS_PATH} from '@/shared/algorithms/sets';
import {
	AlgorithmsIcon,
	CommunityIcon,
	type NavIconProps,
	PlayIcon,
	SettingsIcon,
	SolvesIcon,
	StatsIcon,
	TimerIcon,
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
		name: 'Algorithms',
		icon: AlgorithmsIcon,
		match: /^\/algorithms(?:\/|$)/,
		link: ALGORITHMS_PATH,
	},
	{
		name: 'Solves',
		icon: SolvesIcon,
		match: /^\/solves/,
		link: '/solves',
	},
	{
		name: 'Settings',
		icon: SettingsIcon,
		match: /^\/settings/,
		link: '/settings/timer',
	},
];

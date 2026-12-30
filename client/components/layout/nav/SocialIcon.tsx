import {LINKED_SERVICES} from '@/shared/integration';
import {cn} from '@/util/cn';
import {useTheme} from '@/util/hooks/useTheme';
import {resourceUri} from '@/util/storage';
import React from 'react';

const links = {
	Discord: 'https://discord.gg/wdVbhDnsQV',
	Reddit: 'https://www.reddit.com/r/cubedesk',
	GitHub: 'https://github.com/kash/cubedesk',
};

export default function SocialIcon({
	name,
	circle = false,
}: {
	name: keyof typeof links;
	circle?: boolean;
}) {
	const {isDark} = useTheme('module_color');
	const color = isDark ? 'white' : 'black';
	const src =
		name === 'Discord'
			? LINKED_SERVICES.discord.logoSrc
			: resourceUri(`/images/logos/${name.toLowerCase()}_logo_${color}.svg`);

	return (
		<a
			className={cn(
				'hover:bg-tmo-module/10 flex items-center justify-center rounded-[5px] p-2 transition-colors',
				{
					'opacity-70 hover:opacity-100': circle || name !== 'Discord',
				},
			)}
			href={links[name]}
			target="_blank"
			rel="noreferrer"
		>
			{circle ? (
				<span
					className={cn('grid size-5 shrink-0 place-items-center rounded-full bg-white', {
						invert: !isDark,
					})}
				>
					<img className="w-2/3 brightness-0" src={src} alt={name} />
				</span>
			) : (
				<img className="size-5 shrink-0 object-contain" src={src} alt={name} />
			)}
		</a>
	);
}

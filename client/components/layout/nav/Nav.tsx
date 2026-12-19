import {LogoBrandmark, LogoLockup} from '@/components/common/Logo';
import AccountDropdown from '@/components/layout/nav/account-dropdown/AccountDropdown';
import ImportTimesPrompt from '@/components/layout/nav/ImportTimesPrompt';
import LoginNav from '@/components/layout/nav/LoginNav';
import MobileNav from '@/components/layout/nav/MobileNav';
import {NAV_LINKS} from '@/components/layout/nav/nav-links';
import NavLink from '@/components/layout/nav/NavLink';
import Notifications from '@/components/layout/nav/notifications/Notifications';
import SocialIcon from '@/components/layout/nav/SocialIcon';
import RecapNavCard from '@/components/recap/RecapNavCard';
import {Button} from '@/components/ui/button';
import {setSetting} from '@/db/settings/update';
import {cn} from '@/util/cn';
import {useGeneral} from '@/util/hooks/useGeneral';
import {useMe} from '@/util/hooks/useMe';
import {useSettings} from '@/util/hooks/useSettings';
import {useTheme} from '@/util/hooks/useTheme';
import {resourceUri} from '@/util/storage';
import {ArrowLeft, ArrowRight, Info} from 'phosphor-react';
import React, {ReactNode} from 'react';
import {Link, useRouteMatch} from 'react-router-dom';

export default function Nav() {
	const match = useRouteMatch();
	const me = useMe();

	const focusMode = useSettings('focus_mode');
	const moduleColor = useTheme('module_color');

	const navCollapsed = useSettings('nav_collapsed');
	const mobileMode = useGeneral('mobile_mode');
	const forceNavCollapsed = useGeneral('force_nav_collapsed');

	function toggleCollapse() {
		setSetting('nav_collapsed', !navCollapsed);
	}

	let pathname = '';
	if (match) {
		pathname = match.path;
	}

	const navClosed = navCollapsed || forceNavCollapsed;

	if (focusMode) {
		return null;
	}

	let notifications: ReactNode = <Notifications />;
	if (!me) {
		notifications = null;
	}

	if (mobileMode) {
		return <MobileNav />;
	}

	const navLinks = NAV_LINKS.map((link) => (
		<NavLink
			{...link}
			key={link.name}
			collapsed={navClosed}
			selected={link.match.test(pathname)}
		/>
	));

	const navClasses = [
		'sticky',
		'left-0',
		'top-0',
		'z-[1000]',
		'box-border',
		'flex',
		'h-screen',
		'supports-[height:100dvh]:h-dvh',
		navClosed ? 'w-20' : 'w-72',
		'flex-col',
		'items-center',
		'bg-module',
		'border-r',
		'border-tmo-module/10',
		'pt-5',
		'short:overflow-y-auto',
		'short:pt-2.5',
	];

	const headerClasses = [
		'w-full',
		'mb-2.5',
		'box-border',
		'flex',
		navClosed ? 'flex-col' : 'flex-row',
		'items-center',
		navClosed ? 'justify-center' : 'justify-between',
	];
	const headerActionsClasses = [
		'flex',
		navClosed ? 'flex-col' : 'flex-row',
		'items-center',
		'gap-2.5',
		'short:gap-1',
	];
	const socialClasses = [
		'mx-auto',
		'mb-2.5',
		'grid',
		'w-[95%]',
		'max-w-[200px]',
		'grid-cols-4',
		'gap-[5px]',
		'box-border',
	];

	return (
		<div className={navClasses.join(' ')}>
			<div className="box-border flex h-full w-full flex-col justify-center px-5">
				<div className="flex h-full w-full flex-col justify-between">
					<div className="flex w-full flex-col justify-center">
						<div className={headerClasses.join(' ')}>
							<div
								className={cn('flex w-[120px] shrink-0', {
									hidden: navClosed,
								})}
							>
								<LogoLockup dark={!moduleColor.isDark} />
							</div>
							<div
								className={cn('short:mb-2 mb-5 flex w-6 shrink-0', {
									hidden: !navClosed,
								})}
							>
								<LogoBrandmark dark={!moduleColor.isDark} />
							</div>
							<div className={headerActionsClasses.join(' ')}>
								{notifications}
								<AccountDropdown />
							</div>
						</div>
						<div className="short:mt-1 mt-4">{navLinks}</div>
						<LoginNav collapsed={navClosed} />
					</div>
					<div className="short:pb-2.5 flex flex-col items-center pb-[30px]">
						{me && !navClosed ? <ImportTimesPrompt key={me.id} /> : null}
						<RecapNavCard
							collapsed={navClosed}
							className={navClosed ? 'mb-3' : 'mb-5'}
						/>
						<div className={cn(socialClasses, {hidden: navClosed})}>
							<SocialIcon
								href="https://discord.gg/wdVbhDnsQV"
								darkPath={resourceUri('/images/logos/discord_logo_white.svg')}
								lightPath={resourceUri('/images/logos/discord_logo_black.svg')}
								name="Discord"
							/>
							<SocialIcon
								href="https://www.reddit.com/r/cubedesk"
								darkPath={resourceUri('/images/logos/reddit_logo_white.svg')}
								lightPath={resourceUri('/images/logos/reddit_logo_black.svg')}
								name="Reddit"
							/>
							<SocialIcon
								href="https://github.com/kash/cubedesk"
								darkPath={resourceUri('/images/logos/github_logo_white.svg')}
								lightPath={resourceUri('/images/logos/github_logo_black.svg')}
								name="GitHub"
							/>
							<Link
								to="/about"
								aria-label="About CubeDesk"
								className={cn(
									'hover:bg-tmo-module/10 box-border flex items-center justify-center rounded-[5px] p-2 opacity-70 transition-all duration-100 ease-in-out hover:opacity-100',
									{
										'text-white': moduleColor.isDark,
										'text-black': !moduleColor.isDark,
									},
								)}
							>
								<Info aria-hidden="true" size={20} weight="fill" />
							</Link>
						</div>
						{forceNavCollapsed ? null : (
							<Button
								variant="ghost"
								type="button"
								onClick={toggleCollapse}
								size="lg"
							>
								{navCollapsed ? (
									<ArrowRight weight="fill" />
								) : (
									<ArrowLeft weight="fill" />
								)}
								{navCollapsed ? '' : 'Collapse'}
							</Button>
						)}
					</div>
				</div>
			</div>
		</div>
	);
}

import {LogoLockup} from '@/components/common/Logo';
import AuthDialog from '@/components/login/AuthDialog';
import {Button} from '@/components/ui/button';
import {cn} from '@/util/cn';
import {useGeneral} from '@/util/hooks/useGeneral';
import {useTheme} from '@/util/hooks/useTheme';
import React, {ReactNode} from 'react';
import {Link, useRouteMatch} from 'react-router-dom';

function GuestHeaderBrand({dark}: {dark: boolean}) {
	const {path} = useRouteMatch();
	const trainer = path.startsWith('/trainer');
	const trainerHome = path === '/trainer';

	return (
		<div className="text-text flex shrink-0 items-center gap-2 sm:gap-2.5 lg:gap-3.5">
			<Link
				to="/"
				aria-label="CubeDesk home"
				className="flex min-h-10 w-[92px] items-center rounded-md focus-visible:ring-2 focus-visible:ring-current max-[360px]:w-[76px] sm:w-[100px] lg:w-[120px]"
			>
				<LogoLockup dark={dark} />
			</Link>
			<span
				aria-hidden="true"
				className={cn('text-text/35 text-lg font-light', {invisible: !trainer})}
			>
				/
			</span>
			<div className="font-mono text-[11px] tracking-[0.12em] uppercase *:flex *:min-h-10 *:items-center *:font-normal sm:text-xs sm:tracking-[0.16em]">
				{trainerHome ? (
					<span aria-current="page">Trainer</span>
				) : (
					<Link
						to="/trainer"
						className="text-text/65 hover:text-text focus-visible:outline-primary rounded-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
					>
						Trainer
					</Link>
				)}
			</div>
		</div>
	);
}

interface GuestHeaderProps {
	className?: string;
	left?: ReactNode;
	center?: ReactNode;
	right?: ReactNode;
}

export default function GuestHeader({className, left, center, right}: GuestHeaderProps) {
	const mobileMode = useGeneral('mobile_mode');
	const color = useTheme(mobileMode ? 'module_color' : 'background_color');
	const size = mobileMode ? 'sm' : 'default';

	return (
		<header
			className={cn(
				'grid w-screen shrink-0 items-center',
				className,
				mobileMode
					? 'bg-module h-[55px] grid-cols-[auto_minmax(0,1fr)_auto] px-[13px]'
					: 'short:h-15 short:grid-cols-[auto_minmax(0,1fr)_auto] short:px-2.5 h-20 [scrollbar-gutter:stable] grid-cols-[minmax(max-content,1fr)_auto_minmax(max-content,1fr)] overflow-hidden px-5',
			)}
		>
			<div className="flex items-center gap-2.5 lg:gap-6">
				<GuestHeaderBrand dark={!color.isDark} />
				{left}
			</div>
			<div className="flex items-center justify-center">{center}</div>
			<div className="flex items-center justify-end gap-2.5">
				{right}
				<div className="flex shrink-0 items-center gap-2 max-[380px]:gap-1">
					<AuthDialog view="login">
						<Button variant="secondary" size={size}>
							Log in
						</Button>
					</AuthDialog>
					<AuthDialog view="signup">
						<Button size={size}>Sign up</Button>
					</AuthDialog>
				</div>
			</div>
		</header>
	);
}

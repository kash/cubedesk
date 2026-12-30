import React, {ReactNode, useId} from 'react';

export interface NavIconProps {
	selected?: boolean;
}

interface IconProps extends NavIconProps {
	frame?: ReactNode;
	accent?: ReactNode;
	children: ReactNode;
}

const square = <rect x="3.1" y="3.25" width="19.8" height="19.5" rx="6" />;

function NavIcon({selected, frame = square, accent, children}: IconProps) {
	const maskId = useId();

	return (
		<svg
			aria-hidden="true"
			className="size-5 shrink-0"
			viewBox="0 0 26 26"
			fill="none"
			stroke="currentColor"
			strokeWidth="2"
			strokeLinecap="round"
			strokeLinejoin="round"
		>
			{accent}
			{selected ? (
				<>
					<mask
						id={maskId}
						maskUnits="userSpaceOnUse"
						x="0"
						y="0"
						width="26"
						height="26"
						color="black"
						stroke="black"
					>
						<rect width="26" height="26" fill="white" stroke="none" />
						{children}
					</mask>
					<g fill="currentColor" mask={`url(#${maskId})`}>
						{frame}
					</g>
				</>
			) : (
				<>
					{frame}
					{children}
				</>
			)}
		</svg>
	);
}

export function TimerIcon(props: NavIconProps) {
	return (
		<NavIcon
			{...props}
			frame={<rect x="3.4" y="5.65" width="19.2" height="17.1" rx="5.3" />}
			accent={<path d="M10 2.15h6" />}
		>
			<path d="M13 9.5v5.25l3.4 1.95" />
		</NavIcon>
	);
}

export function PlayIcon(props: NavIconProps) {
	return (
		<NavIcon {...props}>
			<path d="M7 13.1h5.7M9.85 10.25v5.7" />
			<g fill="currentColor" stroke="none">
				<circle cx="18.3" cy="11.4" r="1.38" />
				<circle cx="15.9" cy="14.9" r="1.38" />
			</g>
		</NavIcon>
	);
}

export function StatsIcon(props: NavIconProps) {
	return (
		<NavIcon {...props}>
			<path d="M8.4 14.6v3.1M13 8.35v9.35M17.6 11.45v6.25" />
		</NavIcon>
	);
}

export function CommunityIcon(props: NavIconProps) {
	return (
		<NavIcon {...props}>
			<g fill="currentColor" stroke="none">
				<circle cx="10.15" cy="10.6" r="2.12" />
				<circle cx="16.5" cy="11.25" r="1.74" />
			</g>
			<path
				d="M6.9 17.1c.2-1.55 1.49-2.51 3.28-2.51 1.8 0 3.08.96 3.29 2.51M15.93 15.1c1.6-.24 2.86.57 3.17 2"
				strokeWidth="1.85"
			/>
		</NavIcon>
	);
}

export function TrainerIcon(props: NavIconProps) {
	return (
		<NavIcon {...props}>
			<g fill="currentColor" stroke="none">
				<rect x="11.51" y="6.99" width="2.98" height="2.98" rx="0.83" />
				<rect x="6.99" y="11.51" width="2.98" height="2.98" rx="0.83" />
				<rect x="11.51" y="11.51" width="2.98" height="2.98" rx="0.83" />
				<rect x="16.03" y="11.51" width="2.98" height="2.98" rx="0.83" />
				<rect x="6.99" y="16.03" width="2.98" height="2.98" rx="0.83" />
				<rect x="11.51" y="16.03" width="2.98" height="2.98" rx="0.83" />
			</g>
		</NavIcon>
	);
}

export function SolvesIcon(props: NavIconProps) {
	return (
		<NavIcon {...props}>
			<g fill="currentColor" stroke="none">
				<circle cx="8" cy="10.25" r="1.23" />
				<circle cx="8" cy="15.75" r="1.23" />
			</g>
			<path d="M12.15 10.25h6.05M12.15 15.75h6.05" />
		</NavIcon>
	);
}

export function SessionsIcon({selected}: NavIconProps) {
	return (
		<NavIcon
			selected={selected}
			frame={
				<path d="M3 9.5V8.2C3 5.45 4.65 3.85 7.45 3.85H9.5c1.3 0 1.86.32 2.74 1.22l1.37 1.4H18c3.25 0 5 1.67 5 4.94v5.2c0 3.65-1.95 5.6-5.6 5.6H8.6c-3.65 0-5.6-1.95-5.6-5.6Z" />
			}
		>
			<path d={selected ? 'M2 10.5h22' : 'M3.05 10.5h19.9'} />
		</NavIcon>
	);
}

export function SettingsIcon(props: NavIconProps) {
	return (
		<NavIcon {...props}>
			<path d="M7.65 10.15h10.7M7.65 15.85h10.7" strokeWidth="1.65" />
			<g fill="currentColor" stroke="none">
				<circle cx="15.4" cy="10.15" r="2.32" />
				<circle cx="10.6" cy="15.85" r="2.32" />
			</g>
		</NavIcon>
	);
}

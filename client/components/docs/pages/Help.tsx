import {LEGAL_CONTACT_EMAIL} from '@/components/docs/legal';
import {DocHeading, DocLink, DocParagraph, DocTitle} from '@/components/docs/prose';
import {ArrowDown} from 'phosphor-react';
import React, {ReactNode} from 'react';

const topics = [
	['sign-in', 'Trouble signing in'],
	['sync', 'Solves missing or not syncing'],
	['bluetooth', 'Bluetooth connection problems'],
	['export', 'Export solves and sessions'],
	['delete-account', 'Delete your account'],
];

function PlatformSteps({iphone, web}: {iphone: ReactNode; web: ReactNode}) {
	return (
		<dl className="m-0 grid gap-x-5 gap-y-1 sm:grid-cols-[auto_1fr] sm:gap-y-4">
			<dt className="font-sans text-base leading-7 font-semibold">iPhone</dt>
			<dd className="m-0 mb-3 sm:mb-0">
				<DocParagraph>{iphone}</DocParagraph>
			</dd>
			<dt className="font-sans text-base leading-7 font-semibold">Web</dt>
			<dd className="m-0">
				<DocParagraph>{web}</DocParagraph>
			</dd>
		</dl>
	);
}

export default function Help() {
	return (
		<>
			<DocTitle
				lead={
					<>
						Email{' '}
						<DocLink to={`mailto:${LEGAL_CONTACT_EMAIL}`}>
							{LEGAL_CONTACT_EMAIL}
						</DocLink>{' '}
						for support. Include your device, what you tried and any error message.
						Never send your password or a reset code.
					</>
				}
			>
				CubeDesk help
			</DocTitle>
			<DocParagraph>
				You can also{' '}
				<DocLink to="https://discord.gg/wdVbhDnsQV">join the CubeDesk Discord</DocLink>{' '}
				to ask the community questions.
			</DocParagraph>

			<nav
				aria-label="Help topics"
				className="divide-text/10 border-text/10 divide-y border-y"
			>
				{topics.map(([id, title]) => (
					<a
						key={id}
						href={`#${id}`}
						className="text-text/80 hover:text-text flex min-h-11 items-center justify-between gap-3 py-2 font-sans text-base"
					>
						{title}
						<ArrowDown aria-hidden="true" className="shrink-0" />
					</a>
				))}
			</nav>

			<DocHeading id="sign-in">Trouble signing in</DocHeading>
			<DocParagraph>
				Sign in with the email address on your CubeDesk account. If you forgot your
				password, follow the steps for your device. Check your spam folder if the email
				doesn&apos;t arrive.
			</DocParagraph>
			<PlatformSteps
				iphone={
					<>
						Open <strong>Settings → Log in</strong> and tap{' '}
						<strong>Forgot password?</strong> Enter the code from your email and choose
						a new password.
					</>
				}
				web={
					<>
						Open the <DocLink to="/forgot">password reset page</DocLink>. Enter the code
						from your email and choose a new password.
					</>
				}
			/>

			<DocHeading id="sync">Solves missing or not syncing</DocHeading>
			<DocParagraph>
				Check that both devices are online and using the same account. Until your solves
				sync, stay signed in on the device where you recorded them. Deleting the app or
				clearing browser data can erase the only copy.
			</DocParagraph>
			<PlatformSteps
				iphone={
					<>
						In <strong>Settings</strong>, tap your username, then{' '}
						<strong>Sync now</strong>. Wait for <strong>Up to date</strong>. If you
						solved as a guest, log in and choose <strong>Import</strong> when prompted
						to sync those solves.
					</>
				}
				web={
					<>
						Once your iPhone is up to date, refresh{' '}
						<DocLink to="/solves">Solves</DocLink> and check the event and session. If
						you used the timer while signed out, log in from that same browser and
						choose <strong>Import solves</strong>.
					</>
				}
			/>

			<DocHeading id="bluetooth">Bluetooth connection problems</DocHeading>
			<DocParagraph>
				Turn on Bluetooth and disconnect the device from other apps. Keep it nearby and turn
				a face to wake your cube or switch on your timer.
			</DocParagraph>
			<PlatformSteps
				iphone={
					<>
						In the timer menu, choose <strong>Smart cube</strong> or{' '}
						<strong>Smart timer</strong>, then tap <strong>Connect</strong>. If
						Bluetooth access is blocked, tap <strong>Open Settings</strong>, allow
						Bluetooth for CubeDesk and try again.
					</>
				}
				web={
					<>
						Use Chrome or Edge on a computer. In{' '}
						<DocLink to="/settings/timer">Settings → Timer</DocLink>, select{' '}
						<strong>Smart Cube</strong> or <strong>Smart Timer</strong> as the input.
						Return to the timer and click <strong>Connect</strong>. See the{' '}
						<DocLink to="/guides/bluetooth-troubleshooting">Bluetooth guide</DocLink>{' '}
						for device-specific help.
					</>
				}
			/>

			<DocHeading id="export">Export solves and sessions</DocHeading>
			<PlatformSteps
				iphone={
					<>
						<DocLink to="#sync">Sync your solves</DocLink> first. Use the website on a
						computer to download your backup. In{' '}
						<strong>Settings → Import and export</strong>, tap{' '}
						<strong>Send the link to your computer</strong>.
					</>
				}
				web={
					<>
						Sign in on a computer and check that your latest solves appear. Open{' '}
						<DocLink to="/settings/data">Settings → Data</DocLink> and click{' '}
						<strong>Export data</strong>. Save the downloaded .txt file as your backup.
					</>
				}
			/>

			<DocHeading id="delete-account">Delete your account</DocHeading>
			<DocParagraph>
				Deleting your account permanently removes your solves, sessions and stats from both
				the iPhone app and the website. <DocLink to="#export">Export a backup</DocLink>{' '}
				first if you want to keep your times.
			</DocParagraph>
			<PlatformSteps
				iphone={
					<>
						Open <strong>Settings</strong>, tap your username and choose{' '}
						<strong>Delete account</strong>. Review what will be deleted, tap{' '}
						<strong>Delete account</strong> again and confirm with{' '}
						<strong>Delete forever</strong>.
					</>
				}
				web={
					<>
						Sign in and go to{' '}
						<DocLink to="/account/danger-zone">Account → Danger Zone</DocLink>. Click{' '}
						<strong>Delete Account</strong>, check the email address and confirm with{' '}
						<strong>Delete account and all data</strong>.
					</>
				}
			/>
		</>
	);
}

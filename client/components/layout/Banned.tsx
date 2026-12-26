import DeleteAccountButton from '@/components/account/DeleteAccountButton';
import {Button} from '@/components/ui/button';
import {logOut} from '@/util/auth/logout';
import {getDateFromNow} from '@/util/dates';
import {useMe} from '@/util/hooks/useMe';
import {Warning} from 'phosphor-react';

export default function Banned() {
	const me = useMe();

	let bannedText;
	if (me.banned_forever) {
		bannedText = (
			<p>
				Your account has been{' '}
				<span className="bg-module text-error box-border rounded p-1 font-semibold">
					permanently
				</span>{' '}
				banned
			</p>
		);
	} else if (me.banned_until) {
		const until = getDateFromNow(me.banned_until);
		bannedText = (
			<p>
				Ban will be automatically lifted{' '}
				<span className="bg-module text-error box-border rounded p-1 font-semibold">
					{until}
				</span>
			</p>
		);
	}

	let reason;
	if (me.bans && me.bans.length) {
		const ban = me.bans[0];
		reason = ban.reason;
	} else {
		reason = <i className="italic">No reason provided</i>;
	}

	return (
		<div className="bg-background flex min-h-screen items-center justify-center py-6">
			<div className="flex w-[95%] max-w-[500px] flex-col items-center">
				<Warning className="text-error mb-[15px] text-[2rem]" weight="bold" />
				<h4 className="text-text mt-[5px] mb-5 text-[1.3rem]">Account banned</h4>
				{bannedText}
				<div className="bg-module text-text mb-5 box-border w-full rounded-[10px] p-[15px]">
					<span className="text-text mb-[7px] table font-semibold">Reason</span>
					<p className="m-0">{reason}</p>
				</div>
				<p>
					If you believe this is a mistake, please email{' '}
					<a className="text-text underline" href="mailto:kash@cubedesk.io">
						kash@cubedesk.io
					</a>
				</p>
				<div className="mt-5 flex flex-wrap justify-center gap-3">
					<Button variant="secondary" size="lg" onClick={logOut}>
						Log out
					</Button>
					<DeleteAccountButton />
				</div>
			</div>
		</div>
	);
}

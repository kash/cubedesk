import CopyText from '@/components/common/CopyText';
import SettingRow from '@/components/settings/common/SettingRow';
import {getOverlayUrl, useStreamSettings} from '@/components/timer/helpers/overlay';
import {Button} from '@/components/ui/button';
import {Dialog, DialogContent, DialogHeader, DialogTrigger} from '@/components/ui/dialog';
import {Switch} from '@/components/ui/switch';
import {useSettings} from '@/util/hooks/useSettings';
import {getTimeString} from '@/util/time';
import React, {useEffect, useState} from 'react';

function CopyOverlayUrl({publisher}: {publisher: string}) {
	const [url, setUrl] = useState('');
	useEffect(() => {
		void getOverlayUrl(publisher).then(setUrl);
	}, [publisher]);

	return (
		<CopyText
			text={url}
			buttonProps={{children: 'Copy overlay URL', variant: 'default', disabled: !url}}
			toastifyMessageOnCopy="Overlay URL copied"
		/>
	);
}

export default function StreamSettings() {
	const {settings, update} = useStreamSettings();
	const {publisher, color, shadow} = settings;
	const font = useSettings('timer_font_family');
	const decimals = useSettings('timer_decimal_points');

	return (
		<SettingRow
			loggedInOnly
			title="Stream overlay"
			description="Show your live timer over your camera feed in OBS."
		>
			<Dialog>
				<DialogTrigger asChild>
					<Button variant="secondary">
						{publisher ? 'Manage overlay' : 'Set up overlay'}
					</Button>
				</DialogTrigger>
				<DialogContent width={460}>
					<DialogHeader
						title="Stream overlay"
						description="Paste the URL into a Browser Source in OBS. Open the CubeDesk timer in this browser to go live."
					/>
					<div className="flex flex-col gap-4">
						<div
							className="flex h-28 items-center justify-center rounded-lg bg-zinc-700 text-6xl font-bold tabular-nums"
							style={{
								fontFamily: font + ', monospace',
								color,
								textShadow: shadow
									? '0 0.04em 0.12em #000c, 0 0 0.04em #0009'
									: 'none',
							}}
						>
							{getTimeString(12.348, decimals)}
						</div>
						<label className="flex items-center justify-between font-medium">
							Enable in this browser
							<Switch
								checked={!!publisher}
								onCheckedChange={(enabled) =>
									update({publisher: enabled ? crypto.randomUUID() : ''})
								}
							/>
						</label>
						{publisher && (
							<>
								<div className="flex items-center justify-between">
									<label htmlFor="overlay-color">Timer color</label>
									<input
										id="overlay-color"
										type="color"
										value={color}
										onChange={(event) => update({color: event.target.value})}
										className="border-text/20 h-6 w-8 cursor-pointer rounded-md border p-0.5"
									/>
								</div>
								{(
									[
										['shadow', 'Text shadow'],
										['inspection', 'Show inspection countdown'],
										['keepResult', 'Keep the last result on screen'],
									] as const
								).map(([key, label]) => (
									<label key={key} className="flex items-center justify-between">
										{label}
										<Switch
											checked={settings[key]}
											onCheckedChange={(value) => update({[key]: value})}
										/>
									</label>
								))}
								<CopyOverlayUrl key={publisher} publisher={publisher} />
								<p className="text-text/70 text-sm">
									Keep this URL private. Turning off the overlay invalidates the
									URL. Turn it back on to create a new one.
								</p>
							</>
						)}
					</div>
				</DialogContent>
			</Dialog>
		</SettingRow>
	);
}

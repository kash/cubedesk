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
	const {publisher, color, shadow, showAo5, showAo12} = settings;
	const font = useSettings('timer_font_family');
	const decimals = useSettings('timer_decimal_points');
	const textShadow = shadow ? '0 0.04em 0.12em #000c, 0 0 0.04em #0009' : 'none';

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
							className="flex h-28 flex-col items-center justify-center rounded-lg bg-zinc-700 text-6xl leading-[1.08] font-bold tabular-nums"
							style={{fontFamily: font + ', monospace', color, textShadow}}
						>
							{getTimeString(12.348, decimals)}
							{(showAo5 || showAo12) && (
								<div
									className="flex gap-[1em] text-base leading-[1.2]"
									style={{textShadow}}
								>
									{showAo5 && <span>ao5 {getTimeString(12.674, decimals)}</span>}
									{showAo12 && (
										<span>ao12 {getTimeString(13.152, decimals)}</span>
									)}
								</div>
							)}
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
										['showAo5', 'Show ao5'],
										['showAo12', 'Show ao12'],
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

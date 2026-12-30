import ButtonError from '@/components/common/inputs/Error';
import SelectField from '@/components/common/inputs/SelectField';
import {Button} from '@/components/ui/button';
import {DialogHeader} from '@/components/ui/dialog';
import {setSetting} from '@/db/settings/update';
import {useSettings} from '@/util/hooks/useSettings';
import React, {useEffect, useState} from 'react';

interface Props {
	onComplete?: () => void;
}

async function audioInputs() {
	const devices = await navigator.mediaDevices.enumerateDevices();
	const inputs = devices.filter((device) => device.kind === 'audioinput' && device.deviceId);
	return Array.from(new Map(inputs.map((device) => [device.deviceId, device])).values());
}

export default function StackMatPicker({onComplete}: Props) {
	const stackMatId = useSettings('stackmat_id');
	const [selectedStackMatId, setSelectedStackMatId] = useState(stackMatId);
	const [options, setOptions] = useState<MediaDeviceInfo[]>([]);
	const [error, setError] = useState('');
	const [requesting, setRequesting] = useState(false);
	const supported = typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;

	useEffect(() => {
		if (!supported) return;
		let active = true;
		function refresh() {
			void audioInputs()
				.then((inputs) => {
					if (active) {
						setOptions(inputs);
						if (inputs.length) setError('');
					}
				})
				.catch(() => {
					if (active) setError('Could not list audio inputs.');
				});
		}
		refresh();
		navigator.mediaDevices.addEventListener('devicechange', refresh);
		return () => {
			active = false;
			navigator.mediaDevices.removeEventListener('devicechange', refresh);
		};
	}, [supported]);

	async function requestAccess() {
		setRequesting(true);
		setError('');
		try {
			const stream = await navigator.mediaDevices.getUserMedia({audio: true});
			try {
				const devices = await audioInputs();
				setOptions(devices);
				if (!devices.length)
					setError('No audio inputs found. Plug in your StackMat and try again.');
			} finally {
				stream.getTracks().forEach((track) => track.stop());
			}
		} catch {
			setError(
				'Check your audio connection and allow microphone access in your browser, then try again.',
			);
		} finally {
			setRequesting(false);
		}
	}

	function saveSelectedAudio() {
		setSetting('stackmat_id', selectedStackMatId);
		setSetting('timer_type', 'stackmat');
		onComplete?.();
	}

	return (
		<div>
			<DialogHeader
				title="Select StackMat input"
				description="Plug in your StackMat with an audio cable. Allow microphone access so CubeDesk can read the timer signal. Your input may be listed as USB Audio Device."
			/>
			{options.length ? (
				<>
					<SelectField
						label="StackMat input"
						value={selectedStackMatId}
						placeholder="Select StackMat"
						onValueChange={setSelectedStackMatId}
						options={options.map((device) => ({
							value: device.deviceId,
							text:
								device.label.replace(/\(.+\)/g, '').trim() || 'Unnamed audio input',
						}))}
					/>
					<Button
						disabled={!options.some((option) => option.deviceId === selectedStackMatId)}
						onClick={saveSelectedAudio}
						size="lg"
					>
						Save
					</Button>
				</>
			) : supported ? (
				<Button onClick={requestAccess} disabled={requesting} size="lg">
					{requesting ? 'Waiting for access…' : 'Allow microphone access'}
				</Button>
			) : (
				<p role="alert">Audio input is unavailable in this browser.</p>
			)}
			<ButtonError text={error} />
		</div>
	);
}
